import { Field, Input, Textarea } from '@/components/trade-design/ui/input';
import { Segmented } from '@/components/trade-design/ui/segmented';
import { useState } from 'react';
import type { DeskTrade, Incoterm } from '@/components/trade-design/types';

/** Firm offer fields. Supplier name and cost are not part of this form. TODO: bind to the firm offer API. */
export function FirmOfferForm({ trade }: { trade: DeskTrade }) {
  const [incoterm, setIncoterm] = useState<Incoterm>(trade.incoterm);
  return (
    <div className="flex flex-col gap-5">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-eyebrow uppercase text-ink-muted">Buyer</legend>
        <Field label="Name" htmlFor="fo-name"><Input id="fo-name" defaultValue={trade.buyer.name} /></Field>
        <Field label="Email (send to)" htmlFor="fo-email"><Input id="fo-email" type="email" defaultValue={trade.buyer.email} /></Field>
        <Field label="WhatsApp / phone" htmlFor="fo-phone"><Input id="fo-phone" type="tel" defaultValue={trade.buyer.phone} /></Field>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-4">
        <legend className="mb-2 text-eyebrow uppercase text-ink-muted">Line</legend>
        <Field label="Product" htmlFor="fo-product"><Input id="fo-product" defaultValue={trade.product} /></Field>
        <Field label="Specification" htmlFor="fo-specification"><Input id="fo-specification" defaultValue={trade.specification} /></Field>
        <Field label="Quantity (MT)" htmlFor="fo-qty"><Input id="fo-qty" inputMode="numeric" defaultValue={trade.quantityMT} /></Field>
        <Field label="Buyer USD / MT" htmlFor="fo-price"><Input id="fo-price" inputMode="decimal" defaultValue={trade.buyerPricePerMT} /></Field>
        <Field label="Packing" htmlFor="fo-packing"><Input id="fo-packing" defaultValue={trade.packing} /></Field>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-2 text-eyebrow uppercase text-ink-muted">Logistics</legend>
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
          <span className="text-xs font-semibold text-ink-muted" id="fo-incoterm">Incoterm</span>
          <Segmented<Incoterm>
            label="Incoterm"
            look="solid"
            value={incoterm}
            onChange={setIncoterm}
            options={[{ value: 'FOB', label: 'FOB' }, { value: 'CFR', label: 'CFR' }, { value: 'CIF', label: 'CIF' }]}
          />
        </div>
        <Field label="Load port" htmlFor="fo-port"><Input id="fo-port" placeholder="Required" aria-invalid="true" className="border-amber-line" /></Field>
        <Field label="Discharge / basis" htmlFor="fo-discharge"><Input id="fo-discharge" defaultValue={trade.destination} /></Field>
        <Field label="Origin" htmlFor="fo-origin"><Input id="fo-origin" defaultValue={trade.origin} /></Field>
        <Field label="Shipping window" htmlFor="fo-window"><Input id="fo-window" defaultValue={trade.shipment} /></Field>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <Field label="Payment" htmlFor="fo-payment"><Input id="fo-payment" defaultValue={trade.payment} /></Field>
        <Field label="Additional information (on the PDF)" htmlFor="fo-info">
          <Textarea
            id="fo-info"
            className="min-h-[72px]"
            defaultValue="Full amount due must be received into our account without any discount or rebate. Bank charges to be covered by the buyer."
          />
        </Field>
      </div>
    </div>
  );
}
