import "server-only";

import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { buyerDraftBlocked, buyerFactsFromReply, buyerUpdateCopy, defaultMilestones, dueToSend, mockTrackAt, supplierDraftBlocked, supplierRequestCopy, trackStep } from "@/lib/trade-book/cargo";
import { bookId, nowIso } from "@/lib/trade-book/ids";
import { contractsSigned, liveDocuments } from "@/lib/trade-book/rules";
import { generateTradeSummary } from "@/lib/trade-book/service";
import { changeTradeBook, readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import { letterHtml } from "@/lib/trade-book/templates";
import type { AuditAction, BookAudit, BookCargoMessage, BookMilestone, BookTrade, BookVersion, CargoAttachment, TradeBook } from "@/lib/trade-book/types";

function audit(book: TradeBook, tradeId: string, actorName: string, action: AuditAction, detail: string, documentIds: string[] = [], actorType: BookAudit["actorType"] = "admin") {
  book.audit.push({ id: bookId("aud"), tradeId, at: nowIso(), actorType, actorName, action, documentIds, detail });
}

function tradeOrThrow(book: TradeBook, ref: string) {
  const trade = tradeByRef(book, ref);
  if (!trade) throw new Error("That trade was not found.");
  return trade;
}

function milestoneOrThrow(book: TradeBook, id: string) {
  const row = book.milestones.find((item) => item.id === id);
  if (!row) throw new Error("That milestone was not found.");
  return row;
}

function messageOrThrow(book: TradeBook, id: string) {
  const row = book.cargoMessages.find((item) => item.id === id);
  if (!row) throw new Error("That message was not found.");
  return row;
}

function ensureDocumentsComplete(book: TradeBook, trade: BookTrade) {
  if (trade.stage === "documents_complete" || trade.stage === "cargo_in_transit" || trade.stage === "discharge_complete") return;
  if (trade.stage === "execution" && contractsSigned(book, trade.id)) {
    trade.stage = "documents_complete";
    return;
  }
  if (trade.stage === "execution_complete" && !book.summaries.some((row) => row.tradeId === trade.id)) {
    trade.stage = "documents_complete";
  }
}

export async function startCargo(ref: string, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    ensureDocumentsComplete(book, trade);
    if (trade.stage !== "documents_complete") throw new Error("Move the trade to Cargo in transit only after both contracts are signed.");
    if (!trade.vesselName) trade.vesselName = "Vessel to be nominated";
    const at = nowIso();
    trade.stage = "cargo_in_transit";
    const cadenceId = bookId("cad");
    book.cadences = book.cadences.filter((row) => row.tradeId !== trade.id);
    book.milestones = book.milestones.filter((row) => row.tradeId !== trade.id);
    book.cadences.push({ id: cadenceId, tradeId: trade.id, startedAt: at, startedBy: actor, timezone: "Europe/London", chaseAfterDays: 2, chaseMax: 3, requireBuyerApproval: true });
    defaultMilestones().forEach((plan, index) => {
      book.milestones.push({
        id: bookId("ms"),
        cadenceId,
        tradeId: trade.id,
        group: plan.group,
        key: plan.key,
        name: plan.name,
        hint: plan.hint,
        sortOrder: index + 1,
        isCustom: false,
        supplierEnabled: plan.supplierEnabled,
        supplierTrigger: plan.supplierTrigger,
        supplierSendAt: plan.supplierSendAt,
        buyerEnabled: plan.buyerEnabled,
        buyerTrigger: plan.buyerTrigger,
        buyerSendAt: "",
        status: "planned",
        reachedAt: "",
        reachedSource: "",
      });
    });
    const spot = mockTrackAt(0);
    book.vesselTracks = book.vesselTracks.filter((row) => row.tradeId !== trade.id);
    book.vesselTracks.push({ id: bookId("trk"), tradeId: trade.id, provider: "mock", vesselImo: trade.vesselImo, lat: spot.lat, lon: spot.lon, speedKn: spot.speedKn, courseDeg: spot.courseDeg, statusText: spot.statusText, etaDestination: spot.etaDestination, etaPrevious: spot.etaDestination, distanceToGoNm: spot.distanceToGoNm, fetchedAt: at, waypoint: spot.waypoint });
    audit(book, trade.id, actor, "Moved", `Documents complete; trade moved to Cargo in transit; tracking started for ${trade.vesselName}.`);
    audit(book, trade.id, actor, "Scheduled", `${book.milestones.filter((row) => row.tradeId === trade.id).length} milestones planned.`);
    return { book, result: trade.ref };
  });
}

