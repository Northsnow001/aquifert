/** Welcome banner with the week's key numbers. */
export function WeekHero({
  label,
  firstName,
  image,
  stats,
}: {
  label: string;
  firstName: string;
  image?: string;
  stats: { label: string; value: string }[];
}) {
  return (
    <section
      className="relative isolate overflow-hidden rounded-hero bg-hero-navy bg-cover bg-center text-white"
      style={image ? { backgroundImage: `linear-gradient(100deg, rgba(12, 26, 46, 0.94) 0%, rgba(19, 41, 74, 0.88) 55%, rgba(28, 66, 110, 0.72) 100%), url(${image})` } : undefined}
    >
      <div className="relative px-6 py-7 md:px-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-mint">{label}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-[34px]">Good morning, {firstName}</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#D7DEE8]">
          AQ Zero prices are the published at-cost prices. No margin is added. Here’s your week across prices, trades and documents.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0 rounded-tile border border-white/15 bg-white/10 px-4 py-3">
              <dt className="text-xs text-[#C3CCD9]">{stat.label}</dt>
              <dd className="mt-0.5 break-words text-lg font-extrabold leading-tight">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
