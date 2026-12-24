import "server-only";

import { dataClient } from "@/lib/data/db";
import { readLibraryFile } from "@/lib/data/files";
import { countRecords, getRecord, listRecords, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { resolveBuyerReply, resolveFirmFollowUp } from "@/lib/desk-hitl/classify-reply";
import { replyOnDocument } from "@/lib/desk-hitl/doc-thread";
import { fillBlankRequestLines, withSpecificationLine } from "@/lib/desk-hitl/gates";
import { applyBuyerTermAnswer, applyMargin, buyerIsOpeningAnotherTrade, buyerUnitPrice, classifyBuyerReply, contractAlreadySent, editedIndicationPrice, emptyExecution, firmOfferNextAsk, fromEmailAddress, hideBuyerPriceFromSupplier, indicationOffer, indicationWhatsApp, isIndicationAsk, isPlainRefusal, isTradeForkAsk, knownFirmTermsFromThread, lockedInboundDecision, looksLikeCounter, looksLikeNewSupply, mentionsLockedRequest, millFirmOfferWeChat, offerIsLocked, parseBuyerEmailReply, parseShortlistBody, parseTradeForkChoice, remapSelectedOffer, retireQueuedIndicationAsks, rfqKey, routeWhatsAppToDeal, seedFirmExecution, selectedOffer, shouldTakeLocked, tradeForkQuestion, type DeskPhase } from "@/lib/desk-hitl/logic";
import { deleteFoAttachmentFile, FO_MAX_FILES, storeFoAttachmentFile } from "@/lib/desk-hitl/fo-pack";
import { planQualityPreload } from "@/lib/desk-hitl/fo-preload";
import { ensureAquifertCertificate, readStudioBuyerCopy, restoreMissingUploads } from "@/lib/desk-hitl/supplier-intake-store";
import { applyFirmOfferEditor, applyPiEditor, applySalesContractEditor, proformaFromN8n, type PiEditorValues } from "@/lib/desk-hitl/pi";
import type { BuyerPlan, DeskDeal, DeskExecution, DeskFoAttachment, DeskFoPack, DeskFollowUp, DeskMessage, DeskOffer, DeskPi, DeskReplyFile, OfferChannel, SupplierDoc } from "@/lib/desk-hitl/types";
import { buyerDocumentFromDeal, firmOfferDraftFromDeal, firmOfferFromNegotiation, salesContractDraftFromDeal, salesContractFromPi, supplierDocumentFromDeal } from "@/lib/firm-order/from-deal";
import type { FirmOrderDraft } from "@/lib/firm-order/types";
import { formatSupplierReply } from "@/lib/desk-hitl/supplier-email";
import { storeReplyFiles } from "@/lib/trade/inbound-files";
import { displayRfqCode, rfqLookupKeys } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { tradeFlags } from "@/lib/trade-execution/flags";

const now = () => new Date().toISOString();
const idOf = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const dealIdFor = (requestId: string) => `deal-${requestId.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 80)}`;

function noteDocSend(deal: DeskDeal, docId: string, party: "buyer" | "supplier", to: string, subject: string, at = now()): DeskDeal {
  return {
    ...deal,
    docMail: [{ id: `mail-${at}-${docId}`, docId, at, kind: "send", party, to, subject }, ...(deal.docMail ?? [])],
  };
}

function message(partial: Omit<DeskMessage, "id" | "at"> & { at?: string }): DeskMessage {
  return { id: idOf("msg"), at: partial.at ?? now(), ...partial };
}

function emptyFoPack(existing?: DeskFoPack | null): DeskFoPack {
  return {
    attachments: existing?.attachments ?? [],
    supplierConfirmedAt: existing?.supplierConfirmedAt ?? null,
    supplierConfirmedBy: existing?.supplierConfirmedBy ?? null,
    seenQuality: existing?.seenQuality ?? {},
  };
}

/** Copy the selected supplier's COA and TDS onto the firm offer so they go out with the email. */
export async function preloadFirmOfferQuality(deal: DeskDeal): Promise<DeskDeal> {
  if (deal.status === "closed") return deal;
  const offer = selectedOffer(deal);
  if (!offer) return deal;
  const sources = (["coa", "tds"] as const).flatMap((kind) => {
    const answer = offer.qualityAnswers?.[kind];
    const doc = offer.documents?.[kind];
    const filename = answer?.filename || doc?.filename || "";
    const at = answer?.at || doc?.receivedAt || "";
    if (!filename || !at) return [];
    return [{ kind, filename, contentType: answer?.contentType || "application/pdf", at }];
  });
  const pack = emptyFoPack(deal.foPack);
  const plan = planQualityPreload(pack, offer.id, sources);
  for (const source of sources) {
    try {
      await ensureAquifertCertificate(deal, offer, source.kind);
    } catch (error) {
      console.error("[firm-offer] quality file", source.kind, error);
    }
  }
  if (!plan.actions.length && !plan.dropIds.length) return (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  let attachments = pack.attachments.filter((file) => !plan.dropIds.includes(file.id));
  for (const id of plan.dropIds) {
    try {
      await deleteFoAttachmentFile(id);
    } catch (error) {
      console.error("[firm-offer] could not drop an old quality file", error);
    }
  }
  const seen = { ...(pack.seenQuality ?? {}) };
  for (const action of plan.actions) {
    if (action.mode === "add") continue;
    try {
      const copy = await readStudioBuyerCopy(deal, action.source.kind);
      if (!copy) continue;
      const filename = `aquifert-${action.source.kind === "coa" ? "COA" : "TDS"}.pdf`;
      await storeFoAttachmentFile(action.id, filename, copy, "application/pdf");
      const file = {
        id: action.id,
        kind: action.source.kind,
        filename,
        contentType: "application/pdf" as const,
        uploadedAt: action.source.at,
      };
      attachments = attachments.map((item) => (item.id === action.id ? file : item));
      seen[action.source.kind] = action.source.at;
    } catch (error) {
      console.error("[firm-offer] quality file", action.source.kind, error);
    }
  }
  const sameFiles = attachments.length === pack.attachments.length && attachments.every((file, index) => file.id === pack.attachments[index]?.id && file.uploadedAt === pack.attachments[index]?.uploadedAt);
  const sameSeen = JSON.stringify(seen) === JSON.stringify(pack.seenQuality ?? {});
  if (sameFiles && sameSeen) return (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const next: DeskDeal = {
    ...latest,
    foPack: { ...emptyFoPack(latest.foPack), attachments, seenQuality: seen },
  };
  return (await save(next)) ?? latest;
}

/** Unsent buyer documents follow the price just chosen. A sent document stays as it was sent. */
function withSelectedBuyerPrice(doc: DeskPi | null | undefined, buyerPrice: number): DeskPi | null | undefined {
  if (!doc || doc.status === "sent" || doc.order.unit_price_usd === buyerPrice) return doc;
  return { ...doc, updatedAt: now(), order: { ...doc.order, unit_price_usd: buyerPrice } };
}

function parkFirmOffer(deal: DeskDeal): DeskDeal {
  if (deal.firmOffer?.status === "sent") return { ...deal, foPack: emptyFoPack(deal.foPack) };
  const generated = buyerDocumentFromDeal(deal, "firm_offer");
  if (!generated) return { ...deal, foPack: emptyFoPack(deal.foPack) };
  const prior = deal.firmOffer;
  const email = generated.buyer.email || prior?.order.buyer.email;
  return {
    ...deal,
    foPack: emptyFoPack(deal.foPack),
    firmOffer: {
      status: "review",
      updatedAt: now(),
      sentAt: prior?.sentAt ?? null,
      sentTo: prior?.sentTo ?? null,
      order: applyExecutionToOrder(deal, {
        ...generated,
        buyer: { ...generated.buyer, email: email ?? generated.buyer.email },
      }),
    },
  };
}

async function save(deal: DeskDeal) {
  const next = { ...deal, updatedAt: now() };
  await putRecords(DESK_DEALS, [next]);
  return (await getRecord(DESK_DEALS, deal.id)) ?? next;
}

/** n8n WF9. Override with DESK_INDICATION_WEBHOOK_URL. */
const DEFAULT_INDICATION_WEBHOOK = "https://northsnow.app.n8n.cloud/webhook/response_from_matt";
/** WhatsApp after Matt emails the firm offer. Override with DESK_FIRM_OFFER_WEBHOOK_URL. */
const DEFAULT_FIRM_OFFER_WEBHOOK = "https://northsnow.app.n8n.cloud/webhook/notify_buyer_on_firm_offer";
/** Chosen mill WeChat after Matt emails the FO. Override with DESK_FIRM_OFFER_MILL_WEBHOOK_URL. */
const DEFAULT_FIRM_OFFER_MILL_WEBHOOK = "https://northsnow.app.n8n.cloud/webhook/notify_mill_on_firm_offer";
/** Matt's replies, the opening line, the handoff, and the close. Workflow 13. */
const DEFAULT_DESK_REPLY_WEBHOOK = "https://northsnow.app.n8n.cloud/webhook/desk_to_buyer";

function indicationWebhookUrls(callbackUrl?: string | null) {
  const urls = new Set<string>();
  for (const raw of [callbackUrl, process.env.DESK_INDICATION_WEBHOOK_URL, DEFAULT_INDICATION_WEBHOOK]) {
    const url = raw?.trim().replace(/\/$/, "");
    if (url?.startsWith("https://") || url?.startsWith("http://localhost")) urls.add(url);
  }
  return [...urls];
}

async function notify(url: string | null | undefined, payload: Record<string, unknown>) {
  if (!url?.startsWith("https://") && !url?.startsWith("http://localhost")) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    return res.ok;
  } catch {
    // n8n Wait / WF9 is best-effort; the desk still has the deal.
    return false;
  }
}

async function notifyIndication(callbackUrl: string | null | undefined, payload: Record<string, unknown>) {
  await Promise.all(indicationWebhookUrls(callbackUrl).map((url) => notify(url, payload)));
}

function deskReplyWebhookUrl() {
  const url = (process.env.DESK_BUYER_WHATSAPP_WEBHOOK_URL || DEFAULT_DESK_REPLY_WEBHOOK).trim().replace(/\/$/, "");
  return url.startsWith("https://") || url.startsWith("http://localhost") ? url : "";
}

function firmOfferWebhookUrl() {
  const url = (process.env.DESK_FIRM_OFFER_WEBHOOK_URL || DEFAULT_FIRM_OFFER_WEBHOOK).trim().replace(/\/$/, "");
  return url.startsWith("https://") || url.startsWith("http://localhost") ? url : "";
}

function firmOfferMillWebhookUrl() {
  const url = (process.env.DESK_FIRM_OFFER_MILL_WEBHOOK_URL || DEFAULT_FIRM_OFFER_MILL_WEBHOOK).trim().replace(/\/$/, "");
  return url.startsWith("https://") || url.startsWith("http://localhost") ? url : "";
}

function firmOfferWhatsApp(deal: DeskDeal, email: string) {
  const qty = deal.quantityMt ? `${deal.quantityMt} MT ` : "";
  const product = deal.product || "your order";
  const specification = shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm";
  return `Aquifert desk — ${product}\nSpecification: ${specification}\nYour firm offer for ${qty}${product} is in your email (${email}). Please confirm within the validity period in that email.`;
}

export async function listDeskDeals() {
  return fillDealSpecifications(await listRecords(DESK_DEALS));
}

/** List pages show the stored specification, filled from the RFQ when the deal field is blank. */
async function fillDealSpecifications(deals: DeskDeal[]) {
  const shown = (deal: DeskDeal, specification = deal.specification) => {
    const line = shownSpecification(deal.product, specification || deal.execution?.specification || "");
    return line && line !== deal.specification ? { ...deal, specification: line } : deal;
  };
  const blank = deals.filter((deal) => deal.product && !shownSpecification(deal.product, deal.specification));
  if (!blank.length) return deals.map((deal) => shown(deal));
  const db = dataClient();
  if (!db) return deals.map((deal) => shown(deal));
  const codes = [...new Set(blank.flatMap((deal) => rfqLookupKeys(deal.requestId)))];
  const { data } = codes.length ? await db.from("trade_rfqs").select("code, product_label, specification").in("code", codes) : { data: [] };
  const byCode = new Map<string, { specification?: unknown }>();
  for (const row of data ?? []) {
    for (const key of rfqLookupKeys(String(row.code || ""))) byCode.set(textKey(key), row);
  }
  return deals.map((deal) => {
    const row = rfqLookupKeys(deal.requestId).map((key) => byCode.get(textKey(key))).find(Boolean);
    const specification = deal.specification || String(row?.specification || "");
    return shown(deal, specification);
  });
}

function textKey(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function dealHasFile(deal: DeskDeal, fileId: string) {
  if (deal.foPack?.attachments.some((file) => file.id === fileId)) return true;
  if (fileId === `cert-copy-${deal.id}-COA` || fileId === `cert-copy-${deal.id}-TDS`) return true;
  return deal.offers.some((offer) => {
    const docs = offer.documents;
    return [docs?.coa, docs?.tds, docs?.firmOffer, ...(docs?.photos ?? [])].some((doc) => doc?.fileId === fileId);
  });
}

/** Changes the name shown in the repository. The stored file stays where it is. */
export async function renameRepositoryFile(fileId: string, displayName: string) {
  const deals = await listDeskDeals();
  for (const deal of deals) {
    if (!dealHasFile(deal, fileId) && !deal.documentNames?.[fileId]) continue;
    await save({ ...deal, documentNames: { ...(deal.documentNames ?? {}), [fileId]: displayName } });
  }
}

/** Badge counts for the admin nav. Uses the status column instead of every deal's JSON. */
export async function deskNavCounts(): Promise<{ total: number; waiting: number; negotiating: number }> {
  const fromRows = (deals: DeskDeal[]) => ({
    total: deals.length,
    waiting: deals.filter((deal) => deal.status === "waiting_desk").length,
    negotiating: deals.filter((deal) => deal.mattThread && deal.status === "negotiating").length,
  });
  const db = dataClient();
  if (!db) return fromRows(await listDeskDeals());
  const [total, waiting, negotiating] = await Promise.all([
    countRecords(DESK_DEALS),
    db.from(DESK_DEALS.table).select("id", { count: "exact", head: true }).eq("status", "waiting_desk"),
    db.from(DESK_DEALS.table).select("id", { count: "exact", head: true }).eq("status", "negotiating").filter("data->>mattThread", "eq", "true"),
  ]);
  if (waiting.error || negotiating.error) return fromRows(await listDeskDeals());
  return { total, waiting: waiting.count ?? 0, negotiating: negotiating.count ?? 0 };
}

export async function getDeskDeal(id: string) {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return null;
  let withRequest = await restoreMissingUploads(deal).catch((error) => {
    console.error("[desk] a stored supplier file could not be put back", error);
    return deal;
  });
  withRequest = await copyRequestTerms(withRequest);
  try {
    if (withRequest.execution?.confirmedAt && withRequest.buyerPrice != null && withRequest.firmOffer?.status !== "sent" && !withRequest.firmOffer) {
      const latest = (await getRecord(DESK_DEALS, id)) ?? withRequest;
      withRequest = (await save(parkFirmOffer(latest))) ?? latest;
    } else if (withRequest.buyerEmail && withRequest.firmOffer?.order && !withRequest.firmOffer.order.buyer.email) {
      const latest = (await getRecord(DESK_DEALS, id)) ?? withRequest;
      withRequest = (await save(applyBuyerEmail(latest, latest.buyerEmail || withRequest.buyerEmail))) ?? latest;
    }
    withRequest = await preloadFirmOfferQuality(withRequest);
    const { attachSupplierWechatReplies } = await import("@/lib/desk-hitl/supplier-thread");
    withRequest = await attachSupplierWechatReplies(withRequest);
  } catch (error) {
    console.error("[desk] the stored offer could not be refreshed", error);
  }
  return withRequest;
}

async function copyRequestTerms(deal: DeskDeal) {
  const terms = await termsFromRfq(deal.requestId);
  const incoterm = (terms.incoterm || "").trim();
  const confirmed = Boolean(deal.execution?.confirmedAt && (deal.execution.incoterm || "").trim());
  const buyerIncoterm = confirmed ? deal.execution!.incoterm.trim() : incoterm || deal.incoterm;
  const packing = deal.packing || terms.packing || deal.execution?.packing || "";
  const shipmentWindow = deal.shipmentWindow || terms.shipmentWindow || deal.execution?.shipmentWindow || "";
  const specification = shownSpecification(
    deal.product,
    deal.specification || terms.specification || deal.execution?.specification || "",
  );
  const executionSpecification = deal.execution
    ? shownSpecification(deal.product, deal.execution.specification || specification)
    : "";
  const incotermChanged = Boolean(buyerIncoterm) && buyerIncoterm !== deal.incoterm;
  const executionChanged = Boolean(deal.execution) && executionSpecification !== (deal.execution?.specification || "");
  if (
    !incotermChanged &&
    !executionChanged &&
    packing === deal.packing &&
    shipmentWindow === deal.shipmentWindow &&
    specification === deal.specification
  ) {
    return deal;
  }
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const latestConfirmed = Boolean(latest.execution?.confirmedAt && (latest.execution.incoterm || "").trim());
  const latestIncoterm = latestConfirmed ? latest.execution!.incoterm.trim() : incoterm || latest.incoterm;
  const latestPacking = latest.packing || packing;
  const latestWindow = latest.shipmentWindow || shipmentWindow;
  const latestSpecification = shownSpecification(
    latest.product,
    latest.specification || specification || terms.specification || "",
  );
  const draft = latest.indicationDraft?.text ? fillBlankRequestLines(latest.indicationDraft.text, latestPacking, latestWindow) : "";
  const next: DeskDeal = {
    ...latest,
    incoterm: latestIncoterm || latest.incoterm,
    packing: latestPacking,
    shipmentWindow: latestWindow,
    specification: latestSpecification,
    execution: latest.execution
      ? {
          ...latest.execution,
          incoterm: latestConfirmed ? latest.execution.incoterm : latestIncoterm || latest.execution.incoterm,
          packing: latest.execution.packing || latestPacking,
          shipmentWindow: latest.execution.shipmentWindow || latestWindow,
          specification: shownSpecification(latest.product, latest.execution.specification || latestSpecification),
        }
      : latest.execution,
    indicationDraft: latest.indicationDraft && draft && draft !== latest.indicationDraft.text ? { ...latest.indicationDraft, text: draft } : latest.indicationDraft,
  };
  return (await save(next)) ?? next;
}

function mergeOffers(incoming: DeskOffer[], previous: DeskOffer[] | undefined): DeskOffer[] {
  return incoming.map((offer) => {
    const prev = previous?.find((item) => item.id === offer.id) ?? previous?.find((item) => item.supplierName === offer.supplierName && item.unitPrice === offer.unitPrice);
    if (!prev) return offer;
    return {
      ...offer,
      shortlisted: prev.shortlisted ?? offer.shortlisted,
      channel: prev.channel ?? offer.channel,
      product: prev.product || offer.product,
      supplierEmail: prev.supplierEmail || offer.supplierEmail,
      messages: prev.messages ?? [],
      documents: prev.documents ?? offer.documents,
    };
  });
}

/** Adds or updates supplier quotes on a deal that is already on the desk. Status, the chosen supplier, and the firm offer stay as they are. */
export async function addQuotesToDeskDeal(id: string, incoming: DeskOffer[]): Promise<DeskDeal | null> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal || !incoming.length) return deal;
  const matched = new Set<string>();
  const offers = deal.offers.map((prev) => {
    const next = incoming.find((item) => item.id === prev.id || item.supplierName === prev.supplierName);
    if (!next) return prev;
    matched.add(next.id);
    return {
      ...prev,
      ...next,
      shortlisted: prev.shortlisted ?? next.shortlisted,
      channel: prev.channel ?? next.channel,
      product: prev.product || next.product,
      supplierEmail: prev.supplierEmail || next.supplierEmail,
      messages: prev.messages ?? [],
      documents: prev.documents ?? next.documents,
      notes: prev.notes || next.notes,
    };
  });
  for (const item of incoming) {
    if (matched.has(item.id) || offers.some((offer) => offer.id === item.id || offer.supplierName === item.supplierName)) continue;
    offers.push(item);
  }
  const same = offers.length === deal.offers.length && offers.every((offer, index) => {
    const prev = deal.offers[index];
    return prev && prev.id === offer.id && prev.unitPrice === offer.unitPrice && prev.loadPort === offer.loadPort && prev.quantityMt === offer.quantityMt && prev.incoterm === offer.incoterm;
  });
  if (same) return deal;
  return save({ ...deal, offers });
}

export async function upsertShortlist(body: unknown): Promise<DeskDeal | { error: string }> {
  const parsed = parseShortlistBody(body);
  if (!parsed) return { error: "Need requestId, product and at least one offer with a unit price." };

  const id = dealIdFor(parsed.requestId);
  const existing = await getRecord(DESK_DEALS, id);
  const at = existing?.at ?? now();
  const offers = mergeOffers(parsed.offers, existing?.offers);
  const deal: DeskDeal = {
    ...(existing ?? {}),
    id,
    at,
    updatedAt: now(),
    status: existing?.status ?? "waiting_desk",
    requestId: parsed.requestId,
    product: parsed.product,
    quantityMt: parsed.quantityMt,
    destination: parsed.destination,
    incoterm: parsed.incoterm,
    buyerName: parsed.buyerName,
    buyerPhone: parsed.buyerPhone,
    buyerCompany: parsed.buyerCompany,
    buyerEmail: parsed.buyerEmail || existing?.buyerEmail || "",
    buyerPlan: existing?.buyerPlan ?? "aq_one",
    packing: existing?.packing || parsed.packing,
    shipmentWindow: existing?.shipmentWindow || parsed.shipmentWindow,
    specification: existing?.specification || parsed.specification,
    offers,
    indicationDraft: existing?.indicationDraft ?? null,
    firmEmail: existing?.firmEmail ?? null,
    sends: existing?.sends ?? [],
    selectedOfferId: remapSelectedOffer(existing?.selectedOfferId ?? null, existing?.offers, offers),
    marginPct: existing?.marginPct ?? null,
    buyerPrice: existing?.buyerPrice ?? null,
    currency: parsed.currency,
    mattThread: existing?.mattThread ?? true,
    messages: existing?.messages?.length
      ? existing.messages
      : [
          message({
            from: "system",
            channel: "app",
            text: `Shortlist of ${parsed.offers.length} offer(s). The RFQ is in, so this WhatsApp thread is yours until you hand it to the firm offer agent.`,
          }),
        ],
    callbackUrl: parsed.callbackUrl ?? existing?.callbackUrl ?? null,
    firmInterestAt: existing?.firmInterestAt ?? null,
    execution:
      existing?.execution ??
      emptyExecution({
        packing: parsed.packing,
        destinationPort: parsed.destination,
        incoterm: parsed.incoterm,
        shipmentWindow: parsed.shipmentWindow,
      }),
    firmOffer: existing?.firmOffer ?? null,
    foPack: existing?.foPack ?? null,
    pi: existing?.pi ?? null,
    salesContract: existing?.salesContract ?? null,
    supplierPackSentAt: existing?.supplierPackSentAt ?? null,
  };
  if (existing?.status !== "firm_interest") {
    await putRecords(DESK_DEALS, [deal]);
    if (deal.offers.length > (existing?.offers.length ?? 0)) {
      await import("@/lib/trade/admin-alerts")
        .then(({ notifyDeskShortlist }) =>
          notifyDeskShortlist({
            requestId: deal.requestId,
            dealId: deal.id,
            product: deal.product,
            buyer: deal.buyerName || deal.buyerCompany || deal.buyerPhone,
            quantityMt: deal.quantityMt != null ? `${deal.quantityMt} MT` : "",
            destination: deal.destination,
            reason: deal.offers.length >= 3 ? "three_quotes" : "first_quote",
            offers: deal.offers.map((offer) => ({
              supplierId: offer.id,
              supplierName: offer.supplierName,
              unitPrice: offer.unitPrice,
              currency: offer.currency,
              incoterm: offer.incoterm,
              quantityMt: offer.quantityMt,
              loadPort: offer.loadPort,
              destination: offer.destination,
              receivedAt: offer.receivedAt,
              wechatOpenid: offer.wechatOpenId || "",
            })),
          }),
        )
        .catch((error) => console.error("[desk] shortlist email", error));
    }
    return deal;
  }
  await putRecords(DESK_DEALS, [deal]);
  return deal;
}

export async function confirmIndication(input: {
  id: string;
  offerId: string;
  marginPct: number | null;
  marginPerMt?: number | null;
  actor: string;
  /** Exact text the admin reviewed. When omitted, the built-in indication is used. */
  text?: string;
}): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  if (deal.status === "firm_interest") return { error: "This deal is already firm interest." };
  const offer = indicationOffer(deal, input.offerId);
  if (!offer) return { error: "Choose a supplier quote." };
  if (offer.shortlisted === false) return { error: "Add this supplier to the shortlist before sending an indication." };
  if (deal.buyerPlan === "aq_zero") return { error: "AQ Zero skips the indication. Continue to the firm offer instead." };
  const priced = applyMargin(offer.unitPrice, input.marginPct, input.marginPerMt ?? null);
  const edited = editedIndicationPrice(input.text ?? "");
  if ("error" in priced && edited == null) return { error: priced.error };

  const buyerPrice = edited ?? ("error" in priced ? offer.unitPrice : priced.buyerPrice);
  const marginPct = "error" in priced ? deal.marginPct : priced.marginPct;
  const marginPerMt = "error" in priced ? deal.marginPerMt ?? null : priced.marginPerMt;
  const terms = deal.packing && deal.shipmentWindow && deal.specification ? {} : await termsFromRfq(deal.requestId);
  const packing = deal.packing || terms.packing || deal.execution?.packing || "";
  const shipmentWindow = deal.shipmentWindow || terms.shipmentWindow || deal.execution?.shipmentWindow || "";
  const specification = shownSpecification(deal.product, deal.specification || terms.specification || deal.execution?.specification || "");
  const next: DeskDeal = {
    ...deal,
    status: "indication_sent",
    selectedOfferId: offer.id,
    marginPct,
    marginPerMt,
    buyerPrice,
    currency: offer.currency || deal.currency,
    firmOffer: withSelectedBuyerPrice(deal.firmOffer, buyerPrice),
    pi: withSelectedBuyerPrice(deal.pi, buyerPrice),
    salesContract: withSelectedBuyerPrice(deal.salesContract, buyerPrice),
    packing,
    shipmentWindow,
    specification,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${input.actor || "Desk"} chose ${offer.supplierName} at ${offer.currency} ${offer.unitPrice}/MT ${marginPerMt != null ? `+ ${offer.currency} ${marginPerMt}/MT` : marginPct != null ? `+ ${marginPct}%` : ""} → buyer ${offer.currency} ${buyerPrice}/MT.`,
      }),
    ],
  };
  const body = withSpecificationLine(
    fillBlankRequestLines(input.text?.trim() || indicationWhatsApp({ ...next, packing, shipmentWindow }), packing, shipmentWindow),
    specification,
  );
  next.indicationDraft = { text: body, savedAt: now(), savedBy: input.actor || "Desk" };
  next.sends = [
    ...(deal.sends ?? []),
    { id: idOf("send"), at: now(), actor: input.actor || "Desk", channel: "whatsapp", to: deal.buyerPhone || "buyer", subject: "", body },
  ];
  next.messages.push(message({ from: "desk", channel: "whatsapp", text: body, outboundStatus: "queued" }));
  const saved = (await save(next))!;
  await syncRfqStatus(saved.requestId, "indication_sent", {
    selected_supplier: offer.supplierName,
    supplier_unit_price: offer.unitPrice,
    buyer_unit_price: buyerPrice,
    margin_pct: marginPct,
    margin_per_mt: marginPerMt,
  });
  await notifyIndication(saved.callbackUrl, {
    event: "indication_ready",
    dealId: saved.id,
    requestId: saved.requestId,
    buyerPhone: saved.buyerPhone,
    whatsappBody: body,
    buyerPrice: saved.buyerPrice,
    marginPct: saved.marginPct,
    marginPerMt: saved.marginPerMt ?? null,
    currency: saved.currency,
    product: saved.product,
    supplierName: offer.supplierName,
    supplierUnitPrice: offer.unitPrice,
    supplierOpenId: offer.wechatOpenId ?? "",
    offerId: offer.id,
    incoterm: offer.incoterm || saved.incoterm,
    adminUrl: `${(process.env.NEXT_PUBLIC_SITE_URL || "https://aquifert.com").replace(/\/$/, "")}/admin/desk/${saved.id}`,
  });
  await import("@/lib/trade/admin-alerts")
    .then(({ notifyIndicationSent }) =>
      notifyIndicationSent({
        requestId: saved.requestId,
        product: saved.product,
        buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
        price:
          saved.buyerPrice != null
            ? `${saved.currency} ${saved.buyerPrice.toLocaleString("en-GB")} / MT`
            : "",
        dealId: saved.id,
      }),
    )
    .catch(() => undefined);
  const emailed = await import("@/lib/email-enquiries/indication-mail")
    .then(({ emailIndicationIfEnquiry }) =>
      emailIndicationIfEnquiry({
        requestId: saved.requestId,
        buyerEmail: saved.buyerEmail,
        buyerName: saved.buyerName,
        body,
      }),
    )
    .catch(() => ({ sent: false, skipped: true, error: "The indication email was not sent." }));
  if (!emailed.skipped) {
    const noted = (await save({
      ...saved,
      sends: [
        ...(saved.sends ?? []),
        { id: idOf("send"), at: now(), actor: input.actor || "Desk", channel: "email", to: saved.buyerEmail || "buyer", subject: `Your indication ${displayRfqCode(saved.requestId)}`, body },
      ],
      messages: [
        ...saved.messages,
        message({
          from: "desk",
          channel: "email",
          text: emailed.sent ? "Indication emailed to the buyer." : "The indication email was not sent.",
        }),
      ],
    })) ?? saved;
    return noted;
  }
  return saved;
}

function phoneMatches(deal: DeskDeal, digits: string) {
  const theirs = deal.buyerPhone.replace(/\D/g, "");
  return Boolean(theirs && digits && (theirs.endsWith(digits) || digits.endsWith(theirs)));
}

function activityStamp(deal: DeskDeal) {
  const fromMessages = deal.messages.reduce((max, row) => Math.max(max, Date.parse(row.at) || 0), 0);
  return Math.max(fromMessages, Date.parse(deal.updatedAt) || 0);
}

/** The trade this WhatsApp is actually in. Another open trade is left alone. */
function conversationDeal(deals: DeskDeal[], lastOutbound: string) {
  const outbound = lastOutbound.trim().toLowerCase();
  if (outbound) {
    const matched = deals.filter((deal) => {
      const line = [...deal.messages].reverse().find((row) => row.from === "desk" && row.text.trim());
      return Boolean(line && line.text.trim().toLowerCase() === outbound);
    });
    if (matched.length) return matched.sort((a, b) => activityStamp(b) - activityStamp(a))[0];
  }
  const open = deals.filter((deal) => deal.status !== "closed");
  if (!open.length) return null;
  return [...open].sort((a, b) => activityStamp(b) - activityStamp(a))[0];
}

function namedTradeKey(text: string) {
  const match = text.match(/\brfq\s*#?\s*(\d+)\b/i);
  return match ? match[1] : "";
}

function otherOpenLabels(deals: DeskDeal[], live: DeskDeal) {
  return deals
    .filter((deal) => deal.id !== live.id && deal.status !== "closed" && !contractAlreadySent(deal))
    .sort((a, b) => activityStamp(b) - activityStamp(a))
    .map((deal) => {
      const specification = shownSpecification(deal.product, deal.specification);
      const named = [deal.product, specification && specification !== deal.product ? specification : ""].filter(Boolean).join(", ");
      return named ? `${displayRfqCode(deal.requestId)} (${named})` : displayRfqCode(deal.requestId);
    });
}

async function sendOnDeal(deal: DeskDeal, body: string, phone: string) {
  const outbound = message({ from: "desk", channel: "whatsapp", text: body, outboundStatus: "queued" });
  const saved = (await save({ ...deal, messages: [...deal.messages, outbound] }))!;
  const delivered = await deliverDeskLines(saved, [outbound.id], undefined, phone || saved.buyerPhone);
  return { saved: delivered, reply: body };
}

/**
 * Before the sales contract, a new enquiry asks whether to archive this trade,
 * stay on it, or keep it and start a separate one. The reply never lands on a different trade.
 */
async function settleTradeFork(input: {
  related: DeskDeal[];
  live: DeskDeal | null;
  text: string;
  lastOutbound: string;
  phone: string;
}): Promise<{ event: "choose_trade" | "chat"; phase?: DeskPhase; dealId?: string; requestId?: string; reply?: string; freshTrade?: boolean } | DeskDeal | null> {
  const live = input.live;
  if (!live || live.status === "closed" || contractAlreadySent(live)) {
    if (live && contractAlreadySent(live) && buyerIsOpeningAnotherTrade(input.text, live.product)) {
      return { event: "chat", phase: "rfq", freshTrade: true };
    }
    return null;
  }
  const buyerLine = message({ from: "buyer", channel: "whatsapp", text: input.text });
  if (isTradeForkAsk(input.lastOutbound)) {
    const choice = parseTradeForkChoice(input.text);
    const named = namedTradeKey(input.text);
    const namedDeal =
      named && choice === "cancel"
        ? input.related.find(
            (deal) => rfqKey(deal.requestId) === named && deal.status !== "closed" && !contractAlreadySent(deal),
          )
        : null;
    const target = namedDeal ?? live;
    if (choice === "cancel") {
      const closed = (await save({
        ...target,
        status: "closed",
        archivedAt: now(),
        mattThread: false,
        asideAt: null,
        messages: [
          ...target.messages,
          buyerLine,
          message({
            from: "system",
            channel: "app",
            text: `Buyer archived ${displayRfqCode(target.requestId)} before the sales contract. It is off the active list.`,
          }),
        ],
      }))!;
      await syncRfqStatus(closed.requestId, "closed");
      const reply = `${displayRfqCode(closed.requestId)} is archived and off the active list. What fertiliser should the new trade cover?`;
      const sent = await sendOnDeal(closed, reply, input.phone);
      return { event: "choose_trade", reply, dealId: sent.saved.id, requestId: sent.saved.requestId, freshTrade: true };
    }
    if (choice === "continue") {
      const reply = `We'll continue with ${displayRfqCode(live.requestId)}. This chat stays on that trade only.`;
      const sent = await sendOnDeal({ ...live, asideAt: null, messages: [...live.messages, buyerLine] }, reply, input.phone);
      return { event: "choose_trade", reply, dealId: sent.saved.id, requestId: sent.saved.requestId };
    }
    if (choice === "fresh") {
      const reply = `${displayRfqCode(live.requestId)} stays active, on its own conversation. What fertiliser should the separate trade cover?`;
      const sent = await sendOnDeal(
        {
          ...live,
          asideAt: now(),
          messages: [
            ...live.messages,
            buyerLine,
            message({
              from: "system",
              channel: "app",
              text: `Buyer kept ${displayRfqCode(live.requestId)} active and started a separate trade.`,
            }),
          ],
        },
        reply,
        input.phone,
      );
      return { event: "choose_trade", reply, dealId: sent.saved.id, requestId: sent.saved.requestId, freshTrade: true };
    }
    const again = tradeForkQuestion({
      requestId: live.requestId,
      product: live.product,
      others: otherOpenLabels(input.related, live),
    });
    const sent = await sendOnDeal({ ...live, messages: [...live.messages, buyerLine] }, again, input.phone);
    return { event: "choose_trade", reply: again, dealId: sent.saved.id, requestId: sent.saved.requestId };
  }
  if (live.asideAt) {
    const namesThis = namedTradeKey(input.text) === rfqKey(live.requestId) || input.text.toLowerCase().includes(live.requestId.trim().toLowerCase());
    if (!namesThis) return { event: "chat", phase: "rfq", freshTrade: true, requestId: "" };
    const saved = (await save({
      ...live,
      asideAt: null,
      messages: [...live.messages, buyerLine],
    }))!;
    return saved;
  }
  if (!buyerIsOpeningAnotherTrade(input.text, live.product)) return null;
  const question = tradeForkQuestion({
    requestId: live.requestId,
    product: live.product,
    others: otherOpenLabels(input.related, live),
  });
  const sent = await sendOnDeal({ ...live, messages: [...live.messages, buyerLine] }, question, input.phone);
  return { event: "choose_trade", reply: question, dealId: sent.saved.id, requestId: sent.saved.requestId };
}

