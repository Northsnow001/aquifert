/** Sparkline points for a 96 × 40 SVG viewBox, oldest value on the left. */
export function sparkPoints(values: number[]): string {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = 88 / Math.max(1, values.length - 1);
  return values.map((v, i) => `${(4 + i * step).toFixed(1)},${(36 - ((v - min) / range) * 32).toFixed(1)}`).join(' ');
}

/** Point on the cubic Bézier route arc (400 × 70 viewBox) at progress p (0 to 1). */
function arcPoint(p: number): [number, number] {
  const u = 1 - p;
  const x = u * u * u * 14 + 3 * u * u * p * 120 + 3 * u * p * p * 280 + p * p * p * 386;
  const y = u * u * u * 60 + 3 * u * u * p * 6 + 3 * u * p * p * 6 + p * p * p * 60;
  return [x, y];
}

export const FULL_ROUTE = 'M14 60 C120 6 280 6 386 60';

/** The sailed part of the route as an SVG path, plus the vessel position. */
export function routeProgress(progress: number): { path: string; vessel: [number, number] } {
  if (progress <= 0) return { path: 'M14 60', vessel: [14, 60] };
  const parts: string[] = [];
  for (let i = 0; i <= 30; i += 1) {
    const [x, y] = arcPoint((progress * i) / 30);
    parts.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return { path: parts.join(' '), vessel: arcPoint(progress) };
}

/** Stroke dash for a progress ring of radius r (0 to 100). */
export function ringDash(radius: number, pct: number): string {
  const circ = 2 * Math.PI * radius;
  return `${((circ * pct) / 100).toFixed(1)} ${circ.toFixed(1)}`;
}
