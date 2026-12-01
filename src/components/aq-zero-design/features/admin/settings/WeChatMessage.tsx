import { Textarea } from '@/components/aq-zero-design/ui/input';

/** Editable supplier message with a WeChat-style preview. {reference} is filled in per week. */
export function WeChatMessage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <label htmlFor="wechat-msg" className="text-sm font-bold">Message</label>
        <Textarea id="wechat-msg" value={value} onChange={(e) => onChange(e.target.value)} className="mt-1.5 min-h-[170px]" />
      </div>
      <div className="rounded-tile bg-wechat p-4">
        <p className="text-[10px] font-extrabold tracking-[0.12em] text-wechat-text">PREVIEW</p>
        <div className="mt-3 flex gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy text-xs font-extrabold text-white" aria-hidden="true">AQ</span>
          <div>
            <p className="text-xs text-ink-muted">Aquifert desk</p>
            <p className="mt-1 whitespace-pre-line rounded-xl rounded-tl-sm bg-white p-3 text-sm leading-relaxed shadow-card">{value.replace(/\{reference\}/g, '[reference for the week]')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
