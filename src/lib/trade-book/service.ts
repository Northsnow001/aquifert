import "server-only";

import { headers } from "next/headers";
import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { STANDARD_DOCS, uploadAllowed, standardDoc } from "@/lib/trade-book/catalogue";
import { compareVersion, fieldsFromText } from "@/lib/trade-book/compare";
import { bookId, nowIso } from "@/lib/trade-book/ids";
import { tradeSummaryPdf } from "@/lib/trade-book/pdf";
import { acceptReady, audienceFor, buyerSummaryDocuments, currentVersion, defaultVisible, liveDocuments, moveStatus, rawCrossSend, tradeStageLabel } from "@/lib/trade-book/rules";
import { changeTradeBook, readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import { letterHtml, requestTemplate, sendTemplate, summaryTemplate } from "@/lib/trade-book/templates";
import { hashUploadToken, linkExpiry, newUploadToken, tokenMatches } from "@/lib/trade-book/tokens";
import type { AuditAction, BookAudit, BookDocument, BookTrade, BookVersion, DocStatus, Party, TermFields, TradeBook, VersionKind } from "@/lib/trade-book/types";

async function origin() {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function audit(book: TradeBook, tradeId: string, actorName: string, action: AuditAction, detail: string, documentIds: string[] = [], actorType: BookAudit["actorType"] = "admin") {
  book.audit.push({ id: bookId("aud"), tradeId, at: nowIso(), actorType, actorName, action, documentIds, detail });
}

function tradeOrThrow(book: TradeBook, ref: string) {
  const trade = tradeByRef(book, ref);
  if (!trade) throw new Error("That trade was not found.");
  return trade;
}

function standardDocList(party: Party) {
  return STANDARD_DOCS.filter((item) => item.party === party);
}

function docOrThrow(book: TradeBook, documentId: string) {
  const doc = book.documents.find((item) => item.id === documentId && !item.removedAt);
  if (!doc) throw new Error("That document was not found.");
  return doc;
}

async function storeBytes(version: BookVersion, bytes: Uint8Array) {
  await putLibraryFile(version.storageId, version.fileName, bytes, version.mime || "application/pdf");
}

function nextVersionNo(book: TradeBook, documentId: string, kind: VersionKind) {
  const group = kind === "aquifert_converted" || kind === "aquifert_edited" ? ["aquifert_converted", "aquifert_edited"] : [kind];
  const nums = book.versions.filter((row) => row.documentId === documentId && group.includes(row.kind)).map((row) => row.versionNo);
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

async function addVersion(book: TradeBook, doc: BookDocument, input: { kind: VersionKind; fileName: string; mime: string; bytes: Uint8Array; actor: string; channel: BookVersion["sourceChannel"]; fields?: TermFields; derivedFrom?: string; signedBy?: string }) {
  const version: BookVersion = {
    id: bookId("ver"),
    documentId: doc.id,
    tradeId: doc.tradeId,
    versionNo: nextVersionNo(book, doc.id, input.kind),
    kind: input.kind,
    storageId: "",
    fileName: input.fileName.replace(/[^\w.\- ()&]+/g, "_") || "document.pdf",
    mime: input.mime || "application/pdf",
    sizeBytes: input.bytes.byteLength,
    sourceChannel: input.channel,
    derivedFromVersionId: input.derivedFrom || "",
    signedByParty: input.signedBy || "",
    signedAt: input.signedBy ? nowIso() : "",
    uploadedBy: input.actor,
    createdAt: nowIso(),
    fields: input.fields ?? {},
    reference: "",
  };
  version.storageId = `tb-${version.id}`;
  await storeBytes(version, input.bytes);
  book.versions.push(version);
  if (input.kind === "aquifert_converted" || input.kind === "aquifert_edited") doc.currentAquifertVersionId = version.id;
  else doc.currentOriginalVersionId = version.id;
  return version;
}

export async function acceptFirmOffer(ref: string, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    if (!acceptReady(trade)) throw new Error("The firm offer is not ready to accept.");
    const at = nowIso();
    trade.stage = "execution";
    trade.contextLockedAt = at;
    trade.offer.acceptedAt = at;
    trade.offer.acceptedBy = actor;
    audit(book, trade.id, actor, "Accepted", `Firm offer marked as accepted (sell ${trade.offer.currency} ${trade.offer.sellPrice.toFixed(2)} / MT ${trade.offer.sellIncoterm}, buy ${trade.offer.currency} ${trade.offer.buyPrice.toFixed(2)} / MT ${trade.offer.buyIncoterm}); trade moved to execution.`);
    return { book, result: trade.ref };
  });
}

export async function withdrawFirmOffer(ref: string, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    if (trade.stage !== "negotiation") throw new Error("This firm offer is already locked.");
    trade.withdrawnAt = nowIso();
    audit(book, trade.id, actor, "Flagged", "Firm offer withdrawn.");
    return { book, result: true };
  });
}