/** The last WhatsApp Aquifert sent this number. The buyer is answering that line, not an older trade. */
async function lastWhatsAppOutbound(phone: string) {
  const address = phone.trim();
  if (!address) return "";
  try {
    const { listTradeThread } = await import("@/lib/trade/store");
    const rows = await listTradeThread({ channel: "whatsapp", address });
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      if (rows[i].direction === "out" && rows[i].body.trim()) return rows[i].body.trim();
    }
  } catch {
    return "";
  }
  return "";
}

export async function buyerHasLiveDeskThread(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return false;
  const { isLiveDeskStatus } = await import("@/lib/trade/admin-alert-logic");
  const deals = await listRecords(DESK_DEALS);
  return deals.some((row) => isLiveDeskStatus(row.status) && phoneMatches(row, digits));
}

function applyBuyerEmail(deal: DeskDeal, email: string): DeskDeal {
  const nextEmail = email.includes("@") ? email : deal.buyerEmail || "";
  const order = deal.firmOffer?.order;
  const stampFo =
    deal.firmOffer && order && nextEmail && !order.buyer.email
      ? {
          ...deal.firmOffer,
          order: { ...order, buyer: { ...order.buyer, email: nextEmail } },
        }
      : deal.firmOffer;
  return { ...deal, buyerEmail: nextEmail, firmOffer: stampFo };
}

