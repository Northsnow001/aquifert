import Link from "next/link";
import { checkEnquiryMailboxAction, recordTestEnquiry, setEmailKill, setEmailStage } from "@/app/admin/(console)/desk/email/actions";
import { PendingButton } from "@/components/admin/form-controls";
import { Card, CardHeader, EmptyState, PageHeader, btnGhost, btnPrimary, input, textarea } from "@/components/admin/ui";
import { enquiryMailboxAddress, enquiryMailboxConfigured } from "@/lib/email-enquiries/mailbox";
import { readEmailBook } from "@/lib/email-enquiries/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function EmailEnquiriesPage() {
  const book = await readEmailBook();
  const threads = [...book.threads].sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt) || b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHeader
        title="Email enquiries"
        description={book.stage === "shadow" ? "Shadow mode is on. A message is stored and a reply is drafted here. Nothing is sent until you allow sending." : "Approved replies can be sent. A price is still held for a person."}
        actions={
          <div className="flex flex-wrap gap-2">
            <form action={setEmailStage}>
              <input type="hidden" name="stage" value={book.stage === "shadow" ? "approval" : "shadow"} />
              <PendingButton className={btnGhost} type="submit" pendingLabel="Saving…">{book.stage === "shadow" ? "Allow sending after approval" : "Hold all sending"}</PendingButton>
            </form>
            <form action={setEmailKill}>
              <input type="hidden" name="on" value={book.killSwitch ? "0" : "1"} />
              <PendingButton className={btnGhost} type="submit" pendingLabel="Saving…">{book.killSwitch ? "Resume AI replies" : "Pause AI replies"}</PendingButton>
            </form>
          </div>
        }
      />
      <Card className="mb-4">
        <CardHeader
          title="Enquiry mailbox"
          meta={enquiryMailboxConfigured() ? enquiryMailboxAddress() : "The enquiry mailbox password is not in the hosting settings yet."}
          actions={
            <form action={checkEnquiryMailboxAction}>
              <PendingButton className={btnPrimary} type="submit" pendingLabel="Checking…">Check mailbox</PendingButton>
            </form>
          }
        />
        <p className="px-5 py-4 text-[13px] leading-relaxed text-mid">{book.mailboxNote || `The first check connects and leaves the mail already in the inbox where it is. Send a new message to ${enquiryMailboxAddress()}, then check again.`}</p>
      </Card>
      <Card className="mb-4">
        {threads.length === 0 ? (
          <EmptyState title="No email enquiries yet" body="When a buyer writes in, the thread appears here. Nothing is sent until it is approved." />
        ) : (
          <ul className="divide-y divide-border">
            {threads.map((thread) => (
              <li key={thread.id}>
                <Link href={`/admin/desk/email/${thread.id}`} className="flex items-start justify-between gap-4 px-5 py-4 no-underline hover:bg-s2">
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-ink">{thread.subject}</span>
                    <span className="mt-1 block text-[12.5px] text-mid">
                      {thread.reference} · {thread.buyerName || thread.buyerEmail}
                      {thread.unread ? " · Unread" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[12px] text-dim">
                    <span className="block capitalize">{thread.status.replaceAll("_", " ")}</span>
                    <span className="mt-1 block">{thread.handlingMode}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title="Try a message" meta="This records an enquiry the way a mailbox delivery will. Shadow mode does not email anyone." />
        <form action={recordTestEnquiry} className="grid gap-3 px-5 py-4 sm:grid-cols-2">
          <input name="fromName" placeholder="Buyer name" className={input} />
          <input name="from" type="email" required placeholder="buyer@company.com" className={input} />
          <input name="subject" placeholder="Subject" className={`${input} sm:col-span-2`} />
          <textarea name="text" required rows={4} placeholder="Please quote 5,000 MT urea to Lagos." className={`${textarea} sm:col-span-2`} />
          <PendingButton className={`${btnPrimary} sm:col-span-2 w-fit`} type="submit" pendingLabel="Recording…">Record enquiry</PendingButton>
        </form>
      </Card>
    </>
  );
}
