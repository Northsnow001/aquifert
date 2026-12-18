"use client";

export function TradeCompletedPanel({ outstanding }: { outstanding: string[] }) {
  const ready = outstanding.length === 0;
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="text-lg font-bold text-navy-900">Trade completed</h2>
      {ready ? (
        <p className="mt-2 text-sm text-ink-2">Every recorded execution condition is in place.</p>
      ) : (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-2">
          {outstanding.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <button type="button" disabled className="mt-4 rounded-xl bg-navy-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
        Trade completed
      </button>
    </section>
  );
}