export async function recordBuyerInbound(input: {
  phone?: string;
  requestId?: string;
  text: string;
  email?: string;
  /** n8n sends the WhatsApp reply itself. The in-app desk still delivers. */
  deliver?: boolean;
  /** A new enquiry is being collected, so this line is not part of the desk's current trade. */
  collectingNew?: boolean;
}): Promise<DeskDeal | { error: string } | { event: "chat" | "negotiating" | "firm_interest" | "choose_trade" | "desk"; phase?: DeskPhase; dealId?: string; requestId?: string; reply?: string; freshTrade?: boolean }> {
  const text = input.text.trim().slice(0, 4000);
  if (!text) return { error: "Empty message." };
  const deliver = input.deliver !== false;
  const inboundEmail = String(input.email || "").trim();

  const deals = await listRecords(DESK_DEALS);
  const phone = (input.phone || "").replace(/\s+/g, "");
  const digits = phone.replace(/\D/g, "");
  const negotiable = (row: DeskDeal) =>
    row.status !== "closed" &&
    !offerIsLocked(row) &&
    (row.status === "indication_sent" || row.status === "negotiating");
  const mail = inboundEmail.toLowerCase();
  let deal =
    (input.requestId
      ? deals.find(
          (row) =>
            negotiable(row) &&
            (row.requestId === input.requestId || (rfqKey(input.requestId) !== "" && rfqKey(row.requestId) === rfqKey(input.requestId))),
        )
      : null) ??
    deals
      .filter((row) => negotiable(row) && phoneMatches(row, digits))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ??
    deals
      .filter((row) => negotiable(row) && mail && row.buyerEmail?.trim().toLowerCase() === mail)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ??
    null;
  const collecting =
    deals.find(
      (row) =>
        row.status !== "closed" &&
        row.status === "firm_interest" &&
        !row.execution?.confirmedAt &&
        phoneMatches(row, digits),
    ) ?? null;
  const awaitingFo =
    deals.find(
      (row) =>
        row.status !== "closed" &&
        row.status === "firm_interest" &&
        row.firmOffer?.status === "sent" &&
        row.pi?.status !== "sent" &&
        phoneMatches(row, digits),
    ) ?? null;
  const kind = await resolveBuyerReply(text, Boolean(deal || awaitingFo));
  if (inboundEmail.includes("@")) {
    const open = deals.filter((row) => row.status !== "closed" && phoneMatches(row, digits));
    for (const row of open) {
      if (row.buyerEmail === inboundEmail && row.firmOffer?.order.buyer.email) continue;
      await save(applyBuyerEmail(row, inboundEmail));
    }
  }
  const locked =
    deals
      .filter((row) => row.status !== "closed" && offerIsLocked(row) && phoneMatches(row, digits))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ?? null;
  if (locked) {
    const acceptingFirmOffer =
      !locked.newEnquiry &&
      locked.status === "firm_interest" &&
      locked.firmOffer?.status === "sent" &&
      locked.pi?.status !== "sent" &&
      !looksLikeNewSupply(text, locked.product) &&
      !mentionsLockedRequest(text, locked.requestId) &&
      classifyBuyerReply(text) === "agree";
    const collectingTerms = Boolean(collecting && !offerIsLocked(collecting));
    const takeLocked = shouldTakeLocked({
      hasOpenIndication: Boolean(deal),
      collectingTerms,
      acceptingFirmOffer,
      namesDocument: mentionsLockedRequest(text, locked.requestId),
    });
    if (takeLocked) {
      const row = inboundEmail.includes("@") ? applyBuyerEmail(locked, inboundEmail) : locked;
      const decision = lockedInboundDecision({
        text,
        product: row.product,
        requestId: row.requestId,
        draft: row.newEnquiry ? row.newEnquiry.product : null,
        piSent: row.pi?.status === "sent",
      });
      if (decision.take === "follow_up") {
        const saved = (await save({
          ...row,
          newEnquiry: null,
          messages: [...row.messages, message({ from: "buyer", channel: "whatsapp", text })],
        }))!;
        return { event: "chat", phase: decision.phase, dealId: saved.id, requestId: saved.requestId };
      }
      const saved = (await save({
        ...row,
        newEnquiry: { product: decision.product, at: now() },
      }))!;
      return { event: "chat", phase: "rfq", dealId: saved.id, requestId: saved.requestId };
    }
  }
  const related = deals.filter(
    (row) =>
      row.status !== "closed" &&
      (phoneMatches(row, digits) ||
        (input.requestId != null && rfqKey(input.requestId) !== "" && rfqKey(row.requestId) === rfqKey(input.requestId))),
  );
  const lastOutbound = await lastWhatsAppOutbound(phone);
  const live = conversationDeal(related, lastOutbound);
  const fork = await settleTradeFork({ related, live, text, lastOutbound, phone });
  if (fork) return fork;
  if (!related.length) {
    const { getLatestBuyerRfq, getTradeBuyerByWhatsApp } = await import("@/lib/trade/store");
    const { deskOwnsBuyerChat } = await import("@/lib/whatsapp/rfq-collect-logic");
    const buyer = phone ? await getTradeBuyerByWhatsApp(phone).catch(() => null) : null;
    const latest = buyer ? await getLatestBuyerRfq(buyer.id).catch(() => null) : null;
    const rfqStatus = latest ? String(latest.status || "") : "";
    const code = latest ? String(latest.code || "") : "";
    const { asksForNewOrder } = await import("@/lib/desk-hitl/logic");
    if (asksForNewOrder(text)) {
      return { event: "chat", phase: "rfq", freshTrade: true, requestId: "" };
    }
    if (deskOwnsBuyerChat(rfqStatus)) {
      return { event: "choose_trade", requestId: code, reply: "" };
    }
    if (rfqStatus === "firm_interest") {
      return { event: "desk", requestId: code, reply: "Please confirm you want to proceed at the agreed price. Reply YES and the desk will send the firm offer." };
    }
    if (rfqStatus === "firm_offer_sent") {
      return { event: "desk", requestId: code };
    }
    return { event: "chat", phase: "rfq", freshTrade: true, requestId: "" };
  }
  const startingNew = Boolean(live && buyerIsOpeningAnotherTrade(text, live.product));
  const route = routeWhatsAppToDeal({
    text,
    startingNew,
    lastOutbound,
    deals: related.map((row) => ({
      id: row.id,
      status: row.status,
      updatedAt: row.updatedAt,
      collectingTerms: row.status === "firm_interest" && !row.execution?.confirmedAt && !offerIsLocked(row),
      messages: row.messages.map((msg) => ({ at: msg.at, from: msg.from, text: msg.text })),
    })),
  });
  if (route.kind === "hold") {
    const owned = related.find((row) => row.id === route.id);
    if (owned) {
      const buyerLine = message({ from: "buyer", channel: "whatsapp", text });
      const nextStatus = owned.status === "indication_sent" ? "negotiating" : owned.status;
      return (await save({
        ...owned,
        status: nextStatus,
        mattThread: true,
        messages: [...owned.messages, buyerLine],
      }))!;
    }
  }
  if (route.kind === "continue_terms") {
    const live = related.find((row) => row.id === route.id) ?? collecting;
    if (live && live.status === "firm_interest" && !offerIsLocked(live)) {
      const saved = await continueFirmInterest(live, text, inboundEmail, phone, deliver);
      const reply = [...saved.messages].reverse().find((row) => row.from === "desk")?.text || "";
      return { event: "desk", reply, dealId: saved.id, requestId: saved.requestId };
    }
  }
  if (route.kind === "accept") {
    const accepted = related.find((row) => row.id === route.id);
    if (accepted) deal = accepted;
  } else if (route.kind === "open" && route.indicationId) {
    const indicated = related.find((row) => row.id === route.indicationId);
    if (indicated) deal = indicated;
  }
  if (!deal && awaitingFo && kind === "agree" && route.kind !== "hold") {
    return parkProformaForReview(awaitingFo, text, inboundEmail, "whatsapp");
  }
  if (!deal && awaitingFo && kind === "negotiate" && !offerIsLocked(awaitingFo)) {
    return (await save({
      ...awaitingFo,
      status: "negotiating",
      messages: [
        ...awaitingFo.messages,
        message({ from: "buyer", channel: "whatsapp", text }),
        message({ from: "system", channel: "app", text: "Buyer rejected the firm offer. Desk can edit and send again." }),
      ],
    }))!;
  }

  const answeringIndication = route.kind === "open" && route.indicationId === deal?.id;
  if (answeringIndication && deal?.status === "indication_sent" && isPlainRefusal(text)) {
    const saved = (await save({
      ...deal,
      messages: [...deal.messages, message({ from: "buyer", channel: "whatsapp", text })],
    }))!;
    return { event: "negotiating", phase: "rfq", dealId: saved.id, requestId: saved.requestId };
  }

  if (answeringIndication && deal?.status === "indication_sent" && (kind === "negotiate" || looksLikeCounter(text)) && !isPlainRefusal(text)) {
    const ack = deliver
      ? message({
          from: "desk",
          channel: "whatsapp",
          text: "Thanks. The desk has this and will reply to you here.",
          outboundStatus: "queued",
        })
      : null;
    const saved = (await save({
      ...deal,
      status: "negotiating",
      mattThread: true,
      mattNotifiedAt: now(),
      messages: [
        ...deal.messages,
        message({ from: "buyer", channel: "whatsapp", text }),
        message({ from: "system", channel: "app", text: "Buyer asked to negotiate. Matt has the thread." }),
        ...(ack ? [ack] : []),
      ],
    }))!;
    await emailMattAboutNegotiation(saved, text);
    await syncRfqStatus(saved.requestId, "negotiating");
    if (!deliver || !ack) return saved;
    return deliverDeskLines(saved, [ack.id], undefined, phone || saved.buyerPhone);
  }

  if (!deal || kind === "chat" || route.kind !== "accept") return { event: "chat" };

  const inbound = message({ from: "buyer", channel: "whatsapp", text });
  if (kind === "agree") {
    if (locked?.newEnquiry) {
      const row = inboundEmail.includes("@") ? applyBuyerEmail(locked, inboundEmail) : locked;
      await save({ ...row, newEnquiry: null });
    }
    const exec = await seededExecution(deal);
    const agreed = (await save({
      ...deal,
      status: "firm_interest",
      mattThread: false,
      firmInterestAt: now(),
      buyerPhone: phone || deal.buyerPhone,
      execution: exec,
      messages: retireQueuedIndicationAsks([
        ...deal.messages,
        inbound,
        message({
          from: "system",
          channel: "app",
          text: "Buyer accepted the price. The firm offer is sent now. Other terms can be agreed afterwards.",
        }),
      ]),
    }))!;
    const saved = await sendAcceptedFirmOffer(agreed);
    await syncRfqStatus(saved.requestId, "firm_interest", {
      buyer_unit_price: saved.buyerPrice,
      selected_supplier: selectedOffer(saved)?.supplierName || "",
    }).catch(() => undefined);
    await import("@/lib/trade/admin-alerts")
      .then(({ notifyBuyerAgreedIndication }) =>
        notifyBuyerAgreedIndication({
          requestId: saved.requestId,
          product: saved.product,
          buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
          price:
            saved.buyerPrice != null
              ? `${saved.currency} ${saved.buyerPrice.toLocaleString("en-GB")} / MT`
              : "",
          dealId: saved.id,
        }),
      )
      .catch(() => undefined);
    return saved;
  }

  const next: DeskDeal = {
    ...deal,
    status: "negotiating",
    messages: [...deal.messages, inbound],
  };
  return (await save(next))!;
}

