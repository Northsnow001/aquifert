"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { keepStudioCorrectionAction, publishStudioRulesAction, saveStudioRulesAction, tryStudioRulesAction } from "@/app/admin/(console)/desk/studio/actions";
import { btnGhost, btnPrimary, btnSecondary, textarea } from "@/components/admin/ui";
import type { StudioSetup } from "@/lib/document-studio/setup";

export function DocumentStudioSetup({ setup }: { setup: StudioSetup }) {
  const [rules, setRules] = useState(setup.rules.test);
  const [pending, start] = useTransition();
  const [trial, setTrial] = useState("");
  useEffect(() => {
    setRules(setup.rules.test);
  }, [setup.rules.test]);

  return (
    <div className="mx-auto max-w-4xl px-2 py-8">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-dim">
        <Link href="/admin/desk/studio" className="text-mid no-underline hover:text-ink">Document Studio</Link>
      </p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-ink">Document Studio setup</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-mid">
        Keep the conversion log and the accepted examples. Published rules apply on the next conversion. The instruction written on the document still decides the layout.
      </p>

      <section className="mt-8 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-[16px] font-semibold text-ink">Conversion rules</h2>
        <p className="mt-1 text-[13px] text-mid">
          Publish these rules so the next conversion uses them. Attaching a reference file with a prompt creates a new version. The desk instruction overrides the rules when they conflict.
        </p>
        <form action={saveStudioRulesAction} className="mt-4 space-y-3">
          <textarea name="rules" value={rules} onChange={(event) => setRules(event.target.value)} rows={8} className={textarea} />
          <div className="flex flex-wrap gap-2">
            <button className={btnPrimary} type="submit" disabled={pending}>Save test rules</button>
            <button className={btnSecondary} type="submit" formAction={publishStudioRulesAction} disabled={pending}>Publish rules</button>
            <button
              className={btnGhost}
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const result = await tryStudioRulesAction(rules);
                  if (!result.ok) {
                    toast.error(result.message);
                    return;
                  }
                  setTrial(result.summary);
                  toast.success("Test conversion finished.");
                })
              }
            >
              Try a sample conversion
            </button>
          </div>
        </form>
        {trial ? <p className="mt-3 text-[13px] leading-relaxed text-ink">{trial}</p> : null}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-[16px] font-semibold text-ink">Accepted examples</h2>
        <p className="mt-1 text-[13px] text-mid">A conversion kept when it is saved into the Aquifert system. Later conversions follow the instruction written on that document.</p>
        {setup.examples.length ? (
          <ul className="mt-4 space-y-3">
            {setup.examples.map((example) => (
              <li key={example.id} className="rounded-xl border border-border px-3 py-3">
                <p className="text-[13px] font-semibold text-ink">{example.filename}</p>
                <p className="mt-1 text-[12px] text-mid">{example.kind} · {example.note}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] text-mid">No accepted example yet. Save a conversion into the Aquifert system to keep one.</p>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-[16px] font-semibold text-ink">Conversion log</h2>
        {setup.logs.length ? (
          <ul className="mt-4 space-y-2 text-[13px] text-mid">
            {setup.logs.map((row) => (
              <li key={row.id}>
                {row.outcome} · {row.filename} · {row.detail}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] text-mid">No conversion has been logged yet.</p>
        )}
      </section>

      <form action={keepStudioCorrectionAction} className="mt-6 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-[16px] font-semibold text-ink">Keep a correction as a rule</h2>
        <p className="mt-1 text-[13px] text-mid">Write the correction once. It is added to the test rules.</p>
        <textarea name="rule" rows={3} className={`${textarea} mt-3`} placeholder="For a packing list, keep the lot totals and flag a mismatch." />
        <button className={`${btnPrimary} mt-3`} type="submit">Add to test rules</button>
      </form>
    </div>
  );
}
