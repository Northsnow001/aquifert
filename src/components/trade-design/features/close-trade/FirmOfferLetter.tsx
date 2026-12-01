import { useState } from 'react';
import { Textarea } from '@/components/trade-design/ui/input';
import { Segmented } from '@/components/trade-design/ui/segmented';
import { AquifertLogo } from '@/components/trade-design/AquifertLogo';

type Mode = 'write' | 'markdown' | 'preview';

interface FirmOfferLetterProps {
  letter: string;
  greeting: string;
  signedBy: string;
}

/** Letter editor with Write / Markdown / Preview modes, previewed on Aquifert letterhead. */
export function FirmOfferLetter({ letter, greeting, signedBy }: FirmOfferLetterProps) {
  const [mode, setMode] = useState<Mode>('preview');
  const [text, setText] = useState(letter);
  const lines = text.split('\n').filter(Boolean);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-eyebrow uppercase text-ink-muted">Firm offer letter</p>
        <Segmented<Mode>
          label="Letter view"
          value={mode}
          onChange={setMode}
          options={[{ value: 'write', label: 'Write' }, { value: 'markdown', label: 'Markdown' }, { value: 'preview', label: 'Preview' }]}
        />
      </div>
      {mode === 'preview' ? (
        <article className="rounded-xl border border-line bg-white p-6 font-serif text-[15px] leading-relaxed shadow-card">
          <div className="mb-4 flex justify-end">
            <AquifertLogo size="sm" />
          </div>
          <p>{greeting}</p>
          <dl className="mt-4 grid grid-cols-[160px_1fr] gap-x-4 gap-y-1.5 text-sm">
            {lines.map((line) => {
              const [label, ...rest] = line.split(':');
              return (
                <div key={line} className="contents">
                  <dt className="font-bold">{label}:</dt>
                  <dd>{rest.join(':').trim()}</dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-4 text-sm">This offer is subject to confirmation within the validity period stated above.</p>
          <p className="mt-4 text-sm">Best regards,<br />{signedBy}<br />Aquifert Team</p>
          <p className="mt-6 border-t border-line pt-2 font-sans text-[10px] text-ink-muted">
            Aquifert Limited · Company Registration No 14506592 · 71-75 Shelton Street, London WC2H 9JQ
          </p>
        </article>
      ) : (
        <>
          <label htmlFor="fo-letter" className="sr-only">Letter text</label>
          {/* TODO: sanitise markdown on the server before rendering the PDF. */}
          <Textarea id="fo-letter" value={text} onChange={(e) => setText(e.target.value)} className={mode === 'markdown' ? 'min-h-[260px] font-mono text-[13px]' : 'min-h-[260px]'} />
        </>
      )}
    </div>
  );
}