async function sendAcceptedFirmOffer(deal: DeskDeal): Promise<DeskDeal> {
  const { firmOfferDraftFromDeal } = await import("@/lib/firm-order/from-deal");
  const base = firmOfferDraftFromDeal(deal);
  if (!base || deal.buyerPrice == null) return deal;
  const { valuesFromPi } = await import("@/lib/desk-hitl/pi");
  const drafted = await saveFirmOfferDraft(deal.id, valuesFromPi(base), "Desk");
  if ("error" in drafted || !drafted.firmOffer?.order) return "error" in drafted ? deal : drafted;
  const to = drafted.buyerEmail?.trim() || drafted.firmOffer.order.buyer.email?.trim() || "";
  if (!to.includes("@")) {
    return (
      (await save({
        ...drafted,
        messages: [
          ...drafted.messages,
          message({ from: "system", channel: "app", text: "The firm offer is ready. Add the buyer email on the trade, then send it." }),
        ],
      })) ?? drafted
    );
  }
  const { firmOfferEmailDocument } = await import("@/lib/firm-order/offer-email");
  const { firmOfferSubject } = await import("@/lib/desk-hitl/gates");
  const { sendEmail } = await import("@/lib/mailer");
  const { getDeskSettings } = await import("@/lib/desk-settings/store");
  const letter = firmOfferEmailDocument({ order: drafted.firmOffer.order, note: "" });
  const subject = firmOfferSubject(drafted);
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    { kind: "firm-offer-buyer", to, subject, text: letter.text, html: letter.html },
    settings.delivery,
  );
  if (mailed.status !== "sent") {
    return (
      (await save({
        ...drafted,
        messages: [
          ...drafted.messages,
          message({ from: "system", channel: "app", text: `Buyer accepted the price. The firm offer email was ${mailed.status}.` }),
        ],
      })) ?? drafted
    );
  }
  const sent = await markFirmOfferSent(drafted.id, to, "Desk");
  return "error" in sent ? drafted : sent;
}

async function supplierEmailFor(name: string) {
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const want = name.trim().toLowerCase();
    if (!want) return "";
    const rows = await listTradeSuppliers();
    return rows.find((row) => row.companyName.trim().toLowerCase() === want)?.email || "";
  } catch {
    return "";
  }
}

async function supplierWechatFor(name: string) {
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const want = name.trim().toLowerCase();
    if (!want) return "";
    const rows = await listTradeSuppliers();
    const hit = rows.find((row) => row.companyName.trim().toLowerCase() === want);
    return hit?.wechatOpenid || "";
  } catch {
    return "";
  }
}

async function syncRfqStatus(requestId: string, status: string, extras: Record<string, unknown> = {}) {
  try {
    const { findRfqIdByCode, getTradeRfqRecord, patchTradeRfq } = await import("@/lib/trade/store");
    const id = await findRfqIdByCode(requestId);
    if (!id) return;
    const row = await getTradeRfqRecord(id);
    const prior =
      row?.extras && typeof row.extras === "object" && !Array.isArray(row.extras) ? (row.extras as Record<string, unknown>) : {};
    await patchTradeRfq(id, { status, extras: { ...prior, ...extras } });
  } catch {
    /* trade book update is best-effort */
  }
}

async function deliverDeskLines(deal: DeskDeal, messageIds: string[], fallbackUrl?: string, phoneOverride?: string) {
  const phone = (phoneOverride || deal.buyerPhone || "").trim();
  const pending = new Set(messageIds);
  if (!phone || pending.size === 0) return deal;
  let current = deal;
  for (const msg of deal.messages) {
    if (!pending.has(msg.id) || msg.outboundStatus !== "queued") continue;
    let ok = false;
    try {
      const { sendWhatsAppText } = await import("@/lib/whatsapp/send");
      const sent = await sendWhatsAppText(phone, msg.text);
      ok = sent.ok;
    } catch {
      ok = false;
    }
    if (!ok) {
      ok = await notify(fallbackUrl || deskReplyWebhookUrl(), {
        event: fallbackUrl ? "firm_offer_sent" : "desk_reply",
        dealId: current.id,
        requestId: current.requestId,
        buyerPhone: phone,
        whatsappBody: msg.text,
      });
    }
    if (!ok) continue;
    try {
      const { getTradeBuyerByWhatsApp, logTradeMessage } = await import("@/lib/trade/store");
      const buyer = await getTradeBuyerByWhatsApp(phone).catch(() => null);
      await logTradeMessage({
        direction: "out",
        channel: "whatsapp",
        buyerId: buyer?.id,
        toAddress: phone,
        body: msg.text,
        payload: { source: "desk", dealId: current.id, requestId: current.requestId },
      });
    } catch {
      /* the WhatsApp copy is already sent */
    }
    current = (await save({
      ...current,
      messages: current.messages.map((row) => (row.id === msg.id ? { ...row, outboundStatus: "sent" as const } : row)),
    }))!;
  }
  return current;
}

async function emailMattAboutNegotiation(deal: DeskDeal, buyerText: string) {
  const who = deal.buyerName || deal.buyerCompany || deal.buyerPhone || "The buyer";
  const price = deal.buyerPrice != null ? `${deal.currency} ${deal.buyerPrice} / MT` : "the indication";
  await import("@/lib/trade/admin-alerts").then(({ notifyNegotiationAwaitingMatt }) =>
    notifyNegotiationAwaitingMatt({
      requestId: deal.requestId,
      product: deal.product,
      buyer: who,
      price,
      buyerText,
      dealId: deal.id,
    }),
  );
}

