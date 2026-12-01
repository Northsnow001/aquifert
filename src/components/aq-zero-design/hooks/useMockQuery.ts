import { useCallback, useEffect, useState } from 'react';

export type QueryState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'error'; data: undefined; error: string }
  | { status: 'success'; data: T; error: undefined };

/**
 * Simulates an async API request so screens show real loading and error states.
 * TODO: replace with the real data layer (e.g. TanStack Query + fetch to the Aquifert API).
 */
export function useMockQuery<T>(loader: () => T | undefined, delayMs = 350): QueryState<T> & { retry: () => void } {
  const [state, setState] = useState<QueryState<T>>({ status: 'loading', data: undefined, error: undefined });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setState({ status: 'loading', data: undefined, error: undefined });
    const timer = window.setTimeout(() => {
      const data = loader();
      if (data === undefined) {
        setState({ status: 'error', data: undefined, error: 'We could not find this record. It may have been moved or you may not have access.' });
      } else {
        setState({ status: 'success', data, error: undefined });
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
    // `loader` is intentionally read once per attempt; callers pass stable lookups.
  }, [attempt, delayMs]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
