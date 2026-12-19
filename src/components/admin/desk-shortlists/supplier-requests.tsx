"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProductPhotoAction, emailSupplierRequestAction, renameProductPhotoAction, reviseCertificateAction, sendQualityToBuyerAction } from "@/app/admin/(console)/desk/actions";
import { CertificateFileActions } from "@/components/admin/document-studio/file-actions";
import { shownFileName } from "@/lib/desk-hitl/photo-name";
import { answerFor, DOCX_MIME, fieldValue, fileHref, firmOfferGaps, formPath, missingLabels, SLOT_LABEL, SLOT_TEMPLATE, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { COA_TEMPLATE_FIELDS, TDS_TEMPLATE_FIELDS } from "@/lib/trade-execution/certificate-template";
import type { DeskDeal, DeskOffer, SupplierAnswer } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";

const QUALITY: QualitySlot[] = ["coa", "tds", "photos"];

function statusOf(offer: DeskOffer, slot: QualitySlot | "firm_offer", asked: boolean) {
  if (answerFor(offer, slot) || (slot !== "firm_offer" && slot !== "photos" && offer.documents?.[slot]) || (slot === "photos" && offer.documents?.photos?.length) || (slot === "firm_offer" && offer.documents?.firmOffer)) {
    return "Received";
  }
  return asked ? "Requested" : "Missing";
}

export function SupplierRequests({ deal, offer }: { deal: DeskDeal; offer: DeskOffer }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState(offer.supplierEmail || "");
  const quality = offer.qualityRequest;
  const firm = offer.firmOfferRequest;
  const qualityBack = QUALITY.filter((slot) => answerFor(offer, slot));
  const firmBack = Boolean(answerFor(offer, "firm_offer"));
  const address = email.trim();
  const sendBuyer = (slots: Array<"coa" | "tds" | "photos">) => {
    start(async () => {
      const result = await sendQualityToBuyerAction({ id: deal.id, offerId: offer.id, slots });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  const send = (kind: "quality" | "firm_offer", again = false) => {
    if (!address.includes("@") || address.startsWith("@") || address.endsWith("@")) {
      toast.error("Enter the full supplier email, then send.");
      return;
    }
    start(async () => {
      const result = await emailSupplierRequestAction({ id: deal.id, offerId: offer.id, kind, again, email: address });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  const copy = (token: string) => {
    const url = `${window.location.origin}${formPath(token)}`;
    void navigator.clipboard.writeText(url).then(
      () => toast.success("Form link copied."),
      () => toast.error("Could not copy the link."),
    );
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        {qualityBack.length ? (
          <div style={{ marginBottom: 10 }}>
            <button type="button" disabled={pending} onClick={() => sendBuyer(["coa", "tds", "photos"])} style={btn}>
              Send all to buyer
            </button>
            {qualityBack.length < 3 ? <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>This sends COA, TDS and product photos together. Use Send to buyer on a single file until all three are back.</p> : null}
          </div>
        ) : null}
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>COA, TDS and product photos go in one email. The supplier uploads each one on the form.</p>
        <label style={{ display: "grid", gap: 4, maxWidth: 360, fontSize: 13, fontWeight: 700 }}>
          Supplier email
          <input type="text" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@mill.com" style={{ fontWeight: 500, minHeight: 36, borderRadius: 8, border: "1px solid #d7dde3", padding: "0 10px" }} />
        </label>
        <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0 }}>
          {QUALITY.map((slot) => (
            <li key={slot} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "8px 0", borderTop: "1px solid var(--ds-line-soft, #e6ebe8)" }}>
              <span>{SLOT_LABEL[slot]}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {answerFor(offer, slot) ? (
                  <button type="button" disabled={pending} onClick={() => sendBuyer([slot])} style={btn}>
                    Send to buyer
                  </button>
                ) : null}
                {answerFor(offer, slot) && (slot === "coa" || slot === "tds") ? <CertificateFileActions dealId={deal.id} offerId={offer.id} slot={slot} compact /> : null}
                <strong>{statusOf(offer, slot, Boolean(quality))}</strong>
              </span>
            </li>
          ))}
        </ul>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          <button type="button" disabled={pending || Boolean(quality)} onClick={() => send("quality")} style={btn}>
            {quality ? "Form emailed" : "Email COA, TDS and photos"}
          </button>
          {quality && qualityBack.length === 0 ? (
            <button type="button" disabled={pending} onClick={() => send("quality", true)} style={btn}>
              Send again
            </button>
          ) : null}
          {quality ? (
            <button type="button" disabled={pending} onClick={() => copy(quality.token)} style={btn}>
              Copy form link
            </button>
          ) : null}
        </div>
        {quality?.round === 2 ? <p style={{ margin: "8px 0 0", fontSize: 13 }}>The same link was sent again. The next upload appears on Trade execution.</p> : null}
      </div>
      <div>
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>The firm offer is a reply on the email thread. The supplier writes the offer in that reply.</p>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid var(--ds-line-soft, #e6ebe8)" }}>
          <span>Firm offer</span>
          <strong>{statusOf(offer, "firm_offer", Boolean(firm))}</strong>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" disabled={pending || Boolean(firm)} onClick={() => send("firm_offer")} style={btn}>
            {firm ? "Firm offer requested" : "Request firm offer"}
          </button>
          {firm && !firmBack ? (
            <button type="button" disabled={pending} onClick={() => send("firm_offer", true)} style={btn}>
              Send again
            </button>
          ) : null}
        </div>
        {firm ? <p style={{ margin: "8px 0 0", fontSize: 13 }}>The supplier reply appears in the messages on this trade. Write back from there.</p> : null}
      </div>
      <SupplierReplyBoard deal={deal} offer={offer} />
    </div>
  );
}

export function SupplierReplyBoard({ deal, offer, onlyExecution = false }: { deal: DeskDeal; offer: DeskOffer | null; onlyExecution?: boolean }) {
  if (!offer) return null;
  const slots: Array<QualitySlot | "firm_offer"> = [...QUALITY, "firm_offer"];
  const rows = slots.flatMap((slot) => {
    const answer = answerFor(offer, slot);
    if (!answer) return [];
    if (onlyExecution && answer.destination !== "trade_execution") return [];
    return [{ slot, answer }];
  });
  if (rows.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: 18 }}>
      {rows.map(({ slot, answer }) => (
        <ReplyColumns key={slot} deal={deal} offer={offer} slot={slot} answer={answer} />
      ))}
    </div>
  );
}

const PREVIEW_HEIGHT = 640;

function copyRevision(answer: SupplierAnswer) {
  const text = answer.fields.map((field) => `${field.label}\n${field.value}`).join("\n");
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(36);
}

function DocumentView({ href, answer, height = 480 }: { href: string; answer: SupplierAnswer; height?: number }) {
  const name = answer.filename.toLowerCase();
  const pdf = answer.contentType === "application/pdf" || name.endsWith(".pdf");
  const image = answer.contentType.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(name);
  const docx = answer.contentType === DOCX_MIME || name.endsWith(".docx");
  if (pdf) {
    return <iframe title={answer.filename} src={href} style={{ width: "100%", height, border: "1px solid #e4e2d9", borderRadius: 12, background: "#fff" }} />;
  }
  if (image) {
    return <img src={href} alt={answer.filename} style={{ display: "block", maxHeight: 420, width: "100%", objectFit: "contain", borderRadius: 12, border: "1px solid #e4e2d9", background: "#fff" }} />;
  }
  return (
    <a href={href} style={{ ...paper, minHeight: 0, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}>
      <span style={{ width: 44, height: 44, borderRadius: 10, background: "#163049", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{docx ? "DOC" : "FILE"}</span>
      <span>
        <strong style={{ display: "block" }}>{answer.filename}</strong>
        <span style={{ fontSize: 13, color: "#5c6b73" }}>{docx ? "Word document" : "Document"} · Open</span>
      </span>
    </a>
  );
}

function ReplyColumns({ deal, offer, slot, answer }: { deal: DeskDeal; offer: DeskOffer; slot: QualitySlot | "firm_offer"; answer: SupplierAnswer }) {
  const href = fileHref(deal.id, offer.id, slot);
  const where = answer.destination === "trade_execution" ? `On Trade execution · ${displayRfqCode(deal.requestId)}` : "On this Trade Negotiation record";
  if (slot === "photos") {
    const photos = offer.documents?.photos?.length ? offer.documents.photos : [{ filename: answer.filename, href, receivedAt: answer.at }];
    return <PhotoStrip title={SLOT_LABEL[slot]} note={where} photos={photos} dealId={deal.id} offerId={offer.id} />;
  }
  const branded = slot === "coa" || slot === "tds" ? `${href}?brand=aquifert&v=${copyRevision(answer)}` : "";
  const gaps = slot === "firm_offer" ? firmOfferGaps(deal, answer) : missingLabels(slot, answer);
  const template = SLOT_TEMPLATE[slot];
  return (
    <section>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{SLOT_LABEL[slot]}</h3>
      {slot === "coa" || slot === "tds" ? (
        <div style={{ margin: "0 0 10px" }}>
          <CertificateFileActions dealId={deal.id} offerId={offer.id} slot={slot} compact />
        </div>
      ) : null}
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#5c6b73" }}>
        {where}
        {answer.destination === "trade_execution" ? <a href={`/admin/desk/${deal.id}?stage=execution`} style={{ marginLeft: 8 }}>Open Trade execution</a> : null}
      </p>
      {branded && (slot === "coa" || slot === "tds") ? (
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", alignItems: "stretch" }}>
            <div>
              <p style={eyebrow}>Supplier original</p>
              <DocumentView href={href} answer={answer} height={PREVIEW_HEIGHT} />
            </div>
            <div>
              <p style={{ ...eyebrow, color: "#0E5B45" }}>Aquifert copy</p>
              <iframe key={branded} title="Aquifert copy" src={branded} style={{ width: "100%", height: PREVIEW_HEIGHT, border: "1px solid #9FC9AE", borderRadius: 12, background: "#fff" }} />
            </div>
          </div>
          <CertificateEdit key={`${answer.at}:${answer.fields.map((field) => field.value).join("\n")}`} deal={deal} slot={slot} answer={answer} />
        </div>
      ) : <DocumentView href={href} answer={answer} />}
      {branded ? null : <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginTop: 12 }}>
        <article style={paper}>
          <p style={eyebrow}>Supplier response</p>
          <dl style={{ margin: 0 }}>
            {answer.fields.map((field) => (
              <div key={field.label} style={row}>
                <dt style={dt}>{field.label}</dt>
                <dd style={{ margin: 0 }}>{field.value}</dd>
              </div>
            ))}
          </dl>
          {answer.note ? <p style={{ margin: "10px 0 0", fontSize: 13 }}>{answer.note}</p> : null}
          <p style={{ margin: "12px 0 0" }}>
            <a href={href}>{answer.filename}</a>
          </p>
        </article>
        <article style={{ ...paper, border: "1.5px solid #9FC9AE" }}>
          <p style={{ ...eyebrow, color: "#0E5B45" }}>Template</p>
          <dl style={{ margin: 0 }}>
            {template.map((label) => {
              const value = fieldValue(answer, label);
              return (
                <div key={label} style={{ ...row, background: value ? "transparent" : "#F6F5F1" }}>
                  <dt style={dt}>{label}</dt>
                  <dd style={{ margin: 0 }}>{value || "—"}</dd>
                </div>
              );
            })}
          </dl>
        </article>
        <article style={paper}>
          <p style={eyebrow}>Missing</p>
          {gaps.length === 0 ? <p style={{ margin: 0 }}>Nothing missing. The response covers the template.</p> : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {gaps.map((gap) => <li key={gap}>{gap}</li>)}
            </ul>
          )}
        </article>
      </div>}
    </section>
  );
}

function PhotoStrip({ title, note, photos, dealId, offerId }: { title: string; note: string; photos: { filename: string; displayName?: string; href: string; receivedAt?: string; fileId?: string }[]; dealId: string; offerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [gone, setGone] = useState<string[]>([]);
  const [openHref, setOpenHref] = useState<string | null>(null);
  const [confirmHref, setConfirmHref] = useState<string | null>(null);
  const [rename, setRename] = useState("");
  const visible = photos.filter((item) => !gone.includes(item.href));
  const openIndex = visible.findIndex((item) => item.href === openHref);
  const open = openIndex >= 0 ? visible[openIndex] : null;
  useEffect(() => {
    if (!openHref) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenHref(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openHref]);
  const remove = (photo: { filename: string; href: string; fileId?: string }) => {
    start(async () => {
      const result = await deleteProductPhotoAction({ id: dealId, offerId, fileId: photo.fileId, href: photo.href });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setGone((current) => [...current, photo.href]);
      setConfirmHref(null);
      setOpenHref((current) => (current === photo.href ? null : current));
      toast.success("Photo removed.");
      router.refresh();
    });
  };
  const deleteIcon = (photo: { filename: string; href: string; fileId?: string }, placed: "tile" | "photo") => {
    const confirming = confirmHref === photo.href;
    return (
      <button
        type="button"
        aria-label={confirming ? `Confirm delete ${shownFileName(photo)}` : `Delete ${shownFileName(photo)}`}
        title={confirming ? "Confirm delete" : "Delete photo"}
        disabled={pending}
        onClick={(event) => {
          event.stopPropagation();
          if (confirming) remove(photo);
          else setConfirmHref(photo.href);
        }}
        style={{
          position: "absolute",
          top: placed === "tile" ? 4 : 8,
          right: placed === "tile" ? 4 : 8,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: placed === "tile" ? 28 : 36,
          height: placed === "tile" ? 28 : 36,
          border: 0,
          borderRadius: 999,
          background: confirming ? "#9b2c2c" : "rgba(22, 48, 73, 0.88)",
          color: "#fff",
          cursor: "pointer",
        }}
      >
        <Trash2 size={placed === "tile" ? 14 : 18} aria-hidden />
      </button>
    );
  };
  return (
    <section>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{title}</h3>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#5c6b73" }}>{visible.length} photo{visible.length === 1 ? "" : "s"}. The bin on a photo deletes it. Click the bin again to confirm.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {visible.map((item) => (
          <div key={item.href} style={{ position: "relative", width: 88, height: 88 }}>
            <button type="button" aria-label={`View ${shownFileName(item)}`} aria-pressed={item.href === openHref} onClick={() => { setConfirmHref(null); setOpenHref(item.href); setRename(shownFileName(item)); }} style={{ padding: 0, width: 88, height: 88, borderRadius: 10, overflow: "hidden", border: item.href === openHref ? "2px solid #0E5B45" : "1px solid #e4e2d9", background: "#fff", cursor: "pointer" }}>
              <img src={item.href} alt="" style={{ display: "block", width: 88, height: 88, objectFit: "cover" }} />
            </button>
            {deleteIcon(item, "tile")}
          </div>
        ))}
      </div>
      {open ? (
        <figure style={{ margin: "12px 0 0" }}>
          <div style={{ position: "relative", width: "fit-content", maxWidth: "100%" }}>
            <img src={open.href} alt={open.filename} style={{ display: "block", width: "min(100%, 480px)", maxHeight: 420, objectFit: "contain", borderRadius: 12, border: "1px solid #e4e2d9", background: "#f7f6f2" }} />
            {deleteIcon(open, "photo")}
          </div>
          <figcaption style={{ marginTop: 6, fontSize: 13, color: "#5c6b73" }}>{shownFileName(open)}</figcaption>
          <form
            style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}
            onSubmit={(event) => {
              event.preventDefault();
              start(async () => {
                const result = await renameProductPhotoAction({ id: dealId, offerId, fileId: open.fileId, href: open.href, name: rename });
                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }
                toast.success("Photo renamed.");
                router.refresh();
              });
            }}
          >
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 700 }}>
              Photo name
              <input value={rename} onChange={(event) => setRename(event.target.value)} style={{ fontWeight: 500, minHeight: 36, minWidth: 220, borderRadius: 8, border: "1px solid #d7dde3", padding: "0 10px" }} />
            </label>
            <button type="submit" style={btn} disabled={pending || !rename.trim()}>Save name</button>
          </form>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}>
            <button type="button" style={btn} disabled={openIndex <= 0} onClick={() => { setConfirmHref(null); setOpenHref(visible[openIndex - 1]?.href ?? null); }}>Previous</button>
            <span style={{ fontSize: 13, color: "#5c6b73" }}>Page {openIndex + 1} of {visible.length}</span>
            <button type="button" style={btn} disabled={openIndex >= visible.length - 1} onClick={() => { setConfirmHref(null); setOpenHref(visible[openIndex + 1]?.href ?? null); }}>Next</button>
            <button type="button" style={btn} onClick={() => setOpenHref(null)}>Close</button>
          </div>
        </figure>
      ) : null}
    </section>
  );
}

