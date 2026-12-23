"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { openTradeNegotiationAction } from "@/app/admin/(console)/desk/actions";
import { btnPrimary } from "@/components/admin/ui";

export function OpenNegotiationButton({ rfqId }: { rfqId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        className={btnPrimary}
        disabled={pending}
        onClick={() => {
          setError("");
          start(async () => {
            const result = await openTradeNegotiationAction(rfqId);
            if (!result.ok) {
              setError(result.message);
              toast.error(result.message);
              return;
            }
            toast.success("Trade Negotiation is open.");
            router.push(result.href);
          });
        }}
      >
        {pending ? "Opening…" : "Open Trade Negotiation"}
      </button>
      {error ? <p className="max-w-xs text-right text-[12px] text-amber-700">{error}</p> : null}
    </div>
  );
}