export async function addDocument(input: { ref: string; type: string; name: string; counterparty: Party; source: "request" | "upload"; actor: string; file?: { name: string; mime: string; bytes: Uint8Array } }) {
  return changeTradeBook(async (book) => {
    const trade = tradeOrThrow(book, input.ref);
    if (trade.stage === "negotiation" || !trade.contextLockedAt) throw new Error("Accept the firm offer before adding documents.");
    const standard = standardDoc(input.type);
    const name = (input.type === "custom" ? input.name : standard?.name || input.name).trim();
    if (!name) throw new Error("Name the document.");
    const doc: BookDocument = {
      id: bookId("doc"),
      tradeId: trade.id,
      name,
      type: input.type === "custom" ? "custom" : input.type,
      counterparty: input.counterparty,
      source: input.source,
      status: "draft",
      clientVisible: defaultVisible(input.type),
      clientAudience: audienceFor(input.type, input.counterparty),
      converts: Boolean(standard?.converts),
      currentOriginalVersionId: "",
      currentAquifertVersionId: "",
      sortOrder: liveDocuments(book, trade.id).length + 1,
      createdBy: input.actor,
      createdAt: nowIso(),
      removedAt: "",
      requestedAt: "",
      linkSentTo: "",
      seenAt: "",
    };
    book.documents.push(doc);
    audit(book, trade.id, input.actor, "Created", `${name} added for the ${input.counterparty}.`, [doc.id]);
    if (input.source === "upload") {
      if (!input.file) throw new Error("Choose the file to upload.");
      const problem = uploadAllowed(input.file.name, input.file.mime, input.file.bytes.byteLength);
      if (problem) throw new Error(problem);
      const kind: VersionKind = input.counterparty === "buyer" ? "buyer_raw" : "supplier_raw";
      await addVersion(book, doc, { kind: input.type === "proforma_invoice" ? "uploaded_by_aquifert" : kind, fileName: input.file.name, mime: input.file.mime, bytes: input.file.bytes, actor: input.actor, channel: "admin_upload" });
      moveStatus(doc, input.type === "proforma_invoice" || standard?.created ? "ready_to_send" : "received");
      audit(book, trade.id, input.actor, "Uploaded", `${input.file.name} uploaded for ${name}.`, [doc.id]);
    }
    return { book, result: { id: doc.id, party: doc.counterparty, source: doc.source } };
  });
}

export async function setVisibility(documentId: string, visible: boolean, actor: string) {
  return changeTradeBook((book) => {
    const doc = docOrThrow(book, documentId);
    const trade = book.trades.find((item) => item.id === doc.tradeId);
    if (!trade) throw new Error("That trade was not found.");
    doc.clientVisible = visible;
    const page = doc.clientAudience === "buyer" ? `${trade.buyer.company}'s trades page` : `${trade.supplier.company}'s trades page`;
    audit(book, trade.id, actor, "Shared", `${doc.name} ${visible ? "will show" : "is hidden"} on ${page}.`, [doc.id]);
    return { book, result: `${doc.name} will ${visible ? "show" : "stay hidden"} on ${page}.` };
  });
}

export async function removeDocument(documentId: string, actor: string) {
  return changeTradeBook((book) => {
    const doc = docOrThrow(book, documentId);
    doc.removedAt = nowIso();
    audit(book, doc.tradeId, actor, "Created", `${doc.name} removed from the trade. Its versions stay on the audit trail.`, [doc.id]);
    return { book, result: true };
  });
}