function savedFields(deal: DeskDeal, slot: "coa" | "tds", answer: SupplierAnswer) {
  const templated = answer.fields.some((field) => field.label === "Commodity");
  const labels: string[] = templated ? [...(slot === "coa" ? COA_TEMPLATE_FIELDS : TDS_TEMPLATE_FIELDS)] : [...SLOT_TEMPLATE[slot]];
  for (const field of answer.fields) if (!labels.includes(field.label)) labels.push(field.label);
  return labels.map((label) => ({
    label,
    value: fieldValue(answer, label) || (!templated && label === "Product" ? deal.product : ""),
  }));
}

function CertificateEdit({ deal, slot, answer }: { deal: DeskDeal; slot: "coa" | "tds"; answer: SupplierAnswer }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState(() => savedFields(deal, slot, answer));
  if (!editing) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="button" style={btn} onClick={() => { setFields(savedFields(deal, slot, answer)); setEditing(true); }}>Edit Aquifert copy</button>
      </div>
    );
  }
  return (
    <form
      style={{ display: "grid", gap: 10, padding: 14, border: "1px solid #9FC9AE", borderRadius: 12, background: "#fff" }}
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await reviseCertificateAction({ id: deal.id, slot, fields });
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success("Aquifert copy updated.");
          setEditing(false);
          router.refresh();
        });
      }}
    >
      <p style={{ ...eyebrow, color: "#0E5B45" }}>Edit the Aquifert copy</p>
      <p style={{ margin: 0, fontSize: 13, color: "#5c6b73" }}>These fields are what the buyer receives. The supplier file on the left stays as uploaded.</p>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {fields.map((field, index) => {
          const long = /results|composition|specification|properties|application/i.test(field.label) || field.value.length > 80;
          return (
            <label key={field.label} style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700, gridColumn: long ? "1 / -1" : undefined }}>
              {field.label}
              {long ? (
                <textarea value={field.value} rows={6} onChange={(event) => setFields((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item))} style={{ fontWeight: 500, border: "1px solid #d7dde3", borderRadius: 8, padding: 8 }} />
              ) : (
                <input value={field.value} onChange={(event) => setFields((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item))} style={{ minHeight: 36, fontWeight: 500, border: "1px solid #d7dde3", borderRadius: 8, padding: "0 8px" }} />
              )}
            </label>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" style={btn} disabled={pending}>{pending ? "Saving…" : "Save Aquifert copy"}</button>
        <button type="button" style={btn} disabled={pending} onClick={() => { setFields(savedFields(deal, slot, answer)); setEditing(false); }}>Cancel</button>
      </div>
    </form>
  );
}

const btn: CSSProperties = { minHeight: 36, borderRadius: 8, border: "1px solid #d7dde3", background: "#fff", padding: "0 12px", fontWeight: 700, cursor: "pointer" };
const paper: CSSProperties = { background: "#fff", border: "1px solid #e4e2d9", borderRadius: 12, padding: 14, minHeight: 180 };
const eyebrow: CSSProperties = { margin: "0 0 8px", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#5c6b73" };
const row: CSSProperties = { display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, padding: "3px 0" };
const dt: CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#5c6b73" };
