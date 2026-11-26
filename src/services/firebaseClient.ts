import {
  FirebaseApp,
  getApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import {
  Auth,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  AppCheck,
  getToken as getAppCheckSdkToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import {
  DojoFlowRuntimeConfig,
  EXPECTED_FIREBASE_PROJECT_ID,
} from '../config/env';
import { DojoFlowApiError } from './httpClient';
import {
  AppCheckTokenProvider,
  disconnectedAppCheckTokenProvider,
  disconnectedIdTokenProvider,
  FirebaseIdTokenProvider,
  TokenFetchOptions,
} from './tokenProviders';

/**
 * DojoFLOW Web — Firebase Web Authentication & Optional App Check Client
 *
 * Connects strictly to the existing DojoFLOW Firebase project
 * (`gen-lang-client-0221706828`) for:
 * 1. Google Sign-In (`firebase/auth`)
 * 2. Real Firebase ID token retrieval & forced refresh
 * 3. Optional App Check token issuance (`firebase/app-check`, enforcement OFF by default)
 *
 * CRITICAL:
 * - Never imports or connects directly to Firestore or Firebase Storage.
 * - All business data flows strictly through the existing HTTPS Management API.
 * - Never logs ID tokens, App Check tokens, or credentials.
 */

const FIREBASE_APP_NAME = 'dojoflow-web-auth';

export interface AuthenticatedFirebaseUser {
  readonly uid: string;
  readonly displayName: string | null;
  readonly email: string | null;
  readonly photoURL: string | null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedAppCheck: AppCheck | null = null;
let cachedAppCheckKey = '';

function toAuthenticatedUser(user: User | null): AuthenticatedFirebaseUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function ensureFirebaseApp(config: DojoFlowRuntimeConfig): FirebaseApp | null {
  if (!config.firebase.isConfigured) {
    return null;
  }
  if (config.firebase.projectId !== EXPECTED_FIREBASE_PROJECT_ID) {
    return null;
  }
  if (cachedApp) {
    return cachedApp;
  }

  const existing = getApps().find((app) => app.name === FIREBASE_APP_NAME);
  if (existing) {
    cachedApp = getApp(FIREBASE_APP_NAME);
    return cachedApp;
  }

  cachedApp = initializeApp(
    {
      apiKey: config.firebase.apiKey,
      authDomain: config.firebase.authDomain,
      projectId: config.firebase.projectId,
      messagingSenderId: config.firebase.messagingSenderId,
      appId: config.firebase.appId,
    },
    FIREBASE_APP_NAME,
  );
  return cachedApp;
}

export function getFirebaseAuthInstance(
  config: DojoFlowRuntimeConfig,
): Auth | null {
  const app = ensureFirebaseApp(config);
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

function getFirebaseAppCheckInstance(
  config: DojoFlowRuntimeConfig,
): AppCheck | null {
  if (!config.appCheck.isConfigured || !config.appCheck.siteKey) {
    return null;
  }
  const app = ensureFirebaseApp(config);
  if (!app) return null;

  const keySignature = `${config.appCheck.provider}:${config.appCheck.siteKey}`;
  if (cachedAppCheck && cachedAppCheckKey === keySignature) {
    return cachedAppCheck;
  }

  // Optional debug token strictly for local localhost testing when explicitly provided
  if (
    typeof window !== 'undefined' &&
    config.appCheck.debugToken &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  ) {
    (
      window as unknown as {
        FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean;
      }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = config.appCheck.debugToken;
  }

  const provider =
    config.appCheck.provider === 'recaptcha_enterprise'
      ? new ReCaptchaEnterpriseProvider(config.appCheck.siteKey)
      : new ReCaptchaV3Provider(config.appCheck.siteKey);

  cachedAppCheck = initializeAppCheck(app, {
    provider,
    isTokenAutoRefreshEnabled: true,
  });
  cachedAppCheckKey = keySignature;
  return cachedAppCheck;
}

export function getCurrentAuthenticatedUser(
  config: DojoFlowRuntimeConfig,
): AuthenticatedFirebaseUser | null {
  const auth = getFirebaseAuthInstance(config);
  return toAuthenticatedUser(auth?.currentUser ?? null);
}

/**
 * Subscribes to Firebase Auth sign-in / sign-out state changes.
 * Uses `onAuthStateChanged` (not `onIdTokenChanged`) so explicit `getIdToken(true)`
 * refreshes never trigger recursive auth-state refresh loops.
 */
export function subscribeToFirebaseAuthState(
  config: DojoFlowRuntimeConfig,
  onChange: (user: AuthenticatedFirebaseUser | null) => void,
): () => void {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) {
    onChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (firebaseUser) => {
    onChange(toAuthenticatedUser(firebaseUser));
  });
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export interface FirebaseSignInError {
  code: string;
  message: string;
  suggestRedirect?: boolean;
}

export function normalizeFirebaseAuthError(error: unknown): FirebaseSignInError {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'auth/unknown';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Google sign-in was cancelled before completion.',
      };
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message:
          'Your browser or embedded preview prevented the Google sign-in popup. Allow popups for this site or continue using redirect sign-in.',
        suggestRedirect: true,
      };
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location?.hostname
          ? ` (${window.location.hostname})`
          : '';
      return {
        code,
        message: `This domain${host} is not yet authorised in Firebase Authentication for project gen-lang-client-0221706828. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.`,
      };
    }
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Google sign-in provider is not enabled in Firebase Authentication for project gen-lang-client-0221706828. Enable Google under Firebase Console -> Authentication -> Sign-in method.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Unable to reach Google sign-in services. Check your internet connection and try again.',
      };
    case 'auth/user-disabled':
      return {
        code,
        message:
          'This Firebase account has been disabled. Contact the organisation Founder.',
      };
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return {
        code,
        message:
          'Firebase Web App configuration is invalid or not authorised for project gen-lang-client-0221706828.',
      };
    default:
      return {
        code,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to complete Google sign-in. Please try again.',
      };
  }
}