export async function adminUpload(input: { documentId: string; name: string; mime: string; bytes: Uint8Array; actor: string }) {
  return changeTradeBook(async (book) => {
    const doc = docOrThrow(book, input.documentId);
    const problem = uploadAllowed(input.name, input.mime, input.bytes.byteLength);
    if (problem) throw new Error(problem);
    const kind: VersionKind = doc.counterparty === "buyer" ? "buyer_raw" : "supplier_raw";
    const version = await addVersion(book, doc, { kind: doc.type === "proforma_invoice" ? "uploaded_by_aquifert" : kind, fileName: input.name, mime: input.mime, bytes: input.bytes, actor: input.actor, channel: "admin_upload" });
    if (doc.status === "requested" || doc.status === "discrepancy" || doc.status === "draft") moveStatus(doc, doc.type === "proforma_invoice" ? "ready_to_send" : "received");
    else if (doc.status === "received") doc.status = "received";
    else if (canMoveStatus(doc.status)) doc.status = "received";
    audit(book, doc.tradeId, input.actor, "Uploaded", `v${version.versionNo} uploaded by the trade desk (${input.name}).`, [doc.id]);
    return { book, result: version.id };
  });
}

function canMoveStatus(status: DocStatus) {
  return status !== "signed" && status !== "signed_by_buyer";
}

export async function ensurePartyDocuments(ref: string, party: Party, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    if (trade.stage === "negotiation" || !trade.contextLockedAt) throw new Error("Accept the firm offer before requesting documents.");
    const existing = new Set(liveDocuments(book, trade.id).filter((doc) => doc.counterparty === party).map((doc) => doc.type));
    for (const item of standardDocList(party)) {
      if (existing.has(item.type)) continue;
      const doc: BookDocument = {
        id: bookId("doc"),
        tradeId: trade.id,
        name: item.name,
        type: item.type,
        counterparty: party,
        source: item.created ? "create_in_aquifert" : "request",
        status: "draft",
        clientVisible: defaultVisible(item.type),
        clientAudience: audienceFor(item.type, party),
        converts: item.converts,
        currentOriginalVersionId: "",
        currentAquifertVersionId: "",
        sortOrder: liveDocuments(book, trade.id).length + 1,
        createdBy: actor,
        createdAt: nowIso(),
        removedAt: "",
        requestedAt: "",
        linkSentTo: "",
        seenAt: "",
      };
      book.documents.push(doc);
      audit(book, trade.id, actor, "Created", `${item.name} added for the ${party}.`, [doc.id]);
    }
    return { book, result: true };
  });
}

export async function setCurrentVersion(documentId: string, versionId: string, actor: string) {
  return changeTradeBook((book) => {
    const doc = docOrThrow(book, documentId);
    const version = book.versions.find((row) => row.id === versionId && row.documentId === doc.id);
    if (!version) throw new Error("That version was not found.");
    if (version.kind === "aquifert_converted" || version.kind === "aquifert_edited") doc.currentAquifertVersionId = version.id;
    else doc.currentOriginalVersionId = version.id;
    audit(book, doc.tradeId, actor, "Uploaded", `${doc.name} current version set to v${version.versionNo}. The file itself was not changed.`, [doc.id]);
    return { book, result: true };
  });
}

async function issueLink(book: TradeBook, trade: BookTrade, party: Party, documentIds: string[], purpose: "request" | "signed_copy" | "countersigned_copy") {
  const token = newUploadToken();
  book.links.push({
    id: bookId("lnk"),
    tradeId: trade.id,
    counterparty: party,
    tokenHash: hashUploadToken(token),
    allowedDocumentIds: documentIds,
    purpose,
    expiresAt: linkExpiry(),
    revokedAt: "",
    lastUsedAt: "",
    createdAt: nowIso(),
  });
  return token;
}

