/**
 * DojoFLOW Web — Authentication & App Check Token Provider Interfaces
 *
 * Defines the provider contracts consumed by `DojoFlowHttpClient`:
 * - Real Firebase Web Authentication ID tokens (`createFirebaseIdTokenProvider`
 *   in `firebaseClient.ts`) when the 5 standard Firebase Web App config values
 *   for `gen-lang-client-0221706828` are configured.
 * - Optional Firebase App Check tokens (`createFirebaseAppCheckTokenProvider`
 *   in `firebaseClient.ts`) with enforcement disabled by default.
 * - Disconnected fallback providers below that always return `null` and NEVER
 *   fabricate tokens when Firebase Web Auth or App Check is unconfigured.
 */

export interface TokenFetchOptions {
  /** Set true on a single retry after an HTTP 401 UNAUTHENTICATED response. */
  forceRefresh?: boolean;
}

export interface FirebaseIdTokenProvider {
  readonly isPlaceholder?: boolean;
  getIdToken(options?: TokenFetchOptions): Promise<string | null>;
}

export interface AppCheckTokenProvider {
  readonly isPlaceholder?: boolean;
  getAppCheckToken(options?: TokenFetchOptions): Promise<string | null>;
}

/**
 * Default disconnected Firebase ID token provider.
 * Always resolves to `null` until Firebase Auth is explicitly connected.
 */
export const disconnectedIdTokenProvider: FirebaseIdTokenProvider = {
  isPlaceholder: true,
  async getIdToken(): Promise<string | null> {
    return null;
  },
};

/**
 * Default disconnected App Check token provider.
 * Always resolves to `null` until Firebase Web App Check is registered and connected.
 */
export const disconnectedAppCheckTokenProvider: AppCheckTokenProvider = {
  isPlaceholder: true,
  async getAppCheckToken(): Promise<string | null> {
    return null;
  },
};

const IDEMPOTENCY_KEY_REGEX = /^[\x21-\x7E]{16,128}$/;

/**
 * Validates that an idempotency key satisfies the API contract:
 * 16–128 printable ASCII characters.
 */
export function isValidIdempotencyKey(key: string): boolean {
  return IDEMPOTENCY_KEY_REGEX.test(key);
}

/**
 * Generates a high-entropy idempotency key for a user-intended POST collection create.
 * Callers must persist and reuse the same key when retrying after uncertain network outcomes.
 */
export function generateIdempotencyKey(prefix = 'dfw'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'dfw';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${cleanPrefix}_${crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${cleanPrefix}_${hex}`;
}
