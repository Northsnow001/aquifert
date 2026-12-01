/** Small footnote that flags design-only sample data. TODO: remove once wired to real data. */
export function SampleNote({ children }: { children: import("react").ReactNode }) {
  return <p className="px-5 py-3 text-xs text-ink-subtle">{children}</p>;
}
