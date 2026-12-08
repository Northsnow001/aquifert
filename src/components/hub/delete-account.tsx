"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { deleteAccount, type DeleteState } from "@/app/hub/(one)/account/actions";
import { noticeError } from "@/components/app/form";
import { fill } from "@/lib/site-content/app-sections";
import type { SiteContent } from "@/lib/site-content/schema";

const btnDanger =
  "inline-flex h-11 items-center justify-center rounded-full border border-red-200 bg-white px-5 text-[15px] font-semibold text-danger transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55";

export function DeleteAccount({ email, admin, copy }: { email: string; admin?: boolean; copy: SiteContent["hubProfile"]["remove"] }) {
  const [state, action, pending] = useActionState(deleteAccount, {} as DeleteState);

  return (
    <section className="aq-card border-red-100 p-5 md:p-6" aria-labelledby="delete-account-title">
      <h2 id="delete-account-title" className="text-[17px] font-semibold text-ink">
        {copy.title}
      </h2>
      <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-mid">
        {copy.body}
        {admin ? " This address is a desk admin. Deleting it removes this login." : ""}
      </p>
      <form action={action} className="mt-4 flex max-w-md flex-col gap-3">
        {state.error ? (
          <p className={noticeError}>
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
          </p>
        ) : null}
        <label className="block">
          <span className="mb-1.5 block text-[14.5px] font-medium text-mid">
            {fill(copy.confirm, { email })}
          </span>
          <input
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder={email}
            className="block h-11 w-full rounded-xl border border-border bg-white px-3.5 text-[15.5px] text-ink outline-none placeholder:text-dim hover:border-[#cdd7e1]"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[14.5px] font-medium text-mid">Type DELETE to confirm</span>
          <input
            name="phrase"
            type="text"
            required
            autoComplete="off"
            placeholder="DELETE"
            className="block h-11 w-full rounded-xl border border-border bg-white px-3.5 text-[15.5px] text-ink outline-none placeholder:text-dim hover:border-[#cdd7e1]"
          />
        </label>
        <label className="flex items-start gap-2.5 text-[14.5px] text-ink">
          <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
          I understand this permanently deletes the account.
        </label>
        <button type="submit" disabled={pending} className={`${btnDanger} w-full sm:w-auto`}>
          {pending ? "Deleting…" : copy.button}
        </button>
      </form>
    </section>
  );
}
