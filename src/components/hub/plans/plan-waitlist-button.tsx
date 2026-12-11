import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SiteContent } from "@/lib/site-content/schema";
import type { ZeroProgrammeId, ZeroSummary } from "@/lib/zero-types";

const buttonClass =
  "mt-7 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-navy-700 px-4 text-[15px] font-semibold text-white no-underline transition hover:bg-navy-600 active:scale-[0.98]";

export function PlanWaitlistButton({
  programme,
  label = "Join the waitlist",
  className = buttonClass,
}: {
  programme: ZeroProgrammeId;
  name: string;
  email: string;
  success: string;
  registered: ZeroSummary | null;
  copy: SiteContent["hubOrder"]["waitlist"];
  label?: string;
  className?: string;
}) {
  return (
    <Link href={`/hub/plans/join?programme=${programme}`} className={className}>
      {label} <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}