export interface GoogleSignInResult {
  readonly user: AuthenticatedFirebaseUser;
  readonly tokenStatus: FirebaseIdTokenStatus;
}

export async function signInWithGooglePopup(
  config: DojoFlowRuntimeConfig,
): Promise<GoogleSignInResult> {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) {
    throw new Error(
      'Firebase Web Authentication is not configured for project gen-lang-client-0221706828.',
    );
  }
  const result = await signInWithPopup(auth, buildGoogleProvider());
  // Force-refresh the ID token immediately after Google sign-in so latest
  // custom claims (`role`, `orgId`) are present before calling GET /v1/session.
  await result.user.getIdToken(true);
  const tokenResult = await result.user.getIdTokenResult(false);

  return {
    user: {
      uid: result.user.uid,
      displayName: result.user.displayName,
      email: result.user.email,
      photoURL: result.user.photoURL,
    },
    tokenStatus: extractTokenStatus(tokenResult),
  };
}

export async function signInWithGoogleRedirect(
  config: DojoFlowRuntimeConfig,
): Promise<void> {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) {
    throw new Error(
      'Firebase Web Authentication is not configured for project gen-lang-client-0221706828.',
    );
  }
  await signInWithRedirect(auth, buildGoogleProvider());
}

export async function completeGoogleRedirectIfPending(
  config: DojoFlowRuntimeConfig,
): Promise<AuthenticatedFirebaseUser | null> {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) return null;
  const result = await getRedirectResult(auth);
  if (result?.user) {
    await result.user.getIdToken(true);
  }
  return toAuthenticatedUser(result?.user ?? null);
}

export async function signOutFirebase(
  config: DojoFlowRuntimeConfig,
): Promise<void> {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) return;
  await signOut(auth);
}

export interface FirebaseIdTokenStatus {
  readonly active: boolean;
  readonly issuedAtTime: string | null;
  readonly expirationTime: string | null;
  readonly signInProvider: string | null;
  readonly roleClaim: string | null;
  readonly orgIdClaim: string | null;
}

function extractTokenStatus(result: {
  token: string;
  issuedAtTime: string;
  expirationTime: string;
  signInProvider: string | null;
  claims: Record<string, unknown>;
}): FirebaseIdTokenStatus {
  const rawRole = result.claims?.role;
  const rawOrgId = result.claims?.orgId;
  return {
    active: Boolean(result.token),
    issuedAtTime: result.issuedAtTime || null,
    expirationTime: result.expirationTime || null,
    signInProvider: result.signInProvider ?? null,
    roleClaim:
      typeof rawRole === 'string' && rawRole.trim() ? rawRole.trim() : null,
    orgIdClaim:
      typeof rawOrgId === 'string' && rawOrgId.trim() ? rawOrgId.trim() : null,
  };
}

const EMPTY_TOKEN_STATUS: FirebaseIdTokenStatus = {
  active: false,
  issuedAtTime: null,
  expirationTime: null,
  signInProvider: null,
  roleClaim: null,
  orgIdClaim: null,
};