export async function sendRequest(input: { ref: string; party: Party; documentIds: string[]; to: string; cc: string; subject: string; body: string; includeUploadLink: boolean; actor: string }) {
  const book = await readTradeBook();
  const trade = tradeOrThrow(book, input.ref);
  if (!input.documentIds.length) throw new Error("Choose at least one document.");
  const docs = input.documentIds.map((id) => docOrThrow(book, id));
  if (docs.some((doc) => doc.tradeId !== trade.id || doc.counterparty !== input.party)) throw new Error("Those documents are not on this side of the trade.");
  let token = "";
  const saved = await changeTradeBook(async (current) => {
    const live = tradeOrThrow(current, input.ref);
    if (input.includeUploadLink) token = await issueLink(current, live, input.party, input.documentIds, "request");
    return { book: current, result: true };
  });
  void saved;
  const href = token ? `${await origin()}/u/${token}` : "";
  const settings = await getDeskSettings();
  const mailed = await sendEmail({
    kind: "trade-book",
    to: input.to,
    cc: input.cc ? [input.cc] : undefined,
    subject: input.subject,
    text: href ? `${input.body}\n\nUpload documents: ${href}` : input.body,
    html: letterHtml(input.body, href ? { label: `Upload documents for ${trade.ref}`, href, expires: new Date(linkExpiry()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) } : undefined),
  }, settings.delivery);
  return changeTradeBook((current) => {
    const live = tradeOrThrow(current, input.ref);
    for (const id of input.documentIds) {
      const doc = docOrThrow(current, id);
      if (doc.status === "draft" || doc.status === "discrepancy" || doc.status === "received") moveStatus(doc, "requested");
      doc.requestedAt = nowIso();
      doc.linkSentTo = input.party === "buyer" ? live.buyer.contact : live.supplier.contact;
      doc.seenAt = "";
    }
    current.requests.push({ id: bookId("req"), tradeId: live.id, counterparty: input.party, recipientEmail: input.to, cc: input.cc, subject: input.subject, body: input.body, bodyEdited: false, includeUploadLink: input.includeUploadLink, documentIds: input.documentIds, sentAt: nowIso(), sentBy: input.actor });
    audit(current, live.id, input.actor, "Requested", `Email to ${input.to}${href ? " with a secure upload link" : ""}. ${mailed.status === "sent" ? "Sent." : "The email was held or could not be sent."}`, input.documentIds);
    return { book: current, result: { token, mail: mailed.status, preview: href } };
  });
}

export function resolveUploadLink(book: TradeBook, token: string) {
  const link = book.links.find((row) => tokenMatches(token, row.tokenHash));
  if (!link || link.revokedAt) return { ok: false as const, reason: "This upload link is not valid." };
  if (Date.parse(link.expiresAt) < Date.now()) return { ok: false as const, reason: "This upload link has expired." };
  const trade = book.trades.find((row) => row.id === link.tradeId);
  if (!trade) return { ok: false as const, reason: "This upload link is not valid." };
  const documents = link.allowedDocumentIds.map((id) => book.documents.find((doc) => doc.id === id && !doc.removedAt)).filter((doc): doc is BookDocument => Boolean(doc));
  return { ok: true as const, link, trade, documents };
}

export async function submitUpload(token: string, files: { documentId: string; name: string; mime: string; bytes: Uint8Array }[], note: string) {
  const book = await readTradeBook();
  const resolved = resolveUploadLink(book, token);
  if (!resolved.ok) throw new Error(resolved.reason);
  if (!files.length) throw new Error("Add at least one file.");
  return changeTradeBook(async (current) => {
    const again = resolveUploadLink(current, token);
    if (!again.ok) throw new Error(again.reason);
    const filed: string[] = [];
    for (const file of files) {
      if (!again.link.allowedDocumentIds.includes(file.documentId)) throw new Error("That document is not on this upload link.");
      const problem = uploadAllowed(file.name, file.mime, file.bytes.byteLength);
      if (problem) throw new Error(problem);
      const doc = docOrThrow(current, file.documentId);
      const signed = again.link.purpose !== "request";
      const kind: VersionKind = signed ? "signed" : again.link.counterparty === "buyer" ? "buyer_raw" : "supplier_raw";
      const version = await addVersion(current, doc, { kind, fileName: file.name, mime: file.mime, bytes: file.bytes, actor: again.link.counterparty === "buyer" ? again.trade.buyer.contact : again.trade.supplier.contact, channel: "upload_link", signedBy: signed ? again.link.counterparty : "" });
      if (signed && doc.type === "sales_contract") moveStatus(doc, "signed_by_buyer");
      else if (signed && doc.type === "purchase_contract") {
        moveStatus(doc, "signed");
        const sales = liveDocuments(current, again.trade.id).find((item) => item.type === "sales_contract");
        if (sales && (sales.status === "signed_by_buyer" || sales.status === "signed")) again.trade.stage = "documents_complete";
      } else if (doc.status === "requested" || doc.status === "discrepancy" || doc.status === "draft") moveStatus(doc, "received");
      else doc.status = "received";
      doc.seenAt = "";
      filed.push(doc.name);
      audit(current, again.trade.id, version.uploadedBy, signed ? "Signed" : "Uploaded", `v${version.versionNo} received through the upload link (${file.name}).`, [doc.id], again.link.counterparty);
    }
    again.link.lastUsedAt = nowIso();
    if (note.trim()) audit(current, again.trade.id, again.link.counterparty === "buyer" ? again.trade.buyer.contact : again.trade.supplier.contact, "Uploaded", `Note: ${note.trim().slice(0, 400)}`, [], again.link.counterparty);
    return { book: current, result: { count: filed.length, names: filed, contact: again.link.counterparty === "buyer" ? again.trade.buyer.contact : again.trade.supplier.contact } };
  });
}

