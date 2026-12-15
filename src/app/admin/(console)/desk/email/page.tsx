import Link from "next/link";
import { setEmailKill } from "@/app/admin/(console)/desk/email/actions";
import { Card, EmptyState, PageHeader, btnGhost } from "@/components/admin/ui";
import { readEmailBook } from "@/lib/email-enquiries/store";

export const dynamic = "force-dynamic";

export default async function EmailEnquiriesPage() {
  const book = await readEmailBook();
  return (
    <>
      <PageHeader
        title="Email enquiries"
        description="Buyer emails mirrored here before anyone replies. Approval is on, so an AI draft waits for a person."
        actions={
          <form action={setEmailKill}>
            <input type="hidden" name="on" value={book.killSwitch ? "0" : "1"} />
            <button className={btnGhost} type="submit">{book.killSwitch ? "Resume AI replies" : "Pause AI replies"}</button>
          </form>
        }
      />
      <Card>
        {book.threads.length === 0 ? (
          <EmptyState title="No email enquiries yet" body="When a buyer writes in, the thread appears here. Nothing is sent until it is approved." />
        ) : (
          <ul className="divide-y divide-border">
            {book.threads.map((thread) => (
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
    </>
  );
}