async function termsFromRfq(requestId: string): Promise<Partial<DeskExecution>> {
  try {
    const { findRfqIdByCode, getTradeRfqDesk, getTradeRfqRecord } = await import("@/lib/trade/store");
    const id = await findRfqIdByCode(requestId);
    if (!id) return {};
    const desk = await getTradeRfqDesk(id).catch(() => null);
    const row = await getTradeRfqRecord(id);
    if (!row) return {};
    const extras =
      row.extras && typeof row.extras === "object" && !Array.isArray(row.extras) ? (row.extras as Record<string, unknown>) : {};
    const extract =
      extras.rfq_extract && typeof extras.rfq_extract === "object" && !Array.isArray(extras.rfq_extract)
        ? (extras.rfq_extract as Record<string, unknown>)
        : extras;
    const take = (...values: unknown[]) => {
      for (const value of values) {
        const s = String(value ?? "").trim();
        if (s) return s.slice(0, 160);
      }
      return "";
    };
    return {
      packing: take(row.packing, extract.packing),
      destinationPort: take(row.destination_port, extract.discharge_port, extract.destination),
      incoterm: take(row.incoterm, extract.incoterm_pref),
      shipmentWindow: take(row.shipment_window, extract.timing_notes),
      specification: take(desk?.specification, row.specification, extract.form_grade),
      origin: take(row.origin_preference, extract.origin_pref),
      paymentTerms: take(extract.payment_pref, extract.payment_terms),
    };
  } catch {
    return {};
  }
}

async function termsFromWhatsApp(deal: DeskDeal): Promise<Partial<DeskExecution>> {
  try {
    const { listTradeThread } = await import("@/lib/trade/store");
    const rows = await listTradeThread({ channel: "whatsapp", address: deal.buyerPhone });
    return knownFirmTermsFromThread(rows.map((row) => row.body));
  } catch {
    return {};
  }
}

async function seededExecution(deal: DeskDeal) {
  const [fromBook, fromChat] = await Promise.all([termsFromRfq(deal.requestId), termsFromWhatsApp(deal)]);
  return seedFirmExecution(
    emptyExecution({
      ...(deal.execution ?? {}),
      destinationPort: deal.execution?.destinationPort || deal.destination,
      incoterm: deal.execution?.incoterm || deal.incoterm,
    }),
    knownFirmTermsFromThread(deal.messages),
    fromChat,
    fromBook,
  );
}

function lastDeskText(deal: DeskDeal) {
  return [...deal.messages].reverse().find((row) => row.from === "desk")?.text || "";
}

async function continueFirmInterest(deal: DeskDeal, text: string, inboundEmail: string, phone = "", deliver = true) {
  const row = inboundEmail.includes("@") ? applyBuyerEmail(deal, inboundEmail) : deal;
  const inbound = message({ from: "buyer", channel: "whatsapp", text });
  const exec = await seededExecution(row);
  const recapPending = /please confirm (these details|so we can prepare the firm offer|you want to proceed)/i.test(lastDeskText(row));
  if ((recapPending || !row.execution?.confirmedAt) && classifyBuyerReply(text) === "agree") {
    const confirmed = { ...exec, confirmedAt: now() };
    const parked = parkFirmOffer({
      ...row,
      mattThread: true,
      execution: confirmed,
      messages: [
        ...row.messages,
        inbound,
        message({ from: "system", channel: "app", text: "Buyer confirmed the agreed price. Firm offer is on the desk to send." }),
      ],
    });
    const thanks = message({
      from: "desk",
      channel: "whatsapp",
      text: "Thank you. The desk will send the firm offer.",
      outboundStatus: "queued",
    });
    const saved = (await save({
      ...parked,
      buyerPhone: phone || parked.buyerPhone,
      messages: retireQueuedIndicationAsks([...parked.messages, thanks]),
    }))!;
    await import("@/lib/trade/admin-alerts")
      .then(({ notifyFirmOfferOnDesk }) =>
        notifyFirmOfferOnDesk({
          requestId: saved.requestId,
          product: saved.product,
          buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
          packing: confirmed.packing,
          payment: confirmed.paymentTerms,
          dealId: saved.id,
        }),
      )
      .catch(() => undefined);
    if (!deliver) return saved;
    return deliverDeskLines(saved, [thanks.id], undefined, phone || saved.buyerPhone);
  }
  const ask = firmOfferNextAsk(exec, row, lastDeskText(row));
  const outbound = message({
    from: "desk",
    channel: "whatsapp",
    text: ask.text,
    outboundStatus: "queued",
  });
  const saved = (await save({
    ...row,
    buyerPhone: phone || row.buyerPhone,
    execution: exec,
    messages: retireQueuedIndicationAsks([...row.messages, inbound, outbound]),
  }))!;
  if (!deliver) return saved;
  return deliverDeskLines(saved, [outbound.id], undefined, phone || saved.buyerPhone);
}

export async function sendDeskReply(input: { id: string; text: string; actor: string }): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const text = input.text.trim().slice(0, 1500);
  if (!text) return { error: "Write a reply." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const keepStatus = deal.status === "waiting_desk" || deal.status === "indication_sent" || deal.status === "firm_interest";

  const outbound = message({ from: "desk", channel: "whatsapp", text, outboundStatus: "queued" });
  const saved = (await save({
    ...deal,
    status: keepStatus ? deal.status : "negotiating",
    mattThread: true,
    messages: [...deal.messages, outbound],
  }))!;
  return deliverDeskLines(saved, [outbound.id]);
}

