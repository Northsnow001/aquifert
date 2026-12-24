import { notFound } from "next/navigation";
import { approveDraft, correctThreadField, rejectDraft, replyOnThread, retryThreadSend, setThreadHandling } from "@/app/admin/(console)/desk/email/actions";
import { SendEnquiryRfq } from "@/components/admin/desk-inquiries/send-enquiry-rfq";
import { PendingButton } from "@/components/admin/form-controls";
import { Card, CardHeader, PageHeader, btnGhost, btnPrimary, input, textarea } from "@/components/admin/ui";
import { extractEnquiryFields } from "@/lib/email-enquiries/draft-reply";
import { enquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";
import { readEmailBook } from "@/lib/email-enquiries/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FIELDS = [
  ["product", "Product"],
  ["specification", "Specification"],
  ["quantity", "Quantity"],
  ["packing", "Packing"],
  ["dischargePort", "Discharge port"],
  ["destination", "Destination"],
  ["incoterm", "Incoterm"],
  ["shipment", "Shipment"],
] as const;

export default async function EmailThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await readEmailBook();
  const thread = book.threads.find((item) => item.id === id);
  if (!thread) notFound();
  const messages = book.messages.filter((item) => item.threadId === thread.id);
  const drafts = book.drafts.filter((item) => item.threadId === thread.id && (item.state === "pending_approval" || item.state === "draft"));
  const audits = book.audits.filter((item) => item.entity === thread.id).slice(-12).reverse();
  const latestIn = [...messages].reverse().find((message) => message.direction === "in");
  const guessed = extractEnquiryFields(`${thread.subject}\n${latestIn?.text ?? ""}`);
  const filled = enquiryRfqFields(thread, `${thread.subject}\n${latestIn?.text ?? ""}`);
  const fieldValue = (name: (typeof FIELDS)[number][0]) => {
    if (name === "product" || name === "specification") return filled[name];
    const stored = thread.fields[name];
    if (stored?.source === "corrected") return stored.value;
    return stored?.value || guessed[name]?.value || (name === "dischargePort" ? thread.fields.destination?.value || guessed.destination?.value || "" : "");
  };
  const reviewFields = {
    product: fieldValue("product"),
    specification: fieldValue("specification"),
    quantity: fieldValue("quantity"),
    packing: fieldValue("packing"),
    dischargePort: fieldValue("dischargePort"),
    destination: fieldValue("destination"),
    incoterm: fieldValue("incoterm"),
    shipment: fieldValue("shipment"),
  };
  return (
    <>
      <PageHeader
        title={thread.subject}
        description={`${thread.reference} · ${thread.buyerEmail} · ${thread.handlingMode} · ${thread.status.replaceAll("_", " ")}${thread.enquiryRef ? ` · ${thread.enquiryRef}` : ""}`}
        crumbs={[{ href: "/admin/desk/email", label: "Email enquiries" }]}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Conversation" meta="Remote images are removed. The text below is what was stored." />
            <ol className="space-y-4 px-5 py-4">
              {messages.map((message) => (
                <li key={message.id} className="text-[13.5px] leading-relaxed">
                  <p className="text-[12px] text-dim">
                    {message.direction === "in" ? message.from : message.actor} · {message.authorship} · {message.delivery}
                    {message.failure ? ` · ${message.failure}` : ""}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-ink">{message.text}</p>
                  {message.attachments?.length ? <p className="mt-1 text-[12px] text-dim">Files: {message.attachments.join(", ")}. They are not published on the site.</p> : null}
                  {message.delivery === "failed" ? (
                    <form action={retryThreadSend} className="mt-2">
                      <input type="hidden" name="threadId" value={thread.id} />
                      <input type="hidden" name="messageId" value={message.id} />
                      <PendingButton className={btnGhost} type="submit" pendingLabel="Retrying…">Retry send</PendingButton>
                    </form>
                  ) : null}
                </li>
              ))}
            </ol>
          </Card>
          {drafts.map((draft) => (
            <Card key={draft.id}>
              <CardHeader title="Waiting for approval" meta={book.stage === "shadow" ? "Shadow mode is on. Approving this keeps it here and does not send it." : draft.reason === "commercial" ? "This draft mentions a price or a commercial term." : "Nothing is sent until you approve it."} />
              <form action={approveDraft} className="space-y-3 px-5 py-4">
                <input type="hidden" name="threadId" value={thread.id} />
                <input type="hidden" name="draftId" value={draft.id} />
                <textarea name="text" defaultValue={draft.text} rows={8} className={textarea} />
                <div className="flex gap-2">
                  <PendingButton className={btnPrimary} type="submit" pendingLabel={book.stage === "shadow" ? "Approving…" : "Sending…"}>{book.stage === "shadow" ? "Approve draft" : "Approve and send"}</PendingButton>
                </div>
              </form>
              <form action={rejectDraft} className="flex gap-2 px-5 pb-4">
                <input type="hidden" name="threadId" value={thread.id} />
                <input type="hidden" name="draftId" value={draft.id} />
                <input name="reason" placeholder="Why this stays unsent" className={input} />
                <PendingButton className={btnGhost} type="submit" pendingLabel="Rejecting…">Reject</PendingButton>
              </form>
            </Card>
          ))}
          <Card>
            <CardHeader title="Reply yourself" meta={book.stage === "shadow" ? "Shadow mode is on. This reply is stored on the thread and is not emailed." : "A human reply is sent once. The buyer can write back to the enquiry mailbox."} />
            <form action={replyOnThread} className="space-y-3 px-5 py-4">
              <input type="hidden" name="threadId" value={thread.id} />
              <input name="subject" defaultValue={`Re: ${thread.subject}`} className={input} />
              <textarea name="text" rows={5} required className={textarea} placeholder="Write the reply" />
              <PendingButton className={btnPrimary} type="submit" pendingLabel={book.stage === "shadow" ? "Saving…" : "Sending…"}>{book.stage === "shadow" ? "Save reply" : "Send reply"}</PendingButton>
            </form>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Handling" />
            <form action={setThreadHandling} className="flex flex-wrap gap-2 px-5 py-4">
              <input type="hidden" name="threadId" value={thread.id} />
              {(["ai", "human", "paused"] as const).map((mode) => (
                <PendingButton key={mode} className={thread.handlingMode === mode ? btnPrimary : btnGhost} name="mode" value={mode} type="submit" pendingLabel="Saving…">
                  {mode}
                </PendingButton>
              ))}
            </form>
            <div className="px-5 pb-4">
              <SendEnquiryRfq
                threadId={thread.id}
                enquiryRef={thread.enquiryRef}
                rfqNote={thread.rfqNote || ""}
                fields={reviewFields}
                buyerName={thread.buyerName}
                buyerEmail={thread.buyerEmail}
                company={thread.company}
                subject={thread.subject}
                trigger="hand"
              />
              <p className="mt-2 text-[12px] leading-relaxed text-dim">This opens the RFQ for review. Approving files it, emails the buyer the request summary, and asks the suppliers who offer this product.</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Extracted fields" meta="A correction is kept when the same email is read again." />
            <SendEnquiryRfq
              threadId={thread.id}
              enquiryRef={thread.enquiryRef}
              rfqNote={thread.rfqNote || ""}
              fields={reviewFields}
              buyerName={thread.buyerName}
              buyerEmail={thread.buyerEmail}
              company={thread.company}
              subject={thread.subject}
            />
            <div className="space-y-3 px-5 py-4">
              {FIELDS.map(([name, label]) => (
                <form key={name} action={correctThreadField} className="space-y-1">
                  <input type="hidden" name="threadId" value={thread.id} />
                  <input type="hidden" name="name" value={name} />
                  <label className="text-[12px] text-dim" htmlFor={`${thread.id}-${name}`}>{label}{thread.fields[name]?.source === "corrected" ? " · corrected" : ""}</label>
                  <div className="flex gap-2">
                    <input id={`${thread.id}-${name}`} name="value" defaultValue={fieldValue(name)} className={input} />
                    <PendingButton className={btnGhost} type="submit" pendingLabel="Saving…">Save</PendingButton>
                  </div>
                </form>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title="Activity" />
            <ul className="space-y-2 px-5 py-4 text-[12.5px] text-mid">
              {audits.length === 0 ? <li>No activity yet.</li> : audits.map((row) => <li key={row.id}>{row.action} · {row.actor}</li>)}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
