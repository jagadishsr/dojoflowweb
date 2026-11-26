import { useCallback, useRef, useState } from 'react';
import { isDojoFlowApiError } from '../services/httpClient';
import { generateIdempotencyKey } from '../services/tokenProviders';

export interface MutationErrorState {
  message: string;
  code?: string;
  status?: number;
  requestId?: string;
  retryable?: boolean;
}

/**
 * Normalizes API or client errors into a consistent UI display shape
 * preserving error code and requestId for backend troubleshooting.
 */
export function formatMutationError(error: unknown): MutationErrorState {
  if (isDojoFlowApiError(error)) {
    return {
      message: error.message,
      code: error.code,
      status: error.status,
      requestId: error.requestId,
      retryable: error.retryable,
    };
  }
  if (error instanceof Error) {
    return {
      message: error.message,
    };
  }
  return {
    message: 'An unexpected error occurred while saving changes.',
  };
}

/**
 * Manages a persistent Idempotency-Key across retries of a single Create form
 * submission lifecycle.
 *
 * - Reuses the exact same Idempotency-Key when retrying after uncertain network
 *   or 5xx outcomes so the backend never creates duplicate records.
 * - Rotates to a fresh key only after a successful submission, explicit reset,
 *   or a 409 IDEMPOTENCY_KEY_REUSED response (e.g., if the user edited payload).
 */
export function useIdempotentSubmit(keyPrefix: string) {
  const keyRef = useRef<string>(generateIdempotencyKey(keyPrefix));
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<MutationErrorState | null>(null);

  const reset = useCallback(() => {
    keyRef.current = generateIdempotencyKey(keyPrefix);
    setError(null);
    setSubmitting(false);
  }, [keyPrefix]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const execute = useCallback(
    async <T,>(
      fn: (idempotencyKey: string) => Promise<T>,
    ): Promise<T | null> => {
      if (submitting) return null;
      setSubmitting(true);
      setError(null);
      try {
        const result = await fn(keyRef.current);
        // Rotate key after confirmed completion so any subsequent create is distinct
        keyRef.current = generateIdempotencyKey(keyPrefix);
        return result;
      } catch (err: unknown) {
        const formatted = formatMutationError(err);
        if (formatted.code === 'IDEMPOTENCY_KEY_REUSED') {
          // Payload diverged from the original cached request — rotate key for next attempt
          keyRef.current = generateIdempotencyKey(keyPrefix);
        }
        setError(formatted);
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [keyPrefix, submitting],
  );

  return {
    submitting,
    error,
    setError,
    clearError,
    reset,
    execute,
    getCurrentKey: () => keyRef.current,
  };
}