export async function handNegotiationToAgent(input: { id: string; actor: string; price: number }): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const withDesk = deal.status === "waiting_desk" || deal.status === "indication_sent" || deal.status === "negotiating";
  if (!deal.mattThread && !withDesk) return { error: "This thread is not with the desk yet." };
  if (deal.status === "closed") return { error: "This request is closed." };
  if (deal.status === "firm_interest") return { error: "The firm offer agent already has this thread." };
  const price = Math.round(Number(input.price) * 100) / 100;
  if (!Number.isFinite(price) || price <= 0 || price > 10000) return { error: "Enter the agreed price per MT." };
  const actor = input.actor || "Desk";
  const agreed: DeskDeal = { ...deal, buyerPrice: price };
  const exec = await seededExecution(agreed);
  const ask = firmOfferNextAsk(exec, agreed, lastDeskText(agreed));
  const outbound = message({ from: "desk", channel: "whatsapp", text: ask.text, outboundStatus: "queued" });
  const saved = (await save({
    ...agreed,
    status: "firm_interest",
    mattThread: false,
    firmInterestAt: now(),
    execution: exec,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${actor} agreed ${agreed.currency || "USD"} ${price} / MT and handed this to the firm offer agent.`,
      }),
      outbound,
    ],
  }))!;
  await syncRfqStatus(saved.requestId, "firm_interest");
  return deliverDeskLines(saved, [outbound.id]);
}

export async function endNegotiation(input: { id: string; actor: string }): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (!deal.mattThread) return { error: "This thread is not in negotiation." };
  if (deal.status === "closed") return deal;
  const actor = input.actor || "Desk";
  const outbound = message({
    from: "desk",
    channel: "whatsapp",
    text: "Thank you. We'll leave this one here. Message us when you want to look at a supply again.",
    outboundStatus: "queued",
  });
  const saved = (await save({
    ...deal,
    status: "closed",
    mattThread: false,
    messages: [
      ...deal.messages,
      outbound,
      message({ from: "system", channel: "app", text: `${actor} ended the negotiation. The trade id is kept.` }),
    ],
  }))!;
  return deliverDeskLines(saved, [outbound.id]);
}

export async function queuedWhatsApp() {
  const deals = await listRecords(DESK_DEALS);
  const out: Array<{ dealId: string; messageId: string; phone: string; text: string; requestId: string }> = [];
  for (const deal of deals) {
    for (const msg of deal.messages) {
      if (msg.from === "desk" && msg.channel === "whatsapp" && msg.outboundStatus === "queued") {
        if (deal.status === "firm_interest" && isIndicationAsk(msg.text)) continue;
        out.push({ dealId: deal.id, messageId: msg.id, phone: deal.buyerPhone, text: msg.text, requestId: deal.requestId });
      }
    }
  }
  return out;
}

export async function issueSupplierPack(input: { id: string; actor: string }): Promise<DeskDeal | { error: string }> {
  const stored = await getRecord(DESK_DEALS, input.id);
  const deal = stored ? await copyRequestTerms(stored) : null;
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status !== "firm_interest") return { error: "Confirm firm interest before issuing supplier documents." };
  if (deal.pi?.status !== "sent") return { error: "Email the proforma and confirm offline payment before issuing supplier documents." };
  const offer = selectedOffer(deal);
  if (!offer) return { error: "No selected supplier on this deal." };

  const at = now();
  const packed = ["purchase_order", "purchase_contract", "documentary_instructions"].reduce(
    (current, docId) => noteDocSend(current, docId, "supplier", offer.supplierEmail || "", "Supplier pack", at),
    deal,
  );
  const next: DeskDeal = {
    ...packed,
    supplierPackSentAt: at,
    messages: [
      ...packed.messages,
      message({
        from: "system",
        channel: "app",
        text: `${input.actor || "Desk"} issued supplier documents to ${offer.supplierName} at ${offer.currency} ${offer.unitPrice}/MT.`,
      }),
    ],
  };
  const saved = (await save(next))!;
  const millEmail = await millSupplierEmail({
    supplierName: offer.supplierName,
    wechatOpenId: offer.wechatOpenId || "",
  });
  const millEmailStatus = await emailSupplierPack(saved, offer, millEmail);
  await import("@/lib/trade/admin-alerts")
    .then(({ notifySupplierPackIssued }) =>
      notifySupplierPackIssued({
        requestId: saved.requestId,
        product: saved.product,
        supplier: offer.supplierName,
        millEmail,
        millEmailStatus,
        dealId: saved.id,
      }),
    )
    .catch(() => undefined);
  const openid = offer.wechatOpenId || (await supplierWechatFor(offer.supplierName));
  if (openid) {
    const priceLine = `${offer.currency || saved.currency || "USD"} ${offer.unitPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / MT`;
    const millText = hideBuyerPriceFromSupplier(
      [
        `Supplier documents: AQ Trade ID ${displayRfqCode(saved.requestId)}`,
        [saved.product, saved.quantityMt ? `${saved.quantityMt}MT` : ""].filter(Boolean).join(" "),
        `Price: ${priceLine}`,
        "Please check email for the purchase order, purchase contract and documentary instructions.",
      ].join("\n"),
      saved.buyerPrice,
      offer.unitPrice,
    );
    try {
      const { sendWechatText } = await import("@/lib/wechat/send");
      await sendWechatText(openid, millText);
    } catch {
      /* email is the pack; WeChat is best-effort */
    }
  }
  return saved;
}

async function emailSupplierPack(
  deal: DeskDeal,
  offer: NonNullable<ReturnType<typeof selectedOffer>>,
  millEmail: string,
) {
  if (!millEmail.includes("@")) {
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    await save({
      ...latest,
      messages: [
        ...latest.messages,
        message({
          from: "system",
          channel: "email",
          text: `No email on file for ${offer.supplierName}. Supplier pack was not emailed.`,
        }),
      ],
    });
    return "missing_supplier_email";
  }
  try {
    const po = supplierDocumentFromDeal(deal, "purchase_order");
    const contract = supplierDocumentFromDeal(deal, "purchase_contract");
    const docs = supplierDocumentFromDeal(deal, "documentary_instructions");
    if (!po || !contract || !docs) return "missing_docs";
    const [{ getDeskSettings }, { millSupplierPackEmail }, { sendEmail }, { buildFirmOrderPdf, firmOrderFilename }] = await Promise.all([
      import("@/lib/desk-settings/store"),
      import("@/lib/email/templates"),
      import("@/lib/mailer"),
      import("@/lib/firm-order/pdf"),
    ]);
    const settings = await getDeskSettings();
    const priceLine = `${offer.currency || deal.currency || "USD"} ${offer.unitPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / MT`;
    const copy = millSupplierPackEmail({
      requestId: deal.requestId,
      supplierName: offer.supplierName,
      product: deal.product,
      specification: shownSpecification(deal.product, deal.specification || deal.execution?.specification || ""),
      quantityMt: deal.quantityMt ?? offer.quantityMt,
      priceLine,
    });
    const attachments = [];
    for (const order of [po, contract, docs]) {
      attachments.push({
        filename: firmOrderFilename(order),
        content: await buildFirmOrderPdf(order),
        contentType: "application/pdf",
      });
    }
    const mailed = await sendEmail(
      { kind: "supplier-pack-mill", to: millEmail, subject: copy.subject, html: copy.html, text: copy.text, attachments },
      settings.delivery,
    );
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    await save({
      ...latest,
      messages: [
        ...latest.messages,
        message({
          from: "system",
          channel: "email",
          text:
            mailed.status === "sent"
              ? `Supplier pack emailed to ${offer.supplierName} <${millEmail}> at ${priceLine}.`
              : `The supplier pack email to ${offer.supplierName} was not sent. Check the supplier email and try again.`,
        }),
      ],
    });
    return mailed.status;
  } catch (error) {
    console.error("[desk] supplier pack email", error);
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    await save({
      ...latest,
      messages: [
        ...latest.messages,
        message({
          from: "system",
          channel: "email",
          text: `The supplier pack email to ${offer.supplierName} was not sent. Check the supplier email and try again.`,
        }),
      ],
    });
    return "failed";
  }
}

function findDealForPi(deals: DeskDeal[], requestId: string, phone: string, email = "") {
  const ref = requestId.trim().toLowerCase();
  const key = rfqKey(requestId);
  const digits = phone.replace(/\D/g, "");
  const mail = email.trim().toLowerCase();
  const open = deals.filter((row) => row.status !== "closed");
  return (
    open.find((row) => row.requestId.trim().toLowerCase() === ref) ??
    open.find((row) => key && rfqKey(row.requestId) === key) ??
    open.find((row) => {
      const theirs = row.buyerPhone.replace(/\D/g, "");
      return Boolean(theirs && digits && (theirs.endsWith(digits) || digits.endsWith(theirs)));
    }) ??
    open.find((row) => mail && row.buyerEmail?.trim().toLowerCase() === mail) ??
    null
  );
}

async function parkProformaForReview(
  deal: DeskDeal,
  buyerText: string,
  email: string,
  channel: "email" | "whatsapp",
  files?: DeskReplyFile[],
): Promise<DeskDeal | { error: string }> {
  const generated = buyerDocumentFromDeal(deal, "proforma");
  if (!generated) return { error: "Need a buyer price on this deal before the proforma." };
  const withMail = email.includes("@") ? applyBuyerEmail(deal, email) : deal;
  const order = applyExecutionToOrder(withMail, {
    ...generated,
    buyer: {
      ...generated.buyer,
      email: (email.includes("@") ? email : generated.buyer.email) || generated.buyer.email,
    },
  });
  const next: DeskDeal = {
    ...withMail,
    pi: {
      status: "review",
      updatedAt: now(),
      sentAt: withMail.pi?.sentAt ?? null,
      sentTo: withMail.pi?.sentTo ?? null,
      order,
    },
    messages: [
      ...withMail.messages,
      message({ from: "buyer", channel, text: buyerText, ...(files?.length ? { files } : {}) }),
      message({
        from: "system",
        channel: "app",
        text:
          channel === "email"
            ? "Buyer accepted the firm offer by email. Proforma is on the desk for review — do not email it until Matt sends it."
            : "Buyer accepted the firm offer on WhatsApp. Proforma is on the desk for review.",
      }),
    ],
  };
  const saved = (await save(next))!;
  await import("@/lib/trade/admin-alerts")
    .then(({ notifyPiOnDesk }) =>
      notifyPiOnDesk({
        requestId: saved.requestId,
        product: saved.product,
        buyer: saved.buyerName || saved.buyerCompany || saved.buyerEmail || saved.buyerPhone,
        channel,
        dealId: saved.id,
      }),
    )
    .catch(() => undefined);
  const flags = tradeFlags();
  if (flags.closeTrade || flags.execution || flags.buyerTrades) {
    await import("@/lib/trade-execution/service")
      .then(({ acceptIntoExecution }) => acceptIntoExecution(saved, email || "buyer", { notify: false }))
      .catch(() => undefined);
  }
  return saved;
}

function textField(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseExecution(body: unknown): {
  requestId: string;
  phone: string;
  email: string;
  execution: DeskExecution;
} | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  const profile = raw.profile && typeof raw.profile === "object" ? (raw.profile as Record<string, unknown>) : raw;
  const requestId = textField(raw.requestId ?? raw.request_id ?? raw.reference, 80);
  const phone = textField(raw.phone ?? raw.buyerPhone, 40);
  const email = textField(raw.email ?? raw.buyerEmail ?? profile.email, 160);
  const packing = textField(profile.packing, 200);
  const paymentTerms = textField(profile.payment_terms ?? profile.paymentTerms, 500);
  if (!requestId && !phone) return null;
  if (!packing && !paymentTerms && !textField(profile.origin_preference ?? profile.origin, 120)) return null;
  return {
    requestId,
    phone,
    email,
    execution: {
      packing,
      origin: textField(profile.origin_preference ?? profile.origin, 120),
      destinationPort: textField(profile.destination_port ?? profile.destinationPort, 120),
      incoterm: textField(profile.incoterm, 40),
      shipmentWindow: textField(profile.shipment_window ?? profile.shipmentWindow, 120),
      paymentTerms,
      inspection: textField(profile.inspection_requirements ?? profile.inspection, 300),
      documentation: textField(profile.documentation_requirements ?? profile.documentation, 300),
      specification: textField(profile.specification, 200),
      urgency: textField(profile.urgency_level ?? profile.urgency, 40),
      notes: textField(profile.additional_notes ?? profile.notes, 800),
      confirmedAt: now(),
    },
  };
}

function applyExecutionToOrder(deal: DeskDeal, order: NonNullable<ReturnType<typeof buyerDocumentFromDeal>>) {
  const filled = buyerDocumentFromDeal({ ...deal, execution: deal.execution }, order.document as "firm_offer" | "proforma" | "sales_contract");
  if (!filled) return order;
  return {
    ...order,
    packing: order.packing || filled.packing,
    origin: order.origin || filled.origin,
    shipping: order.shipping || filled.shipping,
    payment_terms: order.payment_terms || filled.payment_terms,
    discharge_port: order.discharge_port || filled.discharge_port,
    price_basis: order.price_basis || filled.price_basis,
    incoterm: order.incoterm || filled.incoterm,
    form_grade: order.form_grade || filled.form_grade,
    documents: order.documents || filled.documents,
    additional_information: order.additional_information || filled.additional_information,
  };
}

/** n8n firm-order agent: lock WhatsApp terms onto the deal so every PDF uses them. */
export async function saveFirmTerms(body: unknown): Promise<DeskDeal | { error: string }> {
  const parsed = parseExecution(body);
  if (!parsed) return { error: "Need requestId and the confirmed packing / origin / payment terms." };
  const deals = await listRecords(DESK_DEALS);
  const deal = findDealForPi(deals, parsed.requestId, parsed.phone);
  if (!deal) return { error: `No desk deal for ${parsed.requestId || "that buyer"}.` };

  const next: DeskDeal = {
    ...deal,
    buyerEmail: parsed.email || deal.buyerEmail || "",
    destination: parsed.execution.destinationPort || deal.destination,
    incoterm: parsed.execution.incoterm || deal.incoterm,
    execution: parsed.execution,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `Buyer confirmed execution terms: packing ${parsed.execution.packing || "n/a"}, ${parsed.execution.incoterm || deal.incoterm} ${parsed.execution.destinationPort || deal.destination}, ${parsed.execution.paymentTerms || "payment tbc"}.`,
      }),
    ],
  };
  if (next.pi?.status === "review") {
    next.pi = { ...next.pi, updatedAt: now(), order: applyExecutionToOrder(next, next.pi.order) };
  }
  const parked = parkFirmOffer(next);
  if (parked.firmOffer && next.firmOffer?.status !== "sent") {
    parked.messages = [
      ...parked.messages,
      message({
        from: "system",
        channel: "app",
        text: `Firm offer ${parked.firmOffer.order.order_ref || displayRfqCode(parked.requestId)} is on the desk. Edit it, attach COA/TDS/photos, confirm the supplier, then send.`,
      }),
    ];
  }
  const saved = (await save(parked))!;
  if (saved.firmOffer && next.firmOffer?.status !== "sent") {
    await import("@/lib/trade/admin-alerts")
      .then(({ notifyFirmOfferOnDesk }) =>
        notifyFirmOfferOnDesk({
          requestId: saved.requestId,
          product: saved.product,
          buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
          packing: parsed.execution.packing,
          payment: parsed.execution.paymentTerms,
          dealId: saved.id,
        }),
      )
      .catch(() => undefined);
  }
  return saved;
}

/** n8n WF11: park a proforma on the desk deal. Does not email the buyer. */
export async function submitPiForReview(body: unknown): Promise<DeskDeal | { error: string }> {
  const order = proformaFromN8n(body);
  if (!order) return { error: "Need a proforma payload (document: proforma, product, buyer unit price)." };
  const deals = await listRecords(DESK_DEALS);
  const deal = findDealForPi(deals, order.reference, order.buyer.phone || "", order.buyer.email || "");
  if (!deal) return { error: `No desk deal for ${order.reference || "that buyer"}.` };
  const filled = applyExecutionToOrder(deal, order);

  const next: DeskDeal = {
    ...deal,
    pi: {
      status: "review",
      updatedAt: now(),
      sentAt: deal.pi?.sentAt ?? null,
      sentTo: deal.pi?.sentTo ?? null,
      order: filled,
    },
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `Proforma ${order.order_ref || order.reference} is ready for review. Edit it on this card, then send to the buyer by email.`,
      }),
    ],
  };
  return (await save(next))!;
}

export async function ingestDeskPiInbound(
  body: unknown,
): Promise<DeskDeal | { error: string } | { event: "ignored" | "negotiating"; dealId?: string; requestId?: string }> {
  const mail = parseBuyerEmailReply(body);
  if (mail && "ignore" in mail) return { event: "ignored" };
  if (!mail) return submitPiForReview(body);

  const deals = await listRecords(DESK_DEALS);
  const deal = findDealForPi(deals, mail.requestId, "", mail.from);
  if (!deal) return { error: `No desk deal for ${mail.requestId || mail.from}.` };

  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const files = await storeReplyFiles(deal.id, raw.attachments ?? raw.files);
  const address = fromEmailAddress(mail.from);
  const buyer = (deal.buyerEmail || deal.firmOffer?.order.buyer.email || "").trim().toLowerCase();
  const offer = deal.offers.find((item) => item.supplierEmail && fromEmailAddress(item.supplierEmail) === address);
  const fromBuyer = Boolean(address && buyer && address === buyer);
  const fromSupplier = Boolean(offer || (address && buyer && address !== buyer));
  const party = fromBuyer ? "buyer" : fromSupplier ? "supplier" : "buyer";
  const letter = mail.body || mail.text || mail.subject;
  const reply = replyOnDocument(deal, { at: now(), party, from: mail.from, subject: mail.subject, text: letter });
  const filed = reply ? { ...deal, docMail: [reply, ...(deal.docMail ?? [])] } : deal;
  const foSent = filed.firmOffer?.status === "sent" && filed.pi?.status !== "sent";
  if (party === "buyer" && mail.kind === "agree" && foSent) {
    return parkProformaForReview(filed, letter, mail.from, "email", files);
  }
  if (party === "buyer" && mail.kind === "negotiate") {
    const saved = (await save({
      ...applyBuyerEmail(filed, mail.from),
      status: "negotiating",
      mattThread: true,
      mattNotifiedAt: now(),
      messages: [
        ...filed.messages,
        message({ from: "buyer", channel: "email", text: letter, ...(files.length ? { files } : {}) }),
        message({ from: "system", channel: "app", text: "Buyer replied on email. Matt has the thread." }),
      ],
    }))!;
    await emailMattAboutNegotiation(saved, letter);
    await syncRfqStatus(saved.requestId, "negotiating");
    return { event: "negotiating", dealId: saved.id, requestId: saved.requestId };
  }
  if (party === "buyer" && foSent) {
    const saved = (await save({
      ...applyBuyerEmail(filed, mail.from),
      messages: [...filed.messages, message({ from: "buyer", channel: "email", text: letter, ...(files.length ? { files } : {}) })],
    }))!;
    return saved;
  }
  const supplierBody = formatSupplierReply(mail.body || mail.text || "", mail.subject).body;
  const supplierText = `Supplier email from ${mail.from}: ${mail.subject}\n\n${supplierBody}`.trim();
  const supplierLetter = supplierBody || mail.subject;
  const loggedText = party === "supplier" && offer ? supplierLetter : party === "buyer" ? letter : supplierText;
  const already = [...filed.messages, ...(offer?.messages ?? [])].some((row) => row.text.trim() === loggedText.trim() && Date.now() - Date.parse(row.at) < 15 * 60 * 1000);
  if (already) return { event: "ignored", dealId: filed.id, requestId: filed.requestId };
  const logged = party === "supplier" && offer
    ? {
        ...filed,
        offers: filed.offers.map((item) => (item.id === offer.id ? { ...item, messages: [...(item.messages ?? []), { id: idOf("sup"), at: now(), from: "supplier" as const, channel: "email" as const, text: supplierLetter, ...(files.length ? { files } : {}) }] } : item)),
      }
    : {
        ...filed,
        messages: [...filed.messages, party === "buyer"
          ? message({ from: "buyer", channel: "email", text: letter, ...(files.length ? { files } : {}) })
          : message({ from: "system", channel: "email", text: supplierText, ...(files.length ? { files } : {}) })],
      };
  await save(logged);
  return { event: "ignored", dealId: deal.id, requestId: deal.requestId };
}

export async function savePiDraft(
  id: string,
  values: PiEditorValues,
  _actor: string,
): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal?.pi) return { error: "No proforma on this deal yet." };
  const order = applyPiEditor(deal.pi.order, values);
  if ("error" in order) return order;
  const next: DeskDeal = {
    ...deal,
    pi: { ...deal.pi, status: "review", updatedAt: now(), order },
  };
  return (await save(next))!;
}

export async function saveSalesContractDraft(
  id: string,
  values: PiEditorValues,
  _actor: string,
): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal?.pi) return { error: "Send the proforma first." };
  const base = salesContractDraftFromDeal(deal) ?? salesContractFromPi(deal.pi.order);
  const order = applySalesContractEditor(base, values);
  if ("error" in order) return order;
  const prior = deal.salesContract;
  const next: DeskDeal = {
    ...deal,
    salesContract: {
      status: "review",
      updatedAt: now(),
      sentAt: prior?.sentAt ?? null,
      sentTo: prior?.sentTo ?? null,
      order,
    },
  };
  return (await save(next))!;
}

export async function markSalesContractSent(id: string, to: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal?.pi) return { error: "Send the proforma first." };
  const order = salesContractDraftFromDeal(deal);
  if (!order) return { error: "No sales contract on this deal yet." };
  const at = now();
  const next: DeskDeal = noteDocSend({
    ...deal,
    salesContract: {
      status: "sent",
      updatedAt: at,
      sentAt: at,
      sentTo: to,
      order,
    },
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} emailed the sales contract to ${to}.` }),
    ],
  }, "sales_contract", "buyer", to, "Sales contract", at);
  return (await save(next))!;
}