export async function saveCadence(input: { ref: string; milestones: Pick<BookMilestone, "id" | "supplierEnabled" | "supplierTrigger" | "supplierSendAt" | "buyerEnabled" | "buyerTrigger" | "buyerSendAt">[]; chaseAfterDays: number; chaseMax: number; requireBuyerApproval: boolean; actor: string }) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, input.ref);
    if (trade.stage !== "cargo_in_transit") throw new Error("The cadence can be edited while the cargo is in transit.");
    for (const patch of input.milestones) {
      const row = book.milestones.find((item) => item.id === patch.id && item.tradeId === trade.id);
      if (!row) continue;
      row.supplierEnabled = patch.supplierEnabled;
      row.supplierTrigger = patch.supplierTrigger;
      row.supplierSendAt = patch.supplierSendAt;
      row.buyerEnabled = patch.buyerEnabled;
      row.buyerTrigger = patch.buyerTrigger;
      row.buyerSendAt = patch.buyerSendAt;
    }
    const cadence = book.cadences.find((row) => row.tradeId === trade.id);
    if (cadence) {
      cadence.chaseAfterDays = input.chaseAfterDays;
      cadence.chaseMax = input.chaseMax;
      cadence.requireBuyerApproval = input.requireBuyerApproval;
    }
    audit(book, trade.id, input.actor, "Scheduled", "Cargo cadence updated.");
    queueDatedMessages(book, trade);
    return { book, result: true };
  });
}

function queueDatedMessages(book: TradeBook, trade: BookTrade) {
  for (const milestone of book.milestones.filter((row) => row.tradeId === trade.id)) {
    const plans: { audience: "supplier" | "buyer"; enabled: boolean; trigger: BookMilestone["supplierTrigger"]; sendAt: string }[] = [
      { audience: "supplier", enabled: milestone.supplierEnabled, trigger: milestone.supplierTrigger, sendAt: milestone.supplierSendAt },
      { audience: "buyer", enabled: milestone.buyerEnabled, trigger: milestone.buyerTrigger, sendAt: milestone.buyerSendAt },
    ];
    for (const plan of plans) {
      if (!plan.enabled || plan.trigger !== "at_datetime" || !plan.sendAt) continue;
      const direction = plan.audience === "supplier" ? "to_supplier" : "to_buyer";
      const existing = book.cargoMessages.find((row) => row.milestoneId === milestone.id && row.direction === direction && (row.status === "scheduled" || row.status === "draft" || row.status === "sent"));
      if (existing?.status === "sent") continue;
      const copy = templateFor(book, trade, milestone, plan.audience);
      if (existing) {
        existing.status = "scheduled";
        existing.scheduledFor = plan.sendAt;
        existing.to = copy.to;
        existing.cc = copy.cc || "";
        if (!existing.bodyEdited) {
          existing.subject = copy.subject;
          existing.body = copy.body;
        }
        continue;
      }
      book.cargoMessages.push({
        id: bookId("msg"),
        tradeId: trade.id,
        milestoneId: milestone.id,
        direction,
        kind: plan.audience === "supplier" ? "request" : "buyer_update",
        status: "scheduled",
        to: copy.to,
        cc: copy.cc || "",
        subject: copy.subject,
        body: copy.body,
        bodyEdited: false,
        attachments: [],
        scheduledFor: plan.sendAt,
        sentAt: "",
        providerMessageId: "",
        inReplyToId: "",
        threadKey: milestone.id,
        draftedFromMessageId: "",
        approvedBy: "",
        approvedAt: "",
        postToPortal: plan.audience === "buyer",
        chaseCount: 0,
        createdBy: "System",
        createdAt: nowIso(),
      });
      audit(book, trade.id, "System", "Scheduled", `${copy.subject} scheduled for ${plan.sendAt}.`, [], "system");
    }
  }
}

