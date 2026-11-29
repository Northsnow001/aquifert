"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { deleteAccount, type DeleteState } from "@/app/hub/(one)/account/actions";
import { noticeError } from "@/components/app/form";

const btnDanger =
  "inline-flex h-11 items-center justify-center rounded-full border border-red-200 bg-white px-5 text-[15px] font-semibold text-danger transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55";

export function DeleteAccount({ email, admin }: { email: string; admin?: boolean }) {
  const [state, action, pending] = useActionState(deleteAccount, {} as DeleteState);

  return (
    <section className="aq-card border-red-100 p-5 md:p-6" aria-labelledby="delete-account-title">
      <h2 id="delete-account-title" className="text-[17px] font-semibold text-ink">
        Delete account
      </h2>
      <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-mid">
        This removes your login, profile, saved preferences and AQ Analytics or AQ Zero subscription. It cannot be undone. Trade records the desk must keep stay on file without your login.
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
            Type <span className="font-semibold text-ink">{email}</span> to confirm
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
          {pending ? "Deleting…" : "Delete my account"}
        </button>
      </form>
    </section>
  );
}
