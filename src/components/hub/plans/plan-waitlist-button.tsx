"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ZeroRegisterDialog } from "@/components/hub/zero-panel";
import type { SiteContent } from "@/lib/site-content/schema";
import type { ZeroProgrammeId, ZeroSummary } from "@/lib/zero-types";

const buttonClass =
  "mt-7 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-navy-700 px-4 text-[15px] font-semibold text-white transition hover:bg-navy-600 active:scale-[0.98]";

export type WaitlistButtonProps = {
  programme: ZeroProgrammeId;
  name: string;
  email: string;
  success: string;
  registered: ZeroSummary | null;
  copy: SiteContent["hubOrder"]["waitlist"];
  label?: string;
  className?: string;
  only?: ZeroProgrammeId[];
};

/** Opens the registration form on this page. A saved link must not send the member to a missing page. */
export function PlanWaitlistButton({
  programme,
  name,
  email,
  success,
  registered,
  copy,
  label = "Join the waitlist",
  className = buttonClass,
  only,
}: WaitlistButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label} <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {open ? (
        <ZeroRegisterDialog
          initial={programme}
          name={name}
          email={email}
          last={registered}
          success={success}
          copy={copy}
          only={only}
          onSaved={() => router.refresh()}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
