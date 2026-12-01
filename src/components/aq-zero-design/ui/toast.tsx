import { CheckCircle2 } from 'lucide-react';

/** Inline status banner announced to screen readers. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-[14px] bg-green-soft px-4 py-3 text-sm font-bold text-green-text">
      <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
