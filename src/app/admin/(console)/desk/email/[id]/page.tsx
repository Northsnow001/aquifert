import { notFound } from "next/navigation";
import { approveDraft, correctThreadField, handThreadOver, rejectDraft, replyOnThread, retryThreadSend, setThreadHandling } from "@/app/admin/(console)/desk/email/actions";
import { Card, CardHeader, PageHeader, btnGhost, btnPrimary, input, textarea } from "@/components/admin/ui";
import { readEmailBook } from "@/lib/email-enquiries/store";

export const dynamic = "force-dynamic";

const FIELDS = ["product", "quantity", "packing", "destination", "incoterm", "shipment"] as const;

export default async function EmailThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await readEmailBook();
  const thread = book.threads.find((item) => item.id === id);
  if (!thread) notFound();
  const messages = book.messages.filter((item) => item.threadId === thread.id);
  const drafts = book.drafts.filter((item) => item.threadId === thread.id && (item.state === "pending_approval" || item.state === "draft"));
  const audits = book.audits.filter((item) => item.entity === thread.id).slice(-12).reverse();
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
                      <button className={btnGhost} type="submit">Retry send</button>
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
                  <button className={btnPrimary} type="submit">{book.stage === "shadow" ? "Approve draft" : "Approve and send"}</button>
                </div>
              </form>
              <form action={rejectDraft} className="flex gap-2 px-5 pb-4">
                <input type="hidden" name="threadId" value={thread.id} />
                <input type="hidden" name="draftId" value={draft.id} />
                <input name="reason" placeholder="Why this stays unsent" className={input} />
                <button className={btnGhost} type="submit">Reject</button>
              </form>
            </Card>
          ))}
          <Card>
            <CardHeader title="Reply yourself" meta="A human reply is sent once, through the same mailbox the desk already uses." />
            <form action={replyOnThread} className="space-y-3 px-5 py-4">
              <input type="hidden" name="threadId" value={thread.id} />
              <input name="subject" defaultValue={`Re: ${thread.subject}`} className={input} />
              <textarea name="text" rows={5} required className={textarea} placeholder="Write the reply" />
              <button className={btnPrimary} type="submit">Send reply</button>
            </form>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Handling" />
            <form action={setThreadHandling} className="flex flex-wrap gap-2 px-5 py-4">
              <input type="hidden" name="threadId" value={thread.id} />
              {(["ai", "human", "paused"] as const).map((mode) => (
                <button key={mode} className={thread.handlingMode === mode ? btnPrimary : btnGhost} name="mode" value={mode} type="submit">
                  {mode}
                </button>
              ))}
            </form>
            <form action={handThreadOver} className="px-5 pb-4">
              <input type="hidden" name="threadId" value={thread.id} />
              <button className={btnGhost} type="submit">Hand to the trade desk</button>
              <p className="mt-2 text-[12px] leading-relaxed text-dim">Only a buyer already on the list is filed. The existing enquiry path creates the RFQ. An unknown address stays here for review.</p>
            </form>
          </Card>
          <Card>
            <CardHeader title="Extracted fields" meta="A correction is kept when the same email is read again." />
            <div className="space-y-3 px-5 py-4">
              {FIELDS.map((name) => (
                <form key={name} action={correctThreadField} className="space-y-1">
                  <input type="hidden" name="threadId" value={thread.id} />
                  <input type="hidden" name="name" value={name} />
                  <label className="text-[12px] capitalize text-dim" htmlFor={`${thread.id}-${name}`}>{name}{thread.fields[name]?.source === "corrected" ? " · corrected" : ""}</label>
                  <div className="flex gap-2">
                    <input id={`${thread.id}-${name}`} name="value" defaultValue={thread.fields[name]?.value ?? ""} className={input} />
                    <button className={btnGhost} type="submit">Save</button>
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
