"use client";

import { useState, useTransition } from "react";
import { CircleAlert, CheckCircle2 } from "lucide-react";
import { setEmailTwoFactor } from "@/app/(auth)/actions";
import { noticeError, noticeOk } from "@/components/app/form";

/** Account switch for two-factor authentication. Off until the member turns it on. */
export function TwoFactorSetting({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const choose = (next: boolean) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const result = await setEmailTwoFactor(next);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setOn(next);
      setMessage(next ? "Two-factor authentication is on. The next sign-in asks for the one-time password emailed to this account." : "Two-factor authentication is off. Sign-in is username and password only.");
    });
  };

  return (
    <section className="aq-card mt-5 max-w-xl p-5 md:p-6">
      <h2 className="text-[17px] font-semibold text-ink">Two-factor authentication</h2>
      <p className="mt-0.5 text-[15px] text-mid">When this is on, a one-time password is emailed to the address on this account after a correct password. Sign-in finishes only when you enter that code. It stays off until you switch it on.</p>
      {error ? (
        <p className={`${noticeError} mt-4`}>
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      ) : null}
      {message ? (
        <p className={`${noticeOk} mt-4`}>
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {message}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2" role="group" aria-label="Two-factor authentication">
        <button
          type="button"
          disabled={pending}
          aria-pressed={!on}
          onClick={() => choose(false)}
          className={`inline-flex h-10 items-center rounded-full px-4 text-[14.5px] font-semibold ${on ? "border border-border bg-white text-mid" : "bg-navy-700 text-white"}`}
        >
          Off
        </button>
        <button
          type="button"
          disabled={pending}
          aria-pressed={on}
          onClick={() => choose(true)}
          className={`inline-flex h-10 items-center rounded-full px-4 text-[14.5px] font-semibold ${on ? "bg-navy-700 text-white" : "border border-border bg-white text-mid"}`}
        >
          On
        </button>
      </div>
    </section>
  );
}