export async function refreshComparison(documentId: string) {
  return changeTradeBook(async (book) => {
    const doc = docOrThrow(book, documentId);
    const trade = book.trades.find((item) => item.id === doc.tradeId);
    const version = currentVersion(book, doc, "original");
    if (!trade || !version) throw new Error("There is no file to compare.");
    if (!Object.keys(version.fields).length) {
      const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
      if (bytes) {
        const { extractPdfText } = await import("@/lib/trade-execution/certificate-pdf");
        version.fields = fieldsFromText(await extractPdfText(bytes).catch(() => ""), version.fields);
      }
    }
    const rows = compareVersion(trade, doc.counterparty, version);
    book.comparisons = book.comparisons.filter((row) => row.versionId !== version.id);
    for (const row of rows) book.comparisons.push({ versionId: version.id, ...row, editedValue: "", editedBy: "" });
    return { book, result: rows };
  });
}

export async function saveComparisonEdits(documentId: string, edits: TermFields, actor: string) {
  return changeTradeBook(async (book) => {
    const doc = docOrThrow(book, documentId);
    const source = currentVersion(book, doc, "original");
    if (!source) throw new Error("There is no file to edit.");
    const bytes = await readLibraryFile({ id: source.storageId, storedName: source.fileName });
    if (!bytes) throw new Error("The original file is missing.");
    const version = await addVersion(book, doc, { kind: "aquifert_edited", fileName: source.fileName, mime: source.mime, bytes, actor, channel: "admin_upload", fields: { ...source.fields, ...edits }, derivedFrom: source.id });
    audit(book, doc.tradeId, actor, "Verified", `Edited terms saved as Aquifert edited v${version.versionNo}. The original v${source.versionNo} is unchanged.`, [doc.id]);
    return { book, result: version.id };
  });
}

export async function flagDocument(documentId: string, note: string, actor: string) {
  return changeTradeBook((book) => {
    const doc = docOrThrow(book, documentId);
    moveStatus(doc, "discrepancy");
    audit(book, doc.tradeId, actor, "Flagged", note.trim() || `${doc.name} differs from the firm offer.`, [doc.id]);
    return { book, result: true };
  });
}

export async function verifyDocument(documentId: string, note: string, actor: string) {
  return changeTradeBook((book) => {
    const doc = docOrThrow(book, documentId);
    const version = currentVersion(book, doc, "aquifert") ?? currentVersion(book, doc, "original");
    const differs = book.comparisons.filter((row) => row.versionId === version?.id && !row.match).length;
    if (differs && !note.trim()) throw new Error("Add a note before verifying with known differences.");
    moveStatus(doc, "verified");
    audit(book, doc.tradeId, actor, "Verified", differs ? `Verified with ${differs} known difference${differs === 1 ? "" : "s"}. ${note.trim()}` : `${doc.name} compared with the firm offer: all terms match.`, [doc.id]);
    return { book, result: true };
  });
}

export async function markStudioSaved(input: { documentId: string; bytes: Uint8Array; fileName: string; actor: string; sourceVersionId: string }) {
  return changeTradeBook(async (book) => {
    const doc = docOrThrow(book, input.documentId);
    const version = await addVersion(book, doc, { kind: "aquifert_converted", fileName: input.fileName, mime: "application/pdf", bytes: input.bytes, actor: input.actor, channel: "studio_save", derivedFrom: input.sourceVersionId });
    if (doc.status === "verified" || doc.status === "received" || doc.status === "draft" || doc.status === "converted") doc.status = "converted";
    else moveStatus(doc, "converted");
    audit(book, doc.tradeId, input.actor, "Converted", `Aquifert copy v${version.versionNo} saved from Document Studio beside the original.`, [doc.id]);
    return { book, result: { version: version.versionNo, tradeId: doc.tradeId } };
  });
}

