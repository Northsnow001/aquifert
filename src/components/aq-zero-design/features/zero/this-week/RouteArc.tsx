import { FULL_ROUTE, routeProgress } from '@/components/aq-zero-design/lib/charts';

/** Load port → discharge port arc; the vessel sits at the voyage progress. */
export function RouteArc({ progress, label }: { progress: number; label: string }) {
  const { path, vessel } = routeProgress(progress);
  return (
    <svg viewBox="0 0 400 70" className="h-16 w-full" role="img" aria-label={label}>
      <path d={FULL_ROUTE} fill="none" strokeWidth={2} strokeDasharray="5 6" className="stroke-line-strong" />
      {progress > 0 ? <path d={path} fill="none" strokeWidth={3} strokeLinecap="round" className="stroke-blue" /> : null}
      <circle cx={14} cy={60} r={6} className="fill-navy" />
      <circle cx={386} cy={60} r={6} className="fill-white stroke-navy" strokeWidth={2} />
      {progress > 0 ? <circle cx={vessel[0]} cy={vessel[1]} r={7} className="fill-blue stroke-white" strokeWidth={3} /> : null}
    </svg>
  );
}
