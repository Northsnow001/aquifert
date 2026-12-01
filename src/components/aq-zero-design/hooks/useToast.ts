import { useCallback, useEffect, useState } from 'react';

/** A short-lived status message (e.g. "Week 50 is open."). */
export function useToast(timeoutMs = 4000) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(null), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [message, timeoutMs]);
  const show = useCallback((text: string) => setMessage(text), []);
  return { message, show, clear: () => setMessage(null) };
}
