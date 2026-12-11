"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dismissTwoFactorReminder } from "@/app/(auth)/actions";

/** A dismissible prompt for members who have not switched on two-factor authentication. */
export function TwoFactorReminder() {
  const pathname = usePathname();
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (gone || pathname.startsWith("/hub/account/password")) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d7e3ea] bg-white px-4 py-3 text-[14.5px] text-ink">
      <p className="min-w-0 flex-1">
        Two-factor authentication is off. Turn it on so a one-time password is emailed to you after your password.
        {error ? <span className="mt-1 block text-[#9b2c2c]">{error}</span> : null}
      </p>
      <div className="flex shrink-0 gap-2">
        <Link href="/hub/account/password" className="inline-flex h-9 items-center rounded-full bg-navy-700 px-3 text-[13.5px] font-semibold text-white no-underline">
          Set it up
        </Link>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setError(null);
            start(async () => {
              const result = await dismissTwoFactorReminder();
              if ("error" in result) {
                setError(result.error);
                return;
              }
              setGone(true);
            });
          }}
          className="inline-flex h-9 items-center rounded-full border border-border bg-white px-3 text-[13.5px] font-semibold text-mid"
        >
          {pending ? "Saving…" : "Not now"}
        </button>
      </div>
    </div>
  );
}