/**
 * Retrieves non-sensitive Firebase ID token metadata and custom claim presence
 * (`role`, `orgId`) for the current signed-in user. When `forceRefresh` is true,
 * explicitly calls `user.getIdToken(true)` before reading the token claims.
 * Never returns or logs the raw JWT string.
 */
export async function getFirebaseIdTokenStatus(
  config: DojoFlowRuntimeConfig,
  options?: TokenFetchOptions,
): Promise<FirebaseIdTokenStatus> {
  const auth = getFirebaseAuthInstance(config);
  if (!auth) {
    return EMPTY_TOKEN_STATUS;
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    return EMPTY_TOKEN_STATUS;
  }

  try {
    if (options?.forceRefresh) {
      await user.getIdToken(true);
    }
    const result = await user.getIdTokenResult(false);
    return extractTokenStatus(result);
  } catch {
    throw new DojoFlowApiError({
      status: 401,
      code: 'UNAUTHENTICATED',
      message:
        'Your Firebase sign-in session could not be refreshed. Please sign in again.',
      retryable: false,
    });
  }
}

/**
 * Explicitly force-refreshes the active Firebase user's ID token via `getIdToken(true)`
 * and returns the resulting non-sensitive token metadata and custom claims.
 */
export async function forceRefreshFirebaseIdToken(
  config: DojoFlowRuntimeConfig,
): Promise<FirebaseIdTokenStatus> {
  return getFirebaseIdTokenStatus(config, { forceRefresh: true });
}

/**
 * Creates a live Firebase ID Token Provider backed by `firebase/auth`.
 * Waits for `auth.authStateReady()` on cold load, obtains fresh tokens
 * automatically when near expiry, and supports forced refresh (`forceRefresh: true`)
 * on a single HTTP 401 UNAUTHENTICATED retry.
 */
export function createFirebaseIdTokenProvider(
  config: DojoFlowRuntimeConfig,
): FirebaseIdTokenProvider {
  if (!config.firebase.isConfigured) {
    return disconnectedIdTokenProvider;
  }

  return {
    isPlaceholder: false,
    async getIdToken(options?: TokenFetchOptions): Promise<string | null> {
      const auth = getFirebaseAuthInstance(config);
      if (!auth) return null;

      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user) return null;

      try {
        const token = await user.getIdToken(Boolean(options?.forceRefresh));
        return token.trim() ? token : null;
      } catch {
        throw new DojoFlowApiError({
          status: 401,
          code: 'UNAUTHENTICATED',
          message:
            'Your Firebase sign-in session could not be refreshed. Please sign in again.',
          retryable: false,
        });
      }
    },
  };
}

/**
 * Creates an App Check Token Provider backed by `firebase/app-check`.
 *
 * Matches DOJOFLOW_WEB_INTEGRATION_REFERENCE.md Section 1:
 * - Production enforcement stays disabled (`enforce: false`) until the Web app
 *   and reCAPTCHA provider are registered and verified.
 * - When unconfigured, behaves as an absent provider so `X-Firebase-AppCheck`
 *   is omitted (never sends a fabricated or invalid token).
 * - When configured with `enforce: false`, gracefully omits the header if token
 *   issuance fails instead of sending an invalid token.
 */
export function createFirebaseAppCheckTokenProvider(
  config: DojoFlowRuntimeConfig,
): AppCheckTokenProvider {
  if (!config.appCheck.isConfigured) {
    return disconnectedAppCheckTokenProvider;
  }

  return {
    isPlaceholder: false,
    async getAppCheckToken(options?: TokenFetchOptions): Promise<string | null> {
      const appCheck = getFirebaseAppCheckInstance(config);
      if (!appCheck) {
        if (config.appCheck.enforce) {
          throw new DojoFlowApiError({
            status: 401,
            code: 'APPCHECK_REQUIRED',
            message:
              'App Check enforcement is enabled, but the Web App Check SDK could not be initialised.',
            retryable: false,
          });
        }
        return null;
      }

      try {
        const result = await getAppCheckSdkToken(
          appCheck,
          Boolean(options?.forceRefresh),
        );
        return result.token || null;
      } catch {
        if (config.appCheck.enforce) {
          throw new DojoFlowApiError({
            status: 401,
            code: 'APPCHECK_REQUIRED',
            message:
              'Unable to obtain a verified App Check token for this web session.',
            retryable: false,
          });
        }
        // Enforcement is off: omit header rather than attaching an invalid token
        return null;
      }
    },
  };
}