export async function sendDocuments(input: { ref: string; party: Party; versionIds: string[]; to: string; cc: string; subject: string; body: string; signedCopy: boolean; buttonText: string; rawAcknowledged: boolean; actor: string }) {
  const book = await readTradeBook();
  const trade = tradeOrThrow(book, input.ref);
  const versions = input.versionIds.map((id) => book.versions.find((row) => row.id === id)).filter((row): row is BookVersion => Boolean(row));
  if (!versions.length) throw new Error("Choose at least one file.");
  if (versions.some((row) => row.tradeId !== trade.id)) throw new Error("Those files are not on this trade.");
  const raw = versions.filter((row) => rawCrossSend(row, input.party));
  if (raw.length && !input.rawAcknowledged) throw new Error("A raw file of the other party needs an explicit acknowledgement before it can be sent.");
  const attachments = [];
  for (const version of versions) {
    const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
    if (!bytes) throw new Error(`${version.fileName} is missing from storage.`);
    attachments.push({ filename: version.fileName, content: bytes, contentType: version.mime });
  }
  let token = "";
  if (input.signedCopy) {
    await changeTradeBook(async (current) => {
      const live = tradeOrThrow(current, input.ref);
      const docIds = [...new Set(versions.map((row) => row.documentId))];
      token = await issueLink(current, live, input.party, docIds, input.party === "buyer" ? "signed_copy" : "countersigned_copy");
      return { book: current, result: true };
    });
  }
  const href = token ? `${await origin()}/u/${token}` : "";
  const settings = await getDeskSettings();
  const mailed = await sendEmail({
    kind: "trade-book",
    to: input.to,
    cc: input.cc ? [input.cc] : undefined,
    subject: input.subject,
    text: href ? `${input.body}\n\n${input.buttonText}: ${href}` : input.body,
    html: letterHtml(input.body, href ? { label: input.buttonText, href, expires: "in 14 days" } : undefined),
    attachments,
  }, settings.delivery);
  return changeTradeBook((current) => {
    const live = tradeOrThrow(current, input.ref);
    for (const version of versions) {
      const doc = docOrThrow(current, version.documentId);
      const next: DocStatus = input.signedCopy ? "awaiting_signature" : "sent";
      if (doc.status !== next) {
        try { moveStatus(doc, next); } catch { doc.status = next; }
      }
    }
    current.sends.push({ id: bookId("send"), tradeId: live.id, recipientParty: input.party, to: input.to, cc: input.cc, subject: input.subject, body: input.body, attachmentVersionIds: input.versionIds, uploadButtonEnabled: input.signedCopy, uploadButtonText: input.buttonText, rawFileAcknowledged: input.rawAcknowledged, sentAt: nowIso(), sentBy: input.actor, providerId: mailed.providerId || "" });
    audit(current, live.id, input.actor, "Sent", `Sent to ${input.to}${input.signedCopy ? " with a signed-copy link" : ""}. ${versions.length} file${versions.length === 1 ? "" : "s"}.`, versions.map((row) => row.documentId));
    return { book: current, result: { mail: mailed.status, preview: href } };
  });
}

export function signingChecks(book: TradeBook, trade: BookTrade) {
  const docs = liveDocuments(book, trade.id);
  const sales = docs.find((doc) => doc.type === "sales_contract");
  const di = docs.find((doc) => doc.type === "documentary_instructions");
  const payment = book.payments.find((row) => row.tradeId === trade.id && row.type === "buyer_prepayment");
  return {
    buyerSigned: Boolean(sales && (sales.status === "signed_by_buyer" || sales.status === "signed")),
    buyerDiVerified: Boolean(di && (di.status === "verified" || di.status === "converted" || di.status === "sent" || di.status === "signed")),
    prepaymentConfirmed: Boolean(payment),
    payment,
  };
}

export async function recordSigningCheck(ref: string, reason: string, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    const checks = signingChecks(book, trade);
    const allMet = checks.buyerSigned && checks.buyerDiVerified && checks.prepaymentConfirmed;
    if (!allMet && !reason.trim()) throw new Error("Enter a reason for sending now.");
    book.signing.push({ id: bookId("sig"), tradeId: trade.id, checks: { buyerSigned: checks.buyerSigned, buyerDiVerified: checks.buyerDiVerified, prepaymentConfirmed: checks.prepaymentConfirmed }, allMet, overrideReason: reason.trim(), decidedBy: actor, decidedAt: nowIso() });
    if (!allMet) audit(book, trade.id, actor, "Signed", `Signing check overridden: ${reason.trim()}`);
    return { book, result: { allMet } };
  });
}

