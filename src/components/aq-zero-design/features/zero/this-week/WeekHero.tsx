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
    <section className="relative overflow-hidden rounded-hero text-white">
      {image ? <img src={image} alt="" className="absolute inset-0 size-full object-cover" /> : null}
      <div className="absolute inset-0 bg-week-hero" />
      <div className="relative px-6 py-7 md:px-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-mint">{label}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-[34px]">Good morning, {firstName}</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#D7DEE8]">
          AQ Zero prices are the published at-cost prices. No margin is added. Here’s your week across prices, trades and documents.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-tile border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <dt className="text-xs text-[#C3CCD9]">{stat.label}</dt>
              <dd className="mt-0.5 text-xl font-extrabold">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
