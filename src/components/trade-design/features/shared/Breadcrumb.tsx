import Link from 'next/link';

export interface Crumb {
  label: string;
  to?: string;
  mono?: boolean;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {item.to ? (
              <Link href={item.to} className="text-blue hover:underline">
                {item.label}
              </Link>
            ) : (
              <span className={item.mono ? 'font-mono' : undefined} aria-current={i === items.length - 1 ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
