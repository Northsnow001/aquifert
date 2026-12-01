import { Badge } from '@/components/trade-design/ui/badge';
import type { RedactionAction, RedactionRule } from '@/components/trade-design/types';

const TONE: Record<RedactionAction, { label: string; tone: 'red' | 'blue' | 'green' }> = {
  remove: { label: 'Remove', tone: 'red' },
  replace: { label: 'Replace with Aquifert', tone: 'blue' },
  keep: { label: 'Keep', tone: 'green' },
};

interface RedactionRulesProps {
  rules: RedactionRule[];
  defaults: Record<string, RedactionAction>;
  onChange: (key: string, action: RedactionAction) => void;
}

/** "What changes" list. Each line toggles between its default (Remove/Replace) and Keep. */
export function RedactionRules({ rules, defaults, onChange }: RedactionRulesProps) {
  return (
    <div>
      <p className="mb-2 text-eyebrow uppercase text-ink-muted">What changes</p>
      <ul className="overflow-hidden rounded-[14px] border border-line">
        {rules.map((rule) => {
          const meta = TONE[rule.action];
          const fallback = defaults[rule.key] === 'keep' ? 'remove' : (defaults[rule.key] ?? 'remove');
          return (
            <li key={rule.key} className="border-b border-line-soft last:border-b-0">
              <button
                type="button"
                disabled={rule.locked}
                aria-pressed={rule.action !== 'keep'}
                onClick={() => onChange(rule.key, rule.action === 'keep' ? fallback : 'keep')}
                className="flex min-h-touch w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold hover:bg-surface-subtle disabled:cursor-default disabled:hover:bg-transparent"
              >
                <span className="flex-1">
                  {rule.label}
                  {rule.locked ? <span className="font-normal text-ink-muted"> · always kept</span> : null}
                </span>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
        Click a line to switch between Remove and Keep. Test results, methods and the issuing laboratory are always kept as the supplier stated them.
      </p>
    </div>
  );
}