export async function addFoAttachment(
  id: string,
  file: DeskFoAttachment,
  bytes: Uint8Array,
  actor: string,
): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const pack = emptyFoPack(deal.foPack);
  if (pack.attachments.length >= FO_MAX_FILES) return { error: `At most ${FO_MAX_FILES} files on the pack.` };
  await storeFoAttachmentFile(file.id, file.filename, bytes, file.contentType);
  pack.attachments = [...pack.attachments, file];
  const next: DeskDeal = {
    ...deal,
    foPack: pack,
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} attached ${file.kind.toUpperCase()} (${file.filename}).` }),
    ],
  };
  return (await save(next))!;
}

export async function retitleFoAttachment(id: string, attachmentId: string, filename: string, contentType: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  const pack = emptyFoPack(deal.foPack);
  const hit = pack.attachments.find((row) => row.id === attachmentId);
  if (!hit) return { error: "That file is not on this pack." };
  if (hit.filename === filename && hit.contentType === contentType) return deal;
  pack.attachments = pack.attachments.map((row) => (row.id === attachmentId ? { ...row, filename, contentType } : row));
  return (await save({ ...deal, foPack: pack }))!;
}

export async function removeFoAttachment(id: string, attachmentId: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  const pack = emptyFoPack(deal.foPack);
  const hit = pack.attachments.find((row) => row.id === attachmentId);
  if (!hit) return { error: "That file is not on this pack." };
  await deleteFoAttachmentFile(attachmentId);
  pack.attachments = pack.attachments.filter((row) => row.id !== attachmentId);
  const next: DeskDeal = {
    ...deal,
    foPack: pack,
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} removed ${hit.kind.toUpperCase()} (${hit.filename}).` }),
    ],
  };
  return (await save(next))!;
}

export async function confirmSupplierFo(id: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const at = now();
  const pack = emptyFoPack(deal.foPack);
  pack.supplierConfirmedAt = at;
  pack.supplierConfirmedBy = actor;
  const next: DeskDeal = {
    ...deal,
    foPack: pack,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${actor || "Desk"} confirmed the supplier signed off this firm offer (WeChat).`,
      }),
    ],
  };
  return (await save(next))!;
}

export async function saveFirmOfferDraft(
  id: string,
  values: PiEditorValues,
  _actor: string,
): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const base = firmOfferDraftFromDeal(deal);
  if (!base) return { error: "Need a buyer price on this deal before the firm offer." };
  const order = applyFirmOfferEditor(base, values);
  if ("error" in order) return order;
  const prior = deal.firmOffer;
  const next: DeskDeal = {
    ...deal,
    firmOffer: {
      status: "review",
      updatedAt: now(),
      sentAt: prior?.sentAt ?? null,
      sentTo: prior?.sentTo ?? null,
      order,
    },
  };
  return (await save(next))!;
}

export async function saveFirmOfferOrder(id: string, order: FirmOrderDraft): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal?.firmOffer) return { error: "No firm offer on this deal yet." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const next: DeskDeal = {
    ...deal,
    firmOffer: { ...deal.firmOffer, order, updatedAt: now() },
  };
  return (await save(next))!;
}

export async function markFirmOfferSent(id: string, to: string, actor: string): Promise<DeskDeal | { error: string }> {
  const stored = await getRecord(DESK_DEALS, id);
  const deal = stored ? await copyRequestTerms(stored) : null;
  if (!deal?.firmOffer) return { error: "No firm offer on this deal yet." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const at = now();
  const next: DeskDeal = noteDocSend({
    ...deal,
    status: deal.status === "negotiating" ? "firm_interest" : deal.status,
    firmOffer: { ...deal.firmOffer, status: "sent", updatedAt: at, sentAt: at, sentTo: to },
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} sent the firm offer to ${to}. The buyer confirms within the validity period in that email.` }),
    ],
  }, "firm_offer", "buyer", to, "Firm offer", at);
  const wa = message({
    from: "desk",
    channel: "whatsapp",
    text: firmOfferWhatsApp(next, to),
    outboundStatus: "queued",
  });
  const saved = (await save({ ...next, messages: [...next.messages, wa] }))!;
  await deliverDeskLines(saved, [wa.id], firmOfferWebhookUrl());
  const millNotify = await notifyChosenSupplier(saved);
  await import("@/lib/trade/admin-alerts")
    .then(({ notifyFirmOfferSent }) =>
      notifyFirmOfferSent({
        requestId: saved.requestId,
        product: saved.product,
        buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
        to,
        dealId: saved.id,
        millName: millNotify.millName,
        millEmail: millNotify.millEmail,
        millEmailStatus: millNotify.millEmailStatus,
      }),
    )
    .catch(() => undefined);
  return (await getRecord(DESK_DEALS, saved.id)) ?? saved;
}

async function millSupplierEmail(mill: { supplierName: string; wechatOpenId: string }) {
  try {
    const { getTradeSupplierByWechatOpenid, listTradeSuppliers } = await import("@/lib/trade/store");
    if (mill.wechatOpenId) {
      const byOpen = await getTradeSupplierByWechatOpenid(mill.wechatOpenId);
      const mail = byOpen?.email.trim().toLowerCase() || "";
      if (mail.includes("@")) return mail;
    }
    const want = mill.supplierName.trim().toLowerCase();
    if (!want) return "";
    const rows = await listTradeSuppliers();
    return rows.find((row) => row.companyName.trim().toLowerCase() === want)?.email.trim().toLowerCase() || "";
  } catch {
    return "";
  }
}

async function notifyChosenSupplier(deal: DeskDeal): Promise<{ millName: string; millEmail: string; millEmailStatus: string }> {
  const mill = millFirmOfferWeChat(deal);
  if (!mill) {
    await notify(firmOfferMillWebhookUrl(), {
      event: "firm_offer_sent_mill",
      dealId: deal.id,
      requestId: deal.requestId,
      skip: true,
      reason: "no_selected_mill_quote",
    });
    return { millName: "", millEmail: "", millEmailStatus: "no_selected_mill_quote" };
  }
  const millEmail = await millSupplierEmail(mill);
  let millEmailStatus = millEmail ? "failed" : "missing_supplier_email";
  const notes: DeskMessage[] = [];
  if (millEmail) {
    try {
      const [{ getDeskSettings }, { millFirmOfferEmail }, { sendEmail }] = await Promise.all([
        import("@/lib/desk-settings/store"),
        import("@/lib/email/templates"),
        import("@/lib/mailer"),
      ]);
      const settings = await getDeskSettings();
      const priceLine = `${mill.currency} ${mill.supplierUnitPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / MT`;
      const copy = millFirmOfferEmail({
        requestId: mill.requestId,
        supplierName: mill.supplierName,
        product: mill.product,
        specification: shownSpecification(deal.product, deal.specification || deal.execution?.specification || ""),
        quantityMt: mill.quantityMt,
        packing: mill.packing,
        documentation: mill.documentation,
        incoterm: mill.incoterm,
        destination: mill.destination,
        shipping: mill.shipping,
        paymentTerms: mill.paymentTerms,
        priceLine,
      });
      const mailed = await sendEmail(
        { kind: "firm-offer-mill", to: millEmail, subject: copy.subject, html: copy.html, text: copy.text },
        settings.delivery,
      );
      millEmailStatus = mailed.status;
      notes.push(
        message({
          from: "system",
          channel: "email",
          text:
            mailed.status === "sent"
              ? `Firm offer emailed to ${mill.supplierName} <${millEmail}> at ${priceLine}.`
              : `The firm offer email to ${mill.supplierName} was not sent. Check the supplier email and try again.`,
        }),
      );
    } catch (error) {
      console.error("[desk] mill firm offer email", error);
      millEmailStatus = "failed";
      notes.push(
        message({
          from: "system",
          channel: "email",
          text: `The firm offer email to ${mill.supplierName} was not sent. Check the supplier email and try again.`,
        }),
      );
    }
  } else {
    notes.push(
      message({
        from: "system",
        channel: "email",
        text: `No email on file for ${mill.supplierName}. Firm offer went on WeChat only.`,
      }),
    );
  }

  const openid = mill.wechatOpenId || (await supplierWechatFor(mill.supplierName));
  let wechatOk = false;
  if (openid) {
    try {
      const { sendWechatText } = await import("@/lib/wechat/send");
      const sent = await sendWechatText(openid, mill.millMessage);
      wechatOk = sent.ok;
    } catch {
      wechatOk = false;
    }
  }
  if (!wechatOk) {
    await notify(firmOfferMillWebhookUrl(), { ...mill, wechatOpenId: openid, millEmail, millEmailStatus });
  }
  if (notes.length) {
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    await save({ ...latest, messages: [...latest.messages, ...notes] });
  }
  return { millName: mill.supplierName, millEmail, millEmailStatus };
}

export async function sendMillFirmOfferNow(id: string) {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.firmOffer?.status !== "sent") return { error: "Send the firm offer to the buyer first." };
  return notifyChosenSupplier(await copyRequestTerms(deal));
}

export async function rejectFirmOffer(id: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  const next: DeskDeal = {
    ...deal,
    status: "negotiating",
    mattThread: true,
    firmOffer: deal.firmOffer ? { ...deal.firmOffer, status: "review", updatedAt: now() } : deal.firmOffer,
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} sent the firm offer back to negotiate.` }),
    ],
  };
  return (await save(next))!;
}

export async function returnNegotiationToFirmOffer(input: { id: string; actor: string; price: number }): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  if (deal.status !== "negotiating") return { error: "Go back to negotiate before updating the firm offer." };
  const price = Math.round(Number(input.price) * 100) / 100;
  if (!Number.isFinite(price) || price <= 0 || price > 10000) return { error: "Enter the agreed price per MT." };
  const order = firmOfferFromNegotiation(deal, price);
  if (!order) return { error: "Choose a supplier and an agreed price before updating the firm offer." };
  const actor = input.actor || "Desk";
  const next: DeskDeal = {
    ...deal,
    buyerPrice: price,
    status: "firm_interest",
    mattThread: true,
    firmInterestAt: deal.firmInterestAt || now(),
    firmOffer: { status: "review", updatedAt: now(), sentAt: null, sentTo: null, order },
    firmEmail: deal.firmEmail ? { ...deal.firmEmail, body: "" } : deal.firmEmail,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${actor} closed the negotiation at ${deal.currency || "USD"} ${price} / MT and updated the firm offer.`,
      }),
    ],
  };
  const saved = (await save(next))!;
  await syncRfqStatus(saved.requestId, "firm_interest");
  return saved;
}

export async function closeAllOpenDeals(actor: string): Promise<{ closed: string[]; alreadyClosed: string[] }> {
  const deals = await listRecords(DESK_DEALS);
  const closed: string[] = [];
  const alreadyClosed: string[] = [];
  for (const deal of deals) {
    if (deal.status === "closed") {
      alreadyClosed.push(deal.requestId || deal.id);
      continue;
    }
    const result = await closeDeal(deal.id, actor);
    if (!("error" in result)) closed.push(result.requestId || result.id);
  }
  return { closed, alreadyClosed };
}

export async function closeDeal(id: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return deal;
  const next: DeskDeal = {
    ...deal,
    status: "closed",
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${actor || "Desk"} closed ${displayRfqCode(deal.requestId)}. The trade id is kept.`,
      }),
    ],
  };
  const saved = (await save(next))!;
  await syncRfqStatus(saved.requestId, "closed");
  return saved;
}

export async function markPiSent(id: string, to: string, actor: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal?.pi) return { error: "No proforma on this deal yet." };
  const at = now();
  const next: DeskDeal = noteDocSend({
    ...deal,
    pi: { ...deal.pi, status: "sent", updatedAt: at, sentAt: at, sentTo: to },
    messages: [
      ...deal.messages,
      message({ from: "system", channel: "app", text: `${actor || "Desk"} emailed the proforma invoice to ${to}.` }),
    ],
  }, "proforma", "buyer", to, "Proforma invoice", at);
  const saved = (await save(next))!;
  await import("@/lib/trade/admin-alerts")
    .then(({ notifyPiSent }) =>
      notifyPiSent({
        requestId: saved.requestId,
        product: saved.product,
        buyer: saved.buyerName || saved.buyerCompany || saved.buyerPhone,
        to,
        dealId: saved.id,
      }),
    )
    .catch(() => undefined);
  return saved;
}

export async function markWhatsAppSent(dealId: string, messageId: string): Promise<DeskDeal | { error: string }> {
  const deal = await getRecord(DESK_DEALS, dealId);
  if (!deal) return { error: "Deal not found." };
  const next: DeskDeal = {
    ...deal,
    messages: deal.messages.map((msg) => (msg.id === messageId ? { ...msg, outboundStatus: "sent" as const } : msg)),
  };
  return (await save(next))!;
}

async function loadDeal(id: string) {
  const deal = await getRecord(DESK_DEALS, id);
  return deal ?? null;
}

export async function saveIndicationDraft(input: { id: string; offerId: string; marginPct: number | null; marginPerMt?: number | null; text: string; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status !== "waiting_desk") return { error: "The indication has already been sent." };
  const offer = indicationOffer(deal, input.offerId);
  if (!offer) return { error: "Choose a supplier quote." };
  const text = input.text.trim();
  if (!text) return { error: "Write the indication before saving it." };
  const priced = applyMargin(offer.unitPrice, input.marginPct, input.marginPerMt ?? null);
  const edited = editedIndicationPrice(text);
  if ("error" in priced && edited == null) return { error: priced.error };
  const buyerPrice = edited ?? ("error" in priced ? offer.unitPrice : priced.buyerPrice);
  const marginPct = "error" in priced ? deal.marginPct : priced.marginPct;
  const marginPerMt = "error" in priced ? deal.marginPerMt ?? null : priced.marginPerMt;
  const saved = await save({
    ...deal,
    selectedOfferId: offer.id,
    marginPct,
    marginPerMt,
    buyerPrice,
    currency: offer.currency || deal.currency,
    firmOffer: withSelectedBuyerPrice(deal.firmOffer, buyerPrice),
    pi: withSelectedBuyerPrice(deal.pi, buyerPrice),
    salesContract: withSelectedBuyerPrice(deal.salesContract, buyerPrice),
    indicationDraft: { text, savedAt: now(), savedBy: input.actor || "Desk" },
  });
  return saved ?? { error: "Could not save the draft." };
}

export async function setOfferShortlist(input: { id: string; offerId: string; shortlisted: boolean; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status !== "waiting_desk") return { error: "The shortlist is locked once the indication has been sent." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer) return { error: "That quote was not found." };
  if (!input.shortlisted && deal.offers.filter((item) => item.id !== offer.id && item.shortlisted !== false).length === 0) {
    return { error: "Keep at least one supplier on the shortlist." };
  }
  const offers = deal.offers.map((item) => (item.id === offer.id ? { ...item, shortlisted: input.shortlisted } : item));
  const saved = await save({
    ...deal,
    offers,
    selectedOfferId: !input.shortlisted && deal.selectedOfferId === offer.id ? null : deal.selectedOfferId,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${input.actor || "Desk"} ${input.shortlisted ? "added" : "removed"} ${offer.supplierName} ${input.shortlisted ? "to" : "from"} the shortlist.`,
      }),
    ],
  });
  return saved ?? { error: "Could not update the shortlist." };
}

