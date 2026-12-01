const TILES = [
  { letter: 'B', tone: 'bg-blue-soft text-blue', title: 'Buyer copies', text: 'show the buyer price only. Supplier name and cost never appear.' },
  { letter: 'S', tone: 'bg-orange-soft text-orange-text', title: 'Supplier copies', text: 'use the supplier cost. The buyer price never appears.' },
  { letter: 'A', tone: 'bg-green-soft text-green-text', title: 'COA, COO and TDS', text: 'go to the buyer as Aquifert copies, made in the certificates tab.' },
];

export function DocumentsExplainer() {
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {TILES.map((t) => (
        <li key={t.letter} className="flex items-start gap-3 rounded-[14px] border border-line bg-white px-4 py-3.5">
          <span className={`flex size-[34px] shrink-0 items-center justify-center rounded-[10px] font-extrabold ${t.tone}`} aria-hidden="true">{t.letter}</span>
          <p className="text-[13px] leading-relaxed text-ink-2">
            <b className="text-ink">{t.title}</b> {t.text}
          </p>
        </li>
      ))}
    </ul>
  );
}
