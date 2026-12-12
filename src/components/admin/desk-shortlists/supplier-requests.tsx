"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteProductPhotoAction, emailSupplierRequestAction, reviseCertificateAction, sendQualityToBuyerAction } from "@/app/admin/(console)/desk/actions";
import { answerFor, DOCX_MIME, fieldValue, fileHref, firmOfferGaps, formPath, missingLabels, SLOT_LABEL, SLOT_TEMPLATE, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { COA_TEMPLATE_FIELDS, TDS_TEMPLATE_FIELDS, templateCoverage } from "@/lib/trade-execution/certificate-template";
import { rebrandSwaps } from "@/lib/trade-execution/rebrand";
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
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>The firm offer is a separate email and a separate form.</p>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid var(--ds-line-soft, #e6ebe8)" }}>
          <span>Firm offer</span>
          <strong>{statusOf(offer, "firm_offer", Boolean(firm))}</strong>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" disabled={pending || Boolean(firm)} onClick={() => send("firm_offer")} style={btn}>
            {firm ? "Firm offer form emailed" : "Email firm offer form"}
          </button>
          {firm && !firmBack ? (
            <button type="button" disabled={pending} onClick={() => send("firm_offer", true)} style={btn}>
              Send again
            </button>
          ) : null}
          {firm ? (
            <button type="button" disabled={pending} onClick={() => copy(firm.token)} style={btn}>
              Copy firm offer link
            </button>
          ) : null}
        </div>
        {firm?.round === 2 ? <p style={{ margin: "8px 0 0", fontSize: 13 }}>The same firm-offer link was sent again. The next upload appears on Trade execution.</p> : null}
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
  const branded = slot === "coa" || slot === "tds" ? `${href}?brand=aquifert` : "";
  const gaps = slot === "firm_offer" ? firmOfferGaps(deal, answer) : missingLabels(slot, answer);
  const template = SLOT_TEMPLATE[slot];
  return (
    <section>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{SLOT_LABEL[slot]}</h3>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#5c6b73" }}>
        {where}
        {answer.destination === "trade_execution" ? <a href={`/admin/desk/${deal.id}?stage=execution`} style={{ marginLeft: 8 }}>Open Trade execution</a> : null}
      </p>
      {branded && (slot === "coa" || slot === "tds") ? (
        <div style={{ display: "grid", gap: 16 }}>
          <DocumentCheck slot={slot} answer={answer} supplierName={offer.supplierName} supplierEmail={offer.supplierEmail} />
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", alignItems: "stretch" }}>
            <div>
              <p style={eyebrow}>Supplier original</p>
              <DocumentView href={href} answer={answer} height={PREVIEW_HEIGHT} />
            </div>
            <div>
              <p style={{ ...eyebrow, color: "#0E5B45" }}>Aquifert copy</p>
              <iframe title="Aquifert copy" src={`${branded}&v=7`} style={{ width: "100%", height: PREVIEW_HEIGHT, border: "1px solid #9FC9AE", borderRadius: 12, background: "#fff" }} />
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

function PhotoStrip({ title, note, photos, dealId, offerId }: { title: string; note: string; photos: { filename: string; href: string; receivedAt?: string; fileId?: string }[]; dealId: string; offerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [gone, setGone] = useState<string[]>([]);
  const [openHref, setOpenHref] = useState<string | null>(null);
  const [confirmHref, setConfirmHref] = useState<string | null>(null);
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
  const deleteButton = (photo: { filename: string; href: string; fileId?: string }) => {
    const confirming = confirmHref === photo.href;
    return (
      <button
        type="button"
        aria-label={confirming ? `Confirm delete ${photo.filename}` : `Delete ${photo.filename}`}
        disabled={pending}
        onClick={() => (confirming ? remove(photo) : setConfirmHref(photo.href))}
        style={{ ...btn, borderColor: "#9b2c2c", background: confirming ? "#9b2c2c" : "#fff", color: confirming ? "#fff" : "#9b2c2c" }}
      >
        {confirming ? "Confirm delete" : "Delete photo"}
      </button>
    );
  };
  return (
    <section>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{title}</h3>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#5c6b73" }}>{note} · {visible.length} photo{visible.length === 1 ? "" : "s"} · Click a photo to view it. Delete photo removes it from this trade.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {visible.map((item) => (
          <div key={item.href} style={{ width: 112 }}>
            <button type="button" aria-label={`View ${item.filename}`} aria-pressed={item.href === openHref} onClick={() => { setConfirmHref(null); setOpenHref(item.href); }} style={{ padding: 0, width: 88, height: 88, borderRadius: 10, overflow: "hidden", border: item.href === openHref ? "2px solid #0E5B45" : "1px solid #e4e2d9", background: "#fff", cursor: "pointer" }}>
              <img src={item.href} alt="" style={{ display: "block", width: 88, height: 88, objectFit: "cover" }} />
            </button>
            <div style={{ marginTop: 6 }}>{deleteButton(item)}</div>
          </div>
        ))}
      </div>
      {open ? (
        <figure style={{ margin: "12px 0 0" }}>
          <img src={open.href} alt={open.filename} style={{ display: "block", width: "min(100%, 480px)", maxHeight: 420, objectFit: "contain", borderRadius: 12, border: "1px solid #e4e2d9", background: "#f7f6f2" }} />
          <figcaption style={{ marginTop: 6, fontSize: 13, color: "#5c6b73" }}>{open.filename}</figcaption>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}>
            {deleteButton(open)}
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

function removedLines(answer: SupplierAnswer, supplierName: string, supplierEmail?: string) {
  const report = answer.fields.map((field) => field.value).join("\n");
  const swaps = rebrandSwaps(report, { name: supplierName, email: supplierEmail });
  return [
    ...(answer.review?.removed ?? []).map((line) => ({ removed: line.removed, replacement: line.replacement })),
    ...swaps.map((swap) => ({ removed: swap.removed, replacement: swap.replacement })),
  ].filter((line, index, all) => all.findIndex((item) => item.removed === line.removed) === index && !/^\d{6,10}$/.test(line.removed.trim()));
}

const PRODUCT_LABELS = ["Commodity", "Origin", "Formula", "Molecular weight", "HS code", "CAS number", "EC number", "Shelf life", "Properties", "Format", "Batch number", "Sampling date", "Report number", "Testing completed", "Issue date"];
const ANALYSIS_LABELS = ["Specification", "Physical", "Results", "Remarks"];

function pipeRows(value: string) {
  const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
  const parsed = lines.map((line) => line.split("|").map((part) => part.trim()));
  if (!parsed.length || parsed.some((parts) => parts.length < 2)) return null;
  return parsed;
}

function removalKind(text: string) {
  if (/embedded image/i.test(text)) return "Image";
  if (/@/.test(text)) return "Email";
  if (/(?:\+\d|\b[TM]:)/i.test(text)) return "Phone";
  if (/disclaimer/i.test(text)) return "Disclaimer";
  if (/https?:\/\/|www\./i.test(text)) return "Website";
  if (/hong\s?kong|tower|street|road|floor|\broom\b/i.test(text)) return "Address";
  return "Supplier text";
}

function DocumentCheck({ slot, answer, supplierName, supplierEmail }: { slot: "coa" | "tds"; answer: SupplierAnswer; supplierName: string; supplierEmail?: string }) {
  const rows = templateCoverage(slot, answer.fields);
  const missing = rows.filter((row) => row.state === "missing");
  const present = rows.filter((row) => row.state !== "missing");
  const product = present.filter((row) => PRODUCT_LABELS.includes(row.label));
  const analysis = present.filter((row) => ANALYSIS_LABELS.includes(row.label));
  const handling = present.filter((row) => !PRODUCT_LABELS.includes(row.label) && !ANALYSIS_LABELS.includes(row.label));
  const removed = removedLines(answer, supplierName, supplierEmail);
  return (
    <section style={{ ...paper, minHeight: 0, display: "grid", gap: 18 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <p style={{ ...eyebrow, margin: 0 }}>Document check</p>
        <p style={{ margin: 0, fontSize: 13, color: "#5c6b73" }}>
          {present.length} on the Aquifert copy · {missing.length} not in the supplier file
        </p>
      </div>

      {product.length ? (
        <div>
          <p style={eyebrow}>Product</p>
          <dl style={factGrid}>
            {product.map((row) => (
              <div key={row.label} style={{ ...fact, gridColumn: row.value.length > 80 || row.value.includes("\n") ? "1 / -1" : undefined }}>
                <dt style={dt}>{row.label}</dt>
                <dd style={factValue}>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {analysis.length ? (
        <div style={{ display: "grid", gap: 14 }}>
          <p style={{ ...eyebrow, margin: 0 }}>Analysis</p>
          {analysis.map((row) => <AnalysisBlock key={row.label} label={row.label} value={row.value} />)}
        </div>
      ) : null}

      {handling.length ? (
        <div>
          <p style={eyebrow}>Handling and wording</p>
          <div style={{ display: "grid", gap: 10 }}>
            {handling.map((row) => (
              <div key={row.label}>
                <p style={{ margin: "0 0 2px", fontSize: 11, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: row.state === "template" ? "#0E5B45" : "#5c6b73" }}>{row.label}</p>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.45 }}>{row.value}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <p style={eyebrow}>Not in the supplier file</p>
        {missing.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "#5c6b73" }}>The supplier file covers the template.</p> : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {missing.map((row) => (
              <span key={row.label} style={chip}>{row.label}</span>
            ))}
          </div>
        )}
      </div>

      <div>
        <p style={eyebrow}>Taken off the supplier file</p>
        {removed.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "#5c6b73" }}>No supplier name, phone, email, address or other identifying text was read from this file.</p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {removed.map((line) => (
              <article key={line.removed} style={removalCard}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#8A4B2F" }}>{removalKind(line.removed)}</p>
                <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.45 }}>{line.removed}</p>
                <p style={{ margin: "8px 0 0", whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.45, color: line.replacement ? "#0E5B45" : "#5c6b73" }}>
                  {line.replacement ? `On the Aquifert copy: ${line.replacement}` : "Left off the Aquifert copy."}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AnalysisBlock({ label, value }: { label: string; value: string }) {
  const table = pipeRows(value);
  const width = table ? Math.min(5, Math.max(...table.map((parts) => parts.length))) : 0;
  const headings = ["Item", "Unit", "Standard", "Result", "Method"].slice(0, width);
  return (
    <div>
      <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700 }}>{label}</p>
      {table ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr>
                {headings.map((heading) => (
                  <th key={heading} style={th}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((parts, rowIndex) => (
                <tr key={`${parts[0]}-${rowIndex}`}>
                  {headings.map((heading, index) => (
                    <td key={`${heading}-${rowIndex}`} style={tdCell}>{parts[index] || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.45 }}>{value}</p>}
    </div>
  );
}

function CertificateEdit({ deal, slot, answer }: { deal: DeskDeal; slot: "coa" | "tds"; answer: SupplierAnswer }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState(() => savedFields(deal, slot, answer));
  if (!editing) {
    const filled = fields.filter((field) => field.value.trim());
    return (
      <div style={{ ...paper, minHeight: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: filled.length ? 12 : 0 }}>
          <p style={{ ...eyebrow, color: "#0E5B45", margin: 0 }}>Aquifert copy</p>
          <button type="button" style={btn} onClick={() => { setFields(savedFields(deal, slot, answer)); setEditing(true); }}>Edit Aquifert copy</button>
        </div>
        {filled.length ? (
          <dl style={{ margin: 0, display: "grid", gap: 8 }}>
            {filled.map((field) => (
              <div key={field.label} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 180px) 1fr", gap: 8 }}>
                <dt style={dt}>{field.label}</dt>
                <dd style={{ margin: 0, whiteSpace: "pre-wrap" }}>{field.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p style={{ margin: 0, fontSize: 13, color: "#5c6b73" }}>No values saved on the Aquifert copy yet.</p>
        )}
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
const factGrid: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, margin: 0 };
const fact: CSSProperties = { margin: 0 };
const factValue: CSSProperties = { margin: "2px 0 0", fontSize: 14, lineHeight: 1.4, whiteSpace: "pre-wrap" };
const chip: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 28, padding: "0 10px", borderRadius: 999, background: "#F8EFE6", border: "1px solid #E4CDB8", fontSize: 12, fontWeight: 700, color: "#6B3E24" };
const removalCard: CSSProperties = { padding: "10px 12px", borderRadius: 10, background: "#FBF7F3", border: "1px solid #E4CDB8" };
const th: CSSProperties = { textAlign: "left", fontSize: 11, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#5c6b73", padding: "6px 8px", borderBottom: "1px solid #e4e2d9" };
const tdCell: CSSProperties = { padding: "7px 8px", borderBottom: "1px solid #f0eee8", verticalAlign: "top" };