export async function selectSupplierOffer(input: { id: string; offerId: string; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.status === "closed") return { error: "This request is closed." };
  if (deal.firmOffer?.status === "sent") return { error: "The firm offer has been sent, so the supplier stays as chosen." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer) return { error: "That quote was not found." };
  if (offer.shortlisted === false) return { error: "Add this supplier to the shortlist before choosing them." };
  if (deal.selectedOfferId === offer.id) return deal;

  let buyerPrice = deal.buyerPrice;
  let marginPct = deal.marginPct;
  let marginPerMt = deal.marginPerMt;
  if (deal.buyerPlan === "aq_zero") {
    buyerPrice = offer.unitPrice;
    marginPct = 0;
    marginPerMt = null;
  } else if (deal.marginPerMt != null) {
    const priced = applyMargin(offer.unitPrice, null, deal.marginPerMt);
    if ("error" in priced) return { error: priced.error };
    buyerPrice = priced.buyerPrice;
    marginPct = priced.marginPct;
    marginPerMt = priced.marginPerMt;
  } else if (deal.marginPct != null) {
    const priced = applyMargin(offer.unitPrice, deal.marginPct, null);
    if ("error" in priced) return { error: priced.error };
    buyerPrice = priced.buyerPrice;
    marginPct = priced.marginPct;
    marginPerMt = priced.marginPerMt;
  }

  const priceChanged = buyerPrice != null && buyerPrice !== deal.buyerPrice;
  const saved = await save({
    ...deal,
    selectedOfferId: offer.id,
    marginPct,
    marginPerMt,
    buyerPrice,
    currency: offer.currency || deal.currency,
    firmOffer: priceChanged ? (withSelectedBuyerPrice(deal.firmOffer, buyerPrice!) ?? null) : deal.firmOffer,
    pi: priceChanged ? (withSelectedBuyerPrice(deal.pi, buyerPrice!) ?? null) : deal.pi,
    salesContract: priceChanged ? (withSelectedBuyerPrice(deal.salesContract, buyerPrice!) ?? null) : deal.salesContract,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${input.actor || "Desk"} chose ${offer.supplierName} at ${offer.currency} ${offer.unitPrice}/MT.`,
      }),
    ],
  });
  return saved ?? { error: "Could not select that supplier." };
}

export async function setBuyerPlan(input: { id: string; plan: BuyerPlan; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (input.plan !== "aq_one" && input.plan !== "aq_zero" && input.plan !== "aq_analytics") return { error: "Choose AQ ONE, AQ Zero or AQ Flow." };
  const label = input.plan === "aq_one" ? "AQ ONE" : input.plan === "aq_zero" ? "AQ Zero" : "AQ Flow";
  const saved = await save({
    ...deal,
    buyerPlan: input.plan,
    messages: [...deal.messages, message({ from: "system", channel: "app", text: `${input.actor || "Desk"} set the buyer plan to ${label}.` })],
  });
  if (!saved) return { error: "Could not save the buyer plan." };
  try {
    const { getTradeRfqByCode, patchTradeRfq } = await import("@/lib/trade/store");
    const rfq = await getTradeRfqByCode(saved.requestId);
    const rfqId = typeof rfq?.id === "string" ? rfq.id : "";
    if (rfqId) {
      const extras = rfq?.extras && typeof rfq.extras === "object" && !Array.isArray(rfq.extras) ? (rfq.extras as Record<string, unknown>) : {};
      await patchTradeRfq(rfqId, { extras: { ...extras, buyer_plan: input.plan } });
    }
  } catch {
    // The deal keeps the plan even when the trade book row cannot be updated.
  }
  return saved;
}

export async function continueWithoutIndication(input: { id: string; offerId: string; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  if (deal.buyerPlan !== "aq_zero") return { error: "Only an AQ Zero buyer skips the indication." };
  if (deal.status !== "waiting_desk") return { error: "This request has already moved on." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer || offer.shortlisted === false) return { error: "Choose a shortlisted supplier." };
  const saved = await save({
    ...deal,
    status: "negotiating",
    selectedOfferId: offer.id,
    marginPct: 0,
    buyerPrice: offer.unitPrice,
    currency: offer.currency || deal.currency,
    messages: [
      ...deal.messages,
      message({
        from: "system",
        channel: "app",
        text: `${input.actor || "Desk"} continued ${offer.supplierName} for AQ Zero with no margin and no indication. Buyer price ${offer.currency} ${offer.unitPrice}/MT.`,
      }),
    ],
  });
  return saved ?? { error: "Could not continue this request." };
}

export async function messageSupplier(input: { id: string; offerId: string; channel: OfferChannel; text: string; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer) return { error: "That quote was not found." };
  const text = input.text.trim();
  if (!text) return { error: "Write a message first." };
  if (input.channel !== "email" && input.channel !== "wechat" && input.channel !== "whatsapp") return { error: "Choose email, WeChat or WhatsApp." };
  const { supplierMessageBlock } = await import("@/lib/whatsapp/supplier-channel");
  const blocked = supplierMessageBlock({
    text,
    buyerCompany: deal.buyerCompany,
    buyerContact: deal.buyerName,
    buyerEmail: deal.buyerEmail,
    buyerPrice: deal.buyerPrice ?? null,
    margin: deal.marginPerMt ?? null,
  });
  if (blocked) return { error: blocked };
  let delivery = "Saved on the trade.";
  if (input.channel === "email") {
    const to = offer.supplierEmail?.trim() || "";
    if (!to.includes("@")) return { error: "This supplier has no email on the quote." };
    const { sendEmail } = await import("@/lib/mailer");
    const { getDeskSettings } = await import("@/lib/desk-settings/store");
    const settings = await getDeskSettings();
    const { supplierReplyDelivery } = await import("@/lib/desk-hitl/supplier-email");
    const mailed = await sendEmail(
      {
        kind: "supplier-message",
        to,
        subject: `${displayRfqCode(deal.requestId)} | ${deal.product} | ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}`,
        text,
        html: `<p>${text.replace(/\n/g, "<br/>")}</p><p>Inquiry ${displayRfqCode(deal.requestId)}</p>`,
      },
      supplierReplyDelivery(settings.delivery),
    );
    if (mailed.status !== "sent") return { error: mailed.error || "The email was not sent." };
    delivery = `Emailed to ${to}.`;
  } else if (input.channel === "wechat") {
    const openid = offer.wechatOpenId?.trim() || "";
    if (!openid) return { error: "This supplier has no WeChat id on the quote." };
    const { sendWechatText } = await import("@/lib/wechat/send");
    const sent = await sendWechatText(openid, text);
    if (!sent.ok) return { error: sent.error || "WeChat did not accept the message." };
    delivery = "Sent on WeChat.";
  } else {
    const { listTradeSuppliers, logTradeMessage } = await import("@/lib/trade/store");
    const { sendWhatsAppText } = await import("@/lib/whatsapp/send");
    const email = offer.supplierEmail?.trim().toLowerCase() || "";
    const openid = offer.wechatOpenId?.trim() || "";
    const suppliers = await listTradeSuppliers().catch(() => []);
    const supplier = suppliers.find((item) => (email && item.email.trim().toLowerCase() === email) || (openid && item.wechatOpenid === openid));
    const { whatsappRoutable, onboardingOf } = await import("@/lib/whatsapp/supplier-channel");
    const onboarding = onboardingOf(supplier?.whatsappOnboarding, supplier?.whatsappE164 || "");
    const gate = whatsappRoutable({ approved: supplier?.matchStatus === "active", onboarding });
    if (!gate.ok) return { error: gate.reason };
    const phone = onboarding.number || supplier?.whatsappE164?.trim() || "";
    if (!phone) return { error: "This supplier has no WhatsApp number on file." };
    const sent = await sendWhatsAppText(phone, text);
    if (!sent.ok) return { error: sent.error || "WhatsApp did not accept the message. The composed message is still here." };
    await logTradeMessage({
      direction: "out",
      channel: "whatsapp",
      supplierId: supplier?.id,
      toAddress: phone,
      body: text,
      payload: { source: "desk", dealId: deal.id, offerId: offer.id },
    });
    delivery = "Sent on WhatsApp.";
  }
  const supplierNote = { id: idOf("sup"), at: now(), from: "desk" as const, channel: input.channel, text, actor: input.actor || "Desk" };
  const offers = deal.offers.map((item) => (item.id === offer.id ? { ...item, channel: input.channel, messages: [...(item.messages ?? []), supplierNote] } : item));
  const saved = await save({
    ...deal,
    offers,
    messages: [
      ...deal.messages,
      message({ from: "desk", channel: input.channel === "wechat" ? "app" : input.channel, text: `To ${offer.supplierName}: ${text}` }),
      message({ from: "system", channel: "app", text: delivery }),
    ],
    sends: [...(deal.sends ?? []), { id: idOf("send"), at: now(), actor: input.actor || "Desk", channel: input.channel, to: offer.supplierName, subject: deal.requestId, body: text }],
  });
  return saved ?? { error: "Could not save the supplier message." };
}

export async function markSupplierDocument(input: {
  id: string;
  offerId: string;
  kind: "coa" | "tds" | "photos" | "firmOffer";
  filename: string;
  href: string;
  actor: string;
}) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer) return { error: "That quote was not found." };
  const filename = input.filename.trim();
  if (!filename) return { error: "Name the document." };
  const doc: SupplierDoc = { filename, href: input.href.trim(), receivedAt: now() };
  const documents = { ...(offer.documents ?? {}) };
  if (input.kind === "photos") documents.photos = [...(documents.photos ?? []), doc];
  else documents[input.kind] = doc;
  const offers = deal.offers.map((item) => (item.id === offer.id ? { ...item, documents } : item));
  const saved = await save({
    ...deal,
    offers,
    messages: [...deal.messages, message({ from: "system", channel: "app", text: `${input.actor || "Desk"} marked ${filename} received from ${offer.supplierName}.` })],
  });
  return saved ?? { error: "Could not save the document." };
}

export async function saveFirmEmail(input: { id: string; subject: string; note: string; body?: string; actor: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const subject = input.subject.trim();
  if (!subject) return { error: "Write a subject. It should keep the inquiry ID." };
  const saved = await save({
    ...deal,
    firmEmail: {
      subject,
      note: input.note.trim(),
      body: input.body?.trim() || deal.firmEmail?.body || "",
      savedAt: now(),
      savedBy: input.actor || "Desk",
    },
  });
  return saved ?? { error: "Could not save the email draft." };
}

export async function saveDeskFollowUp(input: { id: string; followUp: DeskFollowUp; note?: string; actor?: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const saved = await save({
    ...deal,
    followUp: input.followUp,
    messages: input.note
      ? [...deal.messages, message({ from: "system", channel: "email", text: `${input.actor || "Desk"} ${input.note}` })]
      : deal.messages,
  });
  return saved ?? { error: "Could not save the shipment update." };
}

export async function noteQualitySentToBuyer(id: string, actor: string, to: string, labels: string[], subject: string, body: string) {
  const deal = await loadDeal(id);
  if (!deal) return { error: "That shortlist was not found." };
  const who = actor || "Desk";
  const saved = await save({
    ...deal,
    sends: [...(deal.sends ?? []), { id: idOf("send"), at: now(), actor: who, channel: "email", to, subject, body }],
    messages: [...deal.messages, message({ from: "system", channel: "email", text: `${who} emailed ${labels.join(", ")} to ${to}.` })],
  });
  return saved ?? { error: "Could not record the send." };
}

export async function recordDealSend(input: { id: string; actor: string; channel: string; to: string; subject: string; body: string }) {
  const deal = await loadDeal(input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const saved = await save({
    ...deal,
    sends: [...(deal.sends ?? []), { id: idOf("send"), at: now(), actor: input.actor, channel: input.channel, to: input.to, subject: input.subject, body: input.body }],
  });
  return saved ?? { error: "Could not record the send." };
}