export async function addMilestone(ref: string, name: string, actor: string) {
  const title = name.trim();
  if (!title) throw new Error("Name the milestone.");
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    const cadence = book.cadences.find((row) => row.tradeId === trade.id);
    if (!cadence) throw new Error("Start the cadence first.");
    const sortOrder = book.milestones.filter((row) => row.tradeId === trade.id).length + 1;
    book.milestones.push({
      id: bookId("ms"),
      cadenceId: cadence.id,
      tradeId: trade.id,
      group: "pre_shipment",
      key: `custom-${sortOrder}`,
      name: title,
      hint: "Added for this trade",
      sortOrder,
      isCustom: true,
      supplierEnabled: true,
      supplierTrigger: "now",
      supplierSendAt: "",
      buyerEnabled: true,
      buyerTrigger: "after_supplier_reply",
      buyerSendAt: "",
      status: "planned",
      reachedAt: "",
      reachedSource: "",
    });
    audit(book, trade.id, actor, "Created", `Milestone ${title} added.`);
    return { book, result: true };
  });
}

function templateFor(book: TradeBook, trade: BookTrade, milestone: BookMilestone, audience: "supplier" | "buyer") {
  const saved = book.templates.find((row) => row.tradeId === trade.id && row.milestoneKey === milestone.key && row.audience === audience);
  if (saved) return { to: audience === "supplier" ? trade.supplier.email : trade.buyer.email, cc: "trade-ops@aquifert.example.com", subject: saved.subject, body: saved.body };
  return audience === "supplier" ? supplierRequestCopy(trade, milestone) : { ...buyerUpdateCopy(trade, milestone, ""), cc: "" };
}

export function composerDraft(book: TradeBook, trade: BookTrade, milestoneId: string, audience: "supplier" | "buyer") {
  const milestone = milestoneOrThrow(book, milestoneId);
  return { milestone, draft: templateFor(book, trade, milestone, audience) };
}

async function deliver(message: BookCargoMessage, attachments: { filename: string; content: Uint8Array; contentType: string }[]) {
  const settings = await getDeskSettings();
  const mailed = await sendEmail({
    kind: "trade-book",
    to: message.to,
    cc: message.cc ? [message.cc] : undefined,
    subject: message.subject,
    text: message.body,
    html: letterHtml(message.body),
    attachments,
    replyTo: undefined,
  }, settings.delivery);
  return mailed.providerId || mailed.id;
}

async function attachmentBytes(book: TradeBook, message: BookCargoMessage) {
  const files: { filename: string; content: Uint8Array; contentType: string }[] = [];
  for (const item of message.attachments) {
    if (item.versionId) {
      const version = book.versions.find((row) => row.id === item.versionId);
      if (!version) continue;
      const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
      if (bytes) files.push({ filename: version.fileName, content: bytes, contentType: version.mime || "application/pdf" });
    } else if (item.storageId) {
      const bytes = await readLibraryFile({ id: item.storageId, storedName: item.fileName });
      if (bytes) files.push({ filename: item.fileName, content: bytes, contentType: item.mime || "application/octet-stream" });
    }
  }
  return files;
}

