"use client";

import { useEffect, useState, useTransition } from "react";
import { handNegotiationToAgentAction } from "@/app/admin/(console)/desk/actions";
import { btnSecondary, input } from "@/components/admin/ui";

export function HandToFirmOffer({
  dealId,
  buyerPrice,
  onDone,
}: {
  dealId: string;
  buyerPrice: number | null;
  onDone: () => void | Promise<void>;
}) {
  const [price, setPrice] = useState(buyerPrice && buyerPrice > 0 ? String(buyerPrice) : "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (buyerPrice && buyerPrice > 0) setPrice((current) => current || String(buyerPrice));
  }, [buyerPrice]);

  return (
    <div className="space-y-2">
      <p className="text-[12.5px] leading-relaxed text-mid">
        The firm offer agent then asks only what the documents still need — origin, discharge port, payment, inspection, and documents — and prepares the firm offer.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[12px] font-semibold text-dim" htmlFor={`agreed-${dealId}`}>
          Agreed USD / MT
          <input
            id={`agreed-${dealId}`}
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className={`${input} mt-1 w-28`}
          />
        </label>
        <button
          type="button"
          className={btnSecondary}
          disabled={pending || !(Number(price) > 0)}
          onClick={() => {
            setError("");
            start(async () => {
              const result = await handNegotiationToAgentAction({ id: dealId, price: Number(price) });
              if (!result.ok) {
                setError(result.message);
                return;
              }
              await onDone();
            });
          }}
        >
          {pending ? "Handing over…" : "Hand to firm offer agent"}
        </button>
      </div>
      {error ? <p className="text-[12.5px] text-danger">{error}</p> : null}
    </div>
  );
}
