import { cn } from '@/components/trade-design/cn';

export type FileKind = 'PDF' | 'EML';

/** Small document glyph with its file type, as in the documents tables. */
export function FileIcon({ kind = 'PDF', className }: { kind?: FileKind; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-9 w-[30px] shrink-0 items-end justify-center rounded-[5px] pb-1 text-[8px] font-extrabold',
        kind === 'PDF' ? 'bg-red-soft text-red-text' : 'bg-blue-soft text-blue',
        className,
      )}
    >
      {kind}
    </span>
  );
}