export async function saveCargoMessage(input: {
  ref: string;
  messageId?: string;
  milestoneId: string;
  audience: "supplier" | "buyer";
  to: string;
  cc: string;
  subject: string;
  body: string;
  when: "now" | "schedule" | "draft";
  scheduledFor: string;
  postToPortal: boolean;
  saveTemplate: boolean;
  chase?: boolean;
  versionIds: string[];
  uploads: { name: string; mime: string; bytes: Uint8Array }[];
  actor: string;
}) {
  const book = await readTradeBook();
  const trade = tradeOrThrow(book, input.ref);
  if (trade.stage !== "cargo_in_transit" && trade.stage !== "discharge_complete") throw new Error("Cargo messages belong to a trade in transit.");
  const blocked = input.audience === "buyer" ? buyerDraftBlocked(trade, `${input.subject}\n${input.body}`, input.versionIds.map((id) => ({ kind: book.versions.find((row) => row.id === id)?.kind || "" }))) : supplierDraftBlocked(trade, `${input.subject}\n${input.body}`);
  if (blocked && input.when !== "draft") throw new Error(blocked);
  const stored: CargoAttachment[] = [];
  for (const versionId of input.versionIds) {
    const version = book.versions.find((row) => row.id === versionId && row.tradeId === trade.id);
    if (!version) throw new Error("That trade file was not found.");
    stored.push({ id: bookId("att"), fileName: version.fileName, mime: version.mime, storageId: version.storageId, kind: version.kind, versionId: version.id });
  }
  for (const upload of input.uploads) {
    const storageId = bookId("cfile");
    await putLibraryFile(storageId, upload.name, upload.bytes, upload.mime || "application/octet-stream");
    stored.push({ id: bookId("att"), fileName: upload.name, mime: upload.mime, storageId, kind: "upload", versionId: "" });
  }
  const messageId = await changeTradeBook((current) => {
    const live = tradeOrThrow(current, input.ref);
    const milestone = milestoneOrThrow(current, input.milestoneId);
    if (input.when === "schedule" && !input.scheduledFor) throw new Error("Choose the date and time to send.");
    const existing = input.messageId ? current.cargoMessages.find((row) => row.id === input.messageId && row.tradeId === live.id) : null;
    if (input.messageId && (!existing || (existing.status !== "scheduled" && existing.status !== "draft"))) throw new Error("Only a draft or a scheduled message can be edited.");
    const message: BookCargoMessage = existing ?? {
      id: bookId("msg"),
      tradeId: live.id,
      milestoneId: milestone.id,
      direction: input.audience === "supplier" ? "to_supplier" : "to_buyer",
      kind: input.audience === "supplier" ? "request" : "buyer_update",
      status: input.when === "draft" ? "draft" : input.when === "schedule" ? "scheduled" : "draft",
      to: input.to,
      cc: input.cc,
      subject: input.subject,
      body: input.body,
      bodyEdited: true,
      attachments: stored,
      scheduledFor: input.when === "schedule" ? input.scheduledFor : "",
      sentAt: "",
      providerMessageId: "",
      inReplyToId: "",
      threadKey: milestone.id,
      draftedFromMessageId: "",
      approvedBy: "",
      approvedAt: "",
      postToPortal: input.postToPortal,
      chaseCount: 0,
      createdBy: input.actor,
      createdAt: nowIso(),
    };
    message.to = input.to;
    message.cc = input.cc;
    message.subject = input.subject;
    message.body = input.body;
    message.bodyEdited = true;
    message.attachments = stored.length ? stored : message.attachments;
    message.scheduledFor = input.when === "schedule" ? input.scheduledFor : "";
    message.status = input.when === "draft" ? "draft" : input.when === "schedule" ? "scheduled" : "draft";
    message.postToPortal = input.postToPortal;
    if (!existing) current.cargoMessages.push(message);
    if (input.saveTemplate) {
      current.templates = current.templates.filter((row) => !(row.tradeId === live.id && row.milestoneKey === milestone.key && row.audience === input.audience));
      current.templates.push({ id: bookId("tpl"), tradeId: live.id, milestoneKey: milestone.key, audience: input.audience, subject: input.subject, body: input.body, updatedBy: input.actor });
    }
    if (input.when === "schedule") audit(current, live.id, input.actor, "Scheduled", `${message.subject} scheduled for ${input.scheduledFor}.`);
    if (input.audience === "supplier" && input.chase === false) {
      const cadence = current.cadences.find((row) => row.tradeId === live.id);
      if (cadence) {
        cadence.chaseAfterDays = 0;
        cadence.chaseMax = 0;
      }
    }
    return { book: current, result: message.id };
  });
  if (input.when === "now") await sendCargoMessage(messageId, input.actor);
  return messageId;
}

export async function approveBuyerDraft(input: { messageId: string; to: string; subject: string; body: string; postToPortal: boolean; actor: string }) {
  await changeTradeBook((book) => {
    const message = messageOrThrow(book, input.messageId);
    if (message.direction !== "to_buyer" || message.status !== "draft") throw new Error("That buyer update is not waiting for approval.");
    message.to = input.to;
    message.subject = input.subject;
    message.body = input.body;
    message.postToPortal = input.postToPortal;
    message.bodyEdited = true;
    return { book, result: true };
  });
  await sendCargoMessage(input.messageId, input.actor);
}