export async function confirmPrepayment(ref: string, amount: number, actor: string) {
  return changeTradeBook((book) => {
    const trade = tradeOrThrow(book, ref);
    book.payments = book.payments.filter((row) => !(row.tradeId === trade.id && row.type === "buyer_prepayment"));
    book.payments.push({ id: bookId("pay"), tradeId: trade.id, type: "buyer_prepayment", amount, currency: trade.offer.currency, confirmedAt: nowIso(), confirmedBy: actor });
    audit(book, trade.id, actor, "Payment", `${trade.offer.currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2 })} prepayment confirmed.`, [], "finance");
    return { book, result: true };
  });
}

export async function uploadSignedSupplierContract(input: { ref: string; name: string; mime: string; bytes: Uint8Array; signer: string; signedOn: string; initialled: boolean; actor: string }) {
  if (!input.initialled) throw new Error("Confirm that every page is initialled and the signature page is complete.");
  return changeTradeBook(async (book) => {
    const trade = tradeOrThrow(book, input.ref);
    const doc = liveDocuments(book, trade.id).find((item) => item.type === "purchase_contract");
    if (!doc) throw new Error("Add the purchase contract before uploading the signed copy.");
    const problem = uploadAllowed(input.name, input.mime, input.bytes.byteLength);
    if (problem) throw new Error(problem);
    const version = await addVersion(book, doc, { kind: "signed", fileName: input.name, mime: input.mime, bytes: input.bytes, actor: input.actor, channel: "admin_upload", signedBy: "aquifert" });
    version.signedAt = input.signedOn || nowIso();
    doc.status = "ready_to_sign";
    audit(book, trade.id, input.actor, "Signed", `Aquifert signed copy stored as v${version.versionNo}, signed by ${input.signer}.`, [doc.id]);
    return { book, result: version.id };
  });
}

export function summaryKeyDates(book: TradeBook, trade: BookTrade) {
  const payment = book.payments.find((row) => row.tradeId === trade.id);
  const reached = (key: string) => book.milestones.find((row) => row.tradeId === trade.id && row.key === key)?.reachedAt.slice(0, 10) || "";
  const sales = liveDocuments(book, trade.id).find((doc) => doc.type === "sales_contract");
  const signedAt = sales ? currentVersion(book, sales, "original")?.signedAt || currentVersion(book, sales, "aquifert")?.signedAt || "" : "";
  return {
    accepted: trade.offer.acceptedAt.slice(0, 10),
    prepaid: payment?.confirmedAt.slice(0, 10) || "",
    signed: signedAt.slice(0, 10) || trade.contextLockedAt.slice(0, 10),
    loaded: reached("loading_bl"),
    departed: reached("departed"),
    arrived: trade.arrivedAt.slice(0, 10) || reached("arrived"),
    discharged: trade.dischargedAt ? `${trade.dischargedAt.slice(0, 10)}${trade.outturnMt ? ` · ${trade.outturnMt.toLocaleString("en-GB")} MT outturn` : ""}` : "",
  };
}

export function summaryDocumentRows(book: TradeBook, trade: BookTrade) {
  return buyerSummaryDocuments(book, trade.id).map((doc) => ({
    name: doc.name,
    reference: currentVersion(book, doc, "aquifert")?.reference || currentVersion(book, doc, "original")?.reference || currentVersion(book, doc, "aquifert")?.fileName || currentVersion(book, doc, "original")?.fileName || doc.status,
  }));
}

async function generateSummaryIn(book: TradeBook, trade: BookTrade) {
  const docs = buyerSummaryDocuments(book, trade.id);
  const payment = book.payments.find((row) => row.tradeId === trade.id);
  const bytes = await tradeSummaryPdf(
    trade,
    docs.map((doc) => ({ doc, status: doc.status, reference: currentVersion(book, doc, "aquifert")?.reference || currentVersion(book, doc, "original")?.reference || currentVersion(book, doc, "aquifert")?.fileName || currentVersion(book, doc, "original")?.fileName || "" })),
    payment ? `${payment.currency} ${payment.amount.toLocaleString("en-GB")} received` : "",
    summaryKeyDates(book, trade),
  );
  let doc = liveDocuments(book, trade.id).find((item) => item.type === "trade_summary");
  if (!doc) {
    doc = {
      id: bookId("doc"),
      tradeId: trade.id,
      name: "Trade Summary",
      type: "trade_summary",
      counterparty: "buyer",
      source: "auto_generated",
      status: "converted",
      clientVisible: false,
      clientAudience: "buyer",
      converts: false,
      currentOriginalVersionId: "",
      currentAquifertVersionId: "",
      sortOrder: 99,
      createdBy: "System",
      createdAt: nowIso(),
      removedAt: "",
      requestedAt: "",
      linkSentTo: "",
      seenAt: "",
    };
    book.documents.push(doc);
  }
  const version = await addVersion(book, doc, { kind: "aquifert_converted", fileName: `${trade.ref}_Trade_Summary.pdf`, mime: "application/pdf", bytes, actor: "System", channel: "system" });
  book.summaries = book.summaries.filter((row) => row.tradeId !== trade.id);
  book.summaries.push({ id: bookId("sum"), tradeId: trade.id, versionId: version.id, audience: "buyer", generatedAt: nowIso(), publishedToPortal: false, emailedTo: "", emailedAt: "" });
  audit(book, trade.id, "System", "Generated", "Trade Summary generated automatically; buyer’s copy excludes supplier name, buy price and margin.", [doc.id], "system");
}

