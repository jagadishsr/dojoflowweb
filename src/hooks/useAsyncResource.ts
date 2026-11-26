import { DependencyList, useCallback, useEffect, useState } from 'react';
import { isDojoFlowApiError } from '../services/httpClient';

export interface AsyncResourceState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

/**
 * Generic async resource hook with AbortController cancellation,
 * stale-request suppression, and explicit retry trigger.
 */
export function useAsyncResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  options?: { enabled?: boolean; keepPreviousData?: boolean },
): AsyncResourceState<T> {
  const enabled = options?.enabled ?? true;
  const keepPreviousData = options?.keepPreviousData ?? true;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<Error | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);
    if (!keepPreviousData) {
      setData(null);
    }

    fetcher(controller.signal)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isDojoFlowApiError(err) && err.code === 'ABORTED') {
          return;
        }
        const normalized =
          err instanceof Error ? err : new Error('Unexpected data loading error.');
        setError(normalized);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, reloadNonce]);

  return { data, loading, error, retry };
}