export async function sendCargoMessage(messageId: string, actor: string) {
  const book = await readTradeBook();
  const message = messageOrThrow(book, messageId);
  if (message.status === "sent" || message.status === "cancelled") throw new Error("That message has already been sent or cancelled.");
  const trade = book.trades.find((row) => row.id === message.tradeId);
  if (!trade) throw new Error("That trade was not found.");
  if (message.direction === "to_buyer") {
    const blocked = buyerDraftBlocked(trade, `${message.subject}\n${message.body}`, message.attachments);
    if (blocked) throw new Error(blocked);
  }
  const files = await attachmentBytes(book, message);
  const providerId = await deliver(message, files);
  return changeTradeBook((current) => {
    const live = messageOrThrow(current, messageId);
    const owner = current.trades.find((row) => row.id === live.tradeId);
    if (!owner) throw new Error("That trade was not found.");
    live.status = "sent";
    live.sentAt = nowIso();
    live.providerMessageId = providerId;
    live.approvedBy = live.direction === "to_buyer" ? actor : live.approvedBy;
    live.approvedAt = live.direction === "to_buyer" ? live.sentAt : live.approvedAt;
    const milestone = current.milestones.find((row) => row.id === live.milestoneId);
    if (milestone && milestone.status === "planned") milestone.status = "in_progress";
    if (live.direction === "to_buyer" && live.postToPortal) {
      current.portalUpdates.push({ id: bookId("upd"), tradeId: owner.id, audience: "buyer", title: live.subject.replace(/^\[[^\]]+\]\s*/, ""), body: live.body, at: live.sentAt, messageId: live.id });
    }
    audit(current, owner.id, actor, "Sent", `${live.direction === "to_buyer" ? "Buyer update" : "Supplier request"} sent: ${live.subject}.`);
    return { book: current, result: true };
  });
}

export async function cancelCargoMessage(messageId: string, actor: string) {
  return changeTradeBook((book) => {
    const message = messageOrThrow(book, messageId);
    if (message.status !== "scheduled" && message.status !== "draft") throw new Error("Only a draft or a scheduled message can be cancelled.");
    message.status = "cancelled";
    audit(book, message.tradeId, actor, "Scheduled", `Cancelled ${message.subject}.`);
    return { book, result: true };
  });
}

export async function recordSupplierReply(input: { ref: string; milestoneId: string; body: string; from: string; attachments: { name: string; mime: string; bytes: Uint8Array }[]; actor?: string }) {
  const stored: CargoAttachment[] = [];
  for (const upload of input.attachments) {
    const storageId = bookId("cfile");
    await putLibraryFile(storageId, upload.name, upload.bytes, upload.mime || "application/octet-stream");
    stored.push({ id: bookId("att"), fileName: upload.name, mime: upload.mime, storageId, kind: "supplier_raw", versionId: "" });
  }
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, input.ref);
    const milestone = milestoneOrThrow(book, input.milestoneId);
    const request = [...book.cargoMessages].reverse().find((row) => row.milestoneId === milestone.id && row.direction === "to_supplier" && row.status === "sent");
    const reply: BookCargoMessage = {
      id: bookId("msg"),
      tradeId: trade.id,
      milestoneId: milestone.id,
      direction: "from_supplier",
      kind: "reply",
      status: "received",
      to: "",
      cc: "",
      subject: request?.subject || `[${trade.ref}] ${milestone.name}`,
      body: input.body,
      bodyEdited: false,
      attachments: stored,
      scheduledFor: "",
      sentAt: nowIso(),
      providerMessageId: "",
      inReplyToId: request?.id || "",
      threadKey: milestone.id,
      draftedFromMessageId: "",
      approvedBy: "",
      approvedAt: "",
      postToPortal: false,
      chaseCount: 0,
      createdBy: trade.supplier.contact,
      createdAt: nowIso(),
    };
    book.cargoMessages.push(reply);
    milestone.status = "in_progress";
    const facts = buyerFactsFromReply(trade, input.body);
    const draftCopy = buyerUpdateCopy(trade, milestone, facts);
    const draft: BookCargoMessage = {
      ...reply,
      id: bookId("msg"),
      direction: "to_buyer",
      kind: "buyer_update",
      status: "draft",
      to: trade.buyer.email,
      subject: draftCopy.subject,
      body: draftCopy.body,
      attachments: [],
      sentAt: "",
      inReplyToId: reply.id,
      draftedFromMessageId: reply.id,
      postToPortal: true,
      createdBy: "System",
    };
    const cadence = book.cadences.find((row) => row.tradeId === trade.id);
    if (milestone.buyerEnabled) {
      for (const row of book.cargoMessages) {
        if (row.milestoneId === milestone.id && row.direction === "to_buyer" && row.status === "draft") row.status = "cancelled";
      }
      book.cargoMessages.push(draft);
    }
    audit(book, trade.id, trade.supplier.contact, "Replied", `${milestone.name}: reply received${stored.length ? ` with ${stored.length} file${stored.length === 1 ? "" : "s"}` : ""}.`, [], "supplier");
    return { book, result: { replyId: reply.id, draftId: milestone.buyerEnabled ? draft.id : "", holdForApproval: cadence?.requireBuyerApproval !== false } };
  });
}