export async function generateTradeSummary(book: TradeBook, trade: BookTrade) {
  await generateSummaryIn(book, trade);
}

export async function regenerateSummary(ref: string) {
  return changeTradeBook(async (book) => {
    const trade = tradeOrThrow(book, ref);
    if (trade.stage !== "discharge_complete" && trade.stage !== "execution_complete") throw new Error("The trade summary is generated when discharge completes.");
    await generateSummaryIn(book, trade);
    return { book, result: true };
  });
}

export async function sendSummary(input: { ref: string; to: string; subject: string; body: string; publish: boolean; actor: string }) {
  const book = await readTradeBook();
  const trade = tradeOrThrow(book, input.ref);
  const summary = book.summaries.find((row) => row.tradeId === trade.id);
  const version = summary ? book.versions.find((row) => row.id === summary.versionId) : null;
  if (!version) throw new Error("Generate the trade summary first.");
  const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
  if (!bytes) throw new Error("The trade summary PDF is missing.");
  const settings = await getDeskSettings();
  const mailed = await sendEmail({ kind: "trade-book", to: input.to, subject: input.subject, text: input.body, html: letterHtml(input.body), attachments: [{ filename: version.fileName, content: bytes, contentType: "application/pdf" }] }, settings.delivery);
  return changeTradeBook((current) => {
    const live = tradeOrThrow(current, input.ref);
    const row = current.summaries.find((item) => item.tradeId === live.id);
    if (row) {
      row.publishedToPortal = input.publish;
      row.emailedTo = input.to;
      row.emailedAt = nowIso();
    }
    const doc = liveDocuments(current, live.id).find((item) => item.type === "trade_summary");
    if (doc) {
      doc.status = "sent";
      doc.clientVisible = input.publish;
    }
    audit(current, live.id, input.actor, "Sent", `Trade summary sent to ${input.to} with the PDF attached.`, doc ? [doc.id] : []);
    return { book: current, result: mailed.status };
  });
}

export async function markSeen(ref: string) {
  return changeTradeBook((book) => {
    const trade = tradeByRef(book, ref);
    if (!trade) return { book, result: false };
    const at = nowIso();
    for (const doc of liveDocuments(book, trade.id)) doc.seenAt = at;
    return { book, result: true };
  });
}

export function auditCsv(book: TradeBook, tradeId: string, action: string) {
  const rows = book.audit.filter((row) => row.tradeId === tradeId && (!action || action === "All" || row.action === action)).sort((a, b) => b.at.localeCompare(a.at));
  const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return ["When,Action,Document,Detail,By", ...rows.map((row) => [row.at, row.action, row.documentIds.map((id) => book.documents.find((doc) => doc.id === id)?.name || id).join("; "), row.detail, row.actorName].map(cell).join(","))].join("\n");
}

export function workspaceModel(book: TradeBook, trade: BookTrade) {
  const docs = liveDocuments(book, trade.id);
  return {
    trade,
    stage: tradeStageLabel(book, trade),
    documents: docs,
    versions: book.versions.filter((row) => row.tradeId === trade.id),
    audit: book.audit.filter((row) => row.tradeId === trade.id).sort((a, b) => b.at.localeCompare(a.at)),
    checks: signingChecks(book, trade),
    summary: book.summaries.find((row) => row.tradeId === trade.id) ?? null,
    links: book.links.filter((row) => row.tradeId === trade.id && !row.revokedAt),
  };
}

export { requestTemplate, sendTemplate, summaryTemplate };
