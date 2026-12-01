import { Button } from '@/components/aq-zero-design/ui/button';
import { Field, Input } from '@/components/aq-zero-design/ui/input';
import { Select } from '@/components/aq-zero-design/ui/select';

/**
 * DEV ONLY: generate dummy quotes tied to an RFQ.
 * TODO: render only when import.meta.env.DEV (or a feature flag) is on; hidden from the desk in production.
 */
export function DevToolsPanel() {
  return (
    <section aria-label="Developer tools" className="flex flex-wrap items-end gap-3 rounded-card border border-dashed border-purple bg-purple-soft p-4">
      <p className="w-full text-sm"><span className="mr-2 rounded-full bg-purple px-2 py-0.5 text-[10px] font-extrabold tracking-[0.1em] text-white">DEV ONLY</span>Dummy quotes must be tied to an RFQ. Hidden from the desk in production.</p>
      <Field label="Buyer request" htmlFor="dev-rfq" className="min-w-[260px] flex-1">
        <Select id="dev-rfq" defaultValue="rfq109"><option value="rfq109">RFQ#109 · Ammonium Nitrate · 1 quote</option></Select>
      </Field>
      <Field label="How many" htmlFor="dev-n" className="w-28"><Input id="dev-n" type="number" min={1} max={20} defaultValue={3} /></Field>
      {/* TODO: POST /dev/supplier-quotes/dummy { rfq, count }. */}
      <Button variant="secondary">Generate dummy quotes</Button>
    </section>
  );
}