export async function fileCargoAttachment(input: { messageId: string; attachmentId: string; documentName: string; actor: string }) {
  const book = await readTradeBook();
  const message = messageOrThrow(book, input.messageId);
  const attachment = message.attachments.find((item) => item.id === input.attachmentId);
  if (!attachment) throw new Error("That file was not found.");
  const bytes = await readLibraryFile({ id: attachment.storageId, storedName: attachment.fileName });
  if (!bytes) throw new Error("The file is missing.");
  return changeTradeBook(async (current) => {
    const live = messageOrThrow(current, input.messageId);
    const trade = current.trades.find((row) => row.id === live.tradeId);
    if (!trade) throw new Error("That trade was not found.");
    const name = input.documentName.trim() || "Bill of Lading";
    let doc = liveDocuments(current, trade.id).find((item) => item.name === name || (name === "Bill of Lading" && item.type === "bill_of_lading"));
    if (!doc) {
      doc = {
        id: bookId("doc"),
        tradeId: trade.id,
        name,
        type: name === "Bill of Lading" ? "bill_of_lading" : "custom",
        counterparty: "supplier",
        source: "request",
        status: "received",
        clientVisible: name === "Bill of Lading",
        clientAudience: "buyer",
        converts: false,
        currentOriginalVersionId: "",
        currentAquifertVersionId: "",
        sortOrder: 20,
        createdBy: input.actor,
        createdAt: nowIso(),
        removedAt: "",
        requestedAt: "",
        linkSentTo: "",
        seenAt: "",
      };
      current.documents.push(doc);
    }
    const version: BookVersion = {
      id: bookId("ver"),
      documentId: doc.id,
      tradeId: trade.id,
      versionNo: current.versions.filter((row) => row.documentId === doc.id && row.kind === "supplier_raw").length + 1,
      kind: "supplier_raw",
      storageId: "",
      fileName: attachment.fileName,
      mime: attachment.mime || "application/pdf",
      sizeBytes: bytes.byteLength,
      sourceChannel: "email_reply",
      derivedFromVersionId: "",
      signedByParty: "",
      signedAt: "",
      uploadedBy: trade.supplier.contact,
      createdAt: nowIso(),
      fields: {},
      reference: "",
    };
    version.storageId = `tb-${version.id}`;
    await putLibraryFile(version.storageId, version.fileName, bytes, version.mime);
    current.versions.push(version);
    doc.currentOriginalVersionId = version.id;
    doc.status = "received";
    const filed = live.attachments.find((item) => item.id === input.attachmentId);
    if (filed) filed.versionId = version.id;
    audit(current, trade.id, input.actor, "Filed", `${attachment.fileName} filed to ${doc.name}.`, [doc.id]);
    return { book: current, result: doc.id };
  });
}

export async function reachMilestone(ref: string, milestoneId: string, source: "tracking" | "admin", actor: string, outturnMt = 0) {
  return changeTradeBook(async (book) => {
    const trade = tradeOrThrow(book, ref);
    const milestone = milestoneOrThrow(book, milestoneId);
    if (milestone.tradeId !== trade.id) throw new Error("That milestone is not on this trade.");
    const at = nowIso();
    milestone.status = "done";
    milestone.reachedAt = at;
    milestone.reachedSource = source;
    if (milestone.key === "arrived") trade.arrivedAt = at;
    if (milestone.key === "berthed") trade.berthedAt = at;
    audit(book, trade.id, actor, "Milestone", `${milestone.name} recorded.`, [], source === "tracking" ? "system" : "admin");
    if (milestone.key === "discharge") {
      trade.stage = "discharge_complete";
      trade.dischargedAt = at;
      if (outturnMt > 0) trade.outturnMt = outturnMt;
      await generateTradeSummary(book, trade);
    }
    return { book, result: trade.stage };
  });
}

export async function advanceMockTrack(ref: string, actor: string) {
  const book = await readTradeBook();
  const trade = tradeOrThrow(book, ref);
  if (trade.stage !== "cargo_in_transit") throw new Error("Tracking runs while the cargo is in transit.");
  const current = book.vesselTracks.find((row) => row.tradeId === trade.id) ?? null;
  const next = mockTrackAt(trackStep(current) + 1, current?.etaDestination || "");
  await changeTradeBook((live) => {
    const owner = tradeOrThrow(live, ref);
    const track = live.vesselTracks.find((row) => row.tradeId === owner.id);
    const etaMoved = Boolean(track && track.etaDestination && next.etaDestination !== track.etaDestination);
    if (track) {
      track.lat = next.lat;
      track.lon = next.lon;
      track.speedKn = next.speedKn;
      track.courseDeg = next.courseDeg;
      track.statusText = next.statusText;
      track.etaPrevious = track.etaDestination;
      track.etaDestination = next.etaDestination;
      track.distanceToGoNm = next.distanceToGoNm;
      track.fetchedAt = nowIso();
      track.waypoint = next.waypoint;
    }
    if (next.key) {
      live.vesselEvents.push({ id: bookId("evt"), tradeId: owner.id, type: next.key === "discharge" ? "discharge_complete" : next.key === "arrived" ? "arrived_anchorage" : next.key === "berthed" ? "berthed" : next.key === "departed" ? "departed" : "passed_waypoint", waypoint: next.waypoint, at: nowIso() });
    }
    if (etaMoved) live.vesselEvents.push({ id: bookId("evt"), tradeId: owner.id, type: "eta_changed", waypoint: next.waypoint, at: nowIso() });
    return { book: live, result: next.key };
  });
  const after = await readTradeBook();
  const owner = tradeOrThrow(after, ref);
  const milestone = after.milestones.find((row) => row.tradeId === owner.id && row.key === next.key);
  if (milestone && milestone.status !== "done") {
    if (milestone.buyerEnabled && milestone.buyerTrigger === "vessel_reaches") {
      const copy = buyerUpdateCopy(owner, milestone, `${milestone.name}.`);
      const id = await saveCargoMessage({ ref, milestoneId: milestone.id, audience: "buyer", to: copy.to, cc: "", subject: copy.subject, body: copy.body, when: "now", scheduledFor: "", postToPortal: true, saveTemplate: false, versionIds: [], uploads: [], actor: "System" });
      void id;
    }
    if (milestone.supplierEnabled && milestone.supplierTrigger === "vessel_reaches") {
      const copy = supplierRequestCopy(owner, milestone);
      await saveCargoMessage({ ref, milestoneId: milestone.id, audience: "supplier", to: copy.to, cc: copy.cc, subject: copy.subject, body: copy.body, when: "now", scheduledFor: "", postToPortal: false, saveTemplate: false, versionIds: [], uploads: [], actor: "System" });
    }
    await reachMilestone(ref, milestone.id, "tracking", actor, milestone.key === "discharge" ? owner.quantityMt : 0);
  }
  if (next.key === "eta") {
    const eta = after.milestones.find((row) => row.tradeId === owner.id && row.key === "eta");
    if (eta?.buyerEnabled) {
      const copy = buyerUpdateCopy(owner, eta, `The arrival estimate is now ${next.etaDestination}.`);
      await saveCargoMessage({ ref, milestoneId: eta.id, audience: "buyer", to: copy.to, cc: "", subject: copy.subject, body: copy.body, when: "now", scheduledFor: "", postToPortal: true, saveTemplate: false, versionIds: [], uploads: [], actor: "System" });
    }
  }
  return next;
}

export async function runDueCargo(now = new Date()) {
  await changeTradeBook((current) => {
    for (const draft of current.cargoMessages.filter((row) => row.direction === "to_buyer" && row.status === "draft")) {
      const replaced = current.cargoMessages.some((row) => row.milestoneId === draft.milestoneId && row.direction === "to_buyer" && row.status === "sent" && row.createdAt > draft.createdAt);
      if (replaced) draft.status = "cancelled";
    }
    return { book: current, result: true };
  });
  const book = await readTradeBook();
  let sent = 0;
  for (const message of book.cargoMessages) {
    const cadence = book.cadences.find((row) => row.tradeId === message.tradeId);
    if (!dueToSend(message, now, cadence?.timezone || "Europe/London")) continue;
    await sendCargoMessage(message.id, "System");
    sent += 1;
  }
  const fresh = await readTradeBook();
  for (const request of fresh.cargoMessages.filter((row) => row.direction === "to_supplier" && row.kind === "request" && row.status === "sent")) {
    const cadence = fresh.cadences.find((row) => row.tradeId === request.tradeId);
    if (!cadence) continue;
    const replied = fresh.cargoMessages.some((row) => row.milestoneId === request.milestoneId && row.direction === "from_supplier");
    if (replied || request.chaseCount >= cadence.chaseMax) continue;
    const due = Date.parse(request.sentAt) + cadence.chaseAfterDays * 24 * 60 * 60 * 1000;
    if (now.getTime() < due) continue;
    const trade = fresh.trades.find((row) => row.id === request.tradeId);
    if (!trade || trade.stage !== "cargo_in_transit") continue;
    await changeTradeBook((current) => {
      const live = current.cargoMessages.find((row) => row.id === request.id);
      if (live) live.chaseCount += 1;
      return { book: current, result: true };
    });
    const chaserId = await saveCargoMessage({
      ref: trade.ref,
      milestoneId: request.milestoneId,
      audience: "supplier",
      to: request.to,
      cc: request.cc,
      subject: request.subject,
      body: `${request.body}\n\nThis is a reminder. Please reply with the update.`,
      when: "now",
      scheduledFor: "",
      postToPortal: false,
      saveTemplate: false,
      versionIds: [],
      uploads: [],
      actor: "System",
    });
    void chaserId;
    sent += 1;
  }
  return { sent };
}

export async function fileCargoReply(input: { from: string; subject: string; text: string; attachments?: { filename: string; content: Buffer; contentType: string }[] }) {
  const book = await readTradeBook();
  const from = input.from.trim().toLowerCase();
  const trade = book.trades.find((row) => row.supplier.email.trim().toLowerCase() === from && input.subject.includes(row.ref) && (row.stage === "cargo_in_transit" || row.stage === "discharge_complete"));
  if (!trade) return false;
  const open = [...book.cargoMessages].reverse().find((row) => row.tradeId === trade.id && row.direction === "to_supplier" && row.status === "sent" && input.subject.includes(row.subject.replace(/^Re:\s*/i, "").slice(0, 24)));
  const milestone = book.milestones.find((row) => row.id === open?.milestoneId) || book.milestones.find((row) => row.tradeId === trade.id && row.status !== "done" && row.supplierEnabled);
  if (!milestone) return false;
  await recordSupplierReply({
    ref: trade.ref,
    milestoneId: milestone.id,
    body: input.text,
    from: input.from,
    attachments: (input.attachments ?? []).map((file) => ({ name: file.filename, mime: file.contentType, bytes: new Uint8Array(file.content) })),
  });
  return true;
}
