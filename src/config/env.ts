/**
 * DojoFLOW Web — Environment & Runtime Configuration
 *
 * Controls whether the web console runs against isolated preview data ("demo")
 * or the existing Firebase Functions HTTPS Management API ("api").
 *
 * Strictly validates that live API mode cannot activate unless BOTH:
 * 1. A valid HTTPS (or localhost emulator) API base URL is configured.
 * 2. Complete Firebase Web App configuration for existing project
 *    `gen-lang-client-0221706828` is present.
 *
 * Never stores or accepts private service-account credentials.
 */

export type DojoFlowDataMode = 'demo' | 'api';
export type AppCheckProviderType = 'recaptcha_v3' | 'recaptcha_enterprise';

export const EXPECTED_FIREBASE_PROJECT_ID = 'gen-lang-client-0221706828';
export const EXPECTED_FIRESTORE_DATABASE_ID =
  'ai-studio-android-dojoflow-d0903231-2003-4050-88a7-03b149b3d3ad';
export const DEPLOYED_DOJOFLOW_API_BASE_URL =
  'https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi';

export interface FirebaseWebRuntimeConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
  readonly messagingSenderId: string;
  readonly isConfigured: boolean;
  readonly missingKeys: readonly string[];
  readonly projectIdMatchesExpected: boolean;
}

export interface FirebaseAppCheckRuntimeConfig {
  readonly siteKey: string;
  readonly provider: AppCheckProviderType;
  readonly enforce: boolean;
  readonly debugToken: string;
  readonly isConfigured: boolean;
}

export interface DojoFlowRuntimeConfig {
  readonly dataMode: DojoFlowDataMode;
  readonly apiBaseUrl: string;
  readonly requestTimeoutMs: number;
  readonly isApiConfigured: boolean;
  readonly firebase: FirebaseWebRuntimeConfig;
  readonly appCheck: FirebaseAppCheckRuntimeConfig;
  readonly isLiveModeReady: boolean;
  readonly liveReadinessIssues: readonly string[];
}

const DEFAULT_TIMEOUT_MS = 15_000;

function cleanEnvValue(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? '';
  if (
    !trimmed ||
    trimmed.startsWith('MY_') ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('REPLACE_')
  ) {
    return '';
  }
  return trimmed;
}

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const cleaned = cleanEnvValue(rawUrl);
  if (!cleaned) return '';
  return cleaned.replace(/\/+$/, '');
}

/**
 * Validates that an API base URL is a syntactically valid HTTPS URL
 * (or localhost/127.0.0.1 HTTP for local Firebase Emulator development).
 */
export function isValidApiBaseUrl(rawUrl: string | undefined): boolean {
  const normalized = normalizeBaseUrl(rawUrl);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:') {
      return Boolean(parsed.hostname);
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function parseDataMode(rawMode: string | undefined): DojoFlowDataMode {
  return rawMode?.trim().toLowerCase() === 'api' ? 'api' : 'demo';
}

function parseAppCheckProvider(raw: string | undefined): AppCheckProviderType {
  return raw?.trim().toLowerCase() === 'recaptcha_enterprise'
    ? 'recaptcha_enterprise'
    : 'recaptcha_v3';
}

export function getDojoFlowConfig(
  envSource: Record<string, string | undefined> = import.meta.env ?? {},
): DojoFlowRuntimeConfig {
  const dataMode = parseDataMode(envSource.VITE_DOJOFLOW_DATA_MODE);
  const rawApiUrl = envSource.VITE_DOJOFLOW_API_BASE_URL;
  // Use the deployed HTTPS Management API URL by default when unset, while allowing
  // explicit env overrides (including explicit empty string for local testing).
  const apiBaseUrl =
    rawApiUrl === undefined
      ? DEPLOYED_DOJOFLOW_API_BASE_URL
      : normalizeBaseUrl(rawApiUrl);
  const isApiConfigured = isValidApiBaseUrl(apiBaseUrl);

  // Five standard Firebase Web App configuration values (never invented when unset)
  const apiKey = cleanEnvValue(envSource.VITE_FIREBASE_API_KEY);
  const authDomain = cleanEnvValue(envSource.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = cleanEnvValue(envSource.VITE_FIREBASE_PROJECT_ID);
  const messagingSenderId = cleanEnvValue(
    envSource.VITE_FIREBASE_MESSAGING_SENDER_ID,
  );
  const appId = cleanEnvValue(envSource.VITE_FIREBASE_APP_ID);

  const missingFirebaseKeys: string[] = [];
  if (!apiKey) missingFirebaseKeys.push('VITE_FIREBASE_API_KEY');
  if (!authDomain) missingFirebaseKeys.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!projectId) missingFirebaseKeys.push('VITE_FIREBASE_PROJECT_ID');
  if (!messagingSenderId) {
    missingFirebaseKeys.push('VITE_FIREBASE_MESSAGING_SENDER_ID');
  }
  if (!appId) missingFirebaseKeys.push('VITE_FIREBASE_APP_ID');

  const projectIdMatchesExpected =
    Boolean(projectId) && projectId === EXPECTED_FIREBASE_PROJECT_ID;

  // Firebase initialization requires ONLY the five standard Firebase Web App values
  const isFirebaseConfigured =
    missingFirebaseKeys.length === 0 && projectIdMatchesExpected;

  // All App Check variables are optional; enforcement defaults to false
  const siteKey = cleanEnvValue(envSource.VITE_FIREBASE_APPCHECK_SITE_KEY);
  const provider = parseAppCheckProvider(
    envSource.VITE_FIREBASE_APPCHECK_PROVIDER,
  );
  const enforce =
    envSource.VITE_FIREBASE_APPCHECK_ENFORCE?.trim().toLowerCase() === 'true';
  const debugToken = cleanEnvValue(
    envSource.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN,
  );

  const firebase: FirebaseWebRuntimeConfig = {
    apiKey,
    authDomain,
    projectId,
    appId,
    messagingSenderId,
    isConfigured: isFirebaseConfigured,
    missingKeys: missingFirebaseKeys,
    projectIdMatchesExpected,
  };

  const appCheck: FirebaseAppCheckRuntimeConfig = {
    siteKey,
    provider,
    enforce,
    debugToken,
    isConfigured: Boolean(siteKey) && isFirebaseConfigured,
  };

  const liveReadinessIssues: string[] = [];
  if (!isApiConfigured) {
    liveReadinessIssues.push(
      'VITE_DOJOFLOW_API_BASE_URL is optional for demo mode, and must be set to a valid HTTPS Management API URL only when enabling live API mode.',
    );
  }
  if (projectId && !projectIdMatchesExpected) {
    liveReadinessIssues.push(
      `VITE_FIREBASE_PROJECT_ID must match the existing DojoFLOW Firebase project (${EXPECTED_FIREBASE_PROJECT_ID}).`,
    );
  }
  for (const key of missingFirebaseKeys) {
    liveReadinessIssues.push(
      `${key} is required from the Firebase Console Web App config for ${EXPECTED_FIREBASE_PROJECT_ID}.`,
    );
  }

  const isLiveModeReady = isApiConfigured && isFirebaseConfigured;

  return {
    dataMode,
    apiBaseUrl,
    requestTimeoutMs: DEFAULT_TIMEOUT_MS,
    isApiConfigured,
    firebase,
    appCheck,
    isLiveModeReady,
    liveReadinessIssues,
  };
}

/**
 * Resolves an API proxy media path (e.g. "/v1/organizations/:orgId/media/...")
 * against the configured HTTPS Management API base URL.
 * Validates URL schemes to prevent javascript:/data: injection.
 * Do not treat API mediaUrl values as direct Firebase Storage URLs.
 */
export function resolveApiMediaUrl(
  apiBaseUrl: string,
  mediaPath: string | undefined,
): string | undefined {
  if (!mediaPath) return undefined;
  const trimmedPath = mediaPath.trim();
  if (!trimmedPath) return undefined;

  if (/^https?:\/\//i.test(trimmedPath)) {
    try {
      const parsed = new URL(trimmedPath);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:'
        ? parsed.toString()
        : undefined;
    } catch {
      return undefined;
    }
  }

  // Block dangerous URI schemes
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedPath)) {
    return undefined;
  }

  const normalizedBase = normalizeBaseUrl(apiBaseUrl);
  if (!isValidApiBaseUrl(normalizedBase)) return undefined;

  const leadingSlashPath = trimmedPath.startsWith('/')
    ? trimmedPath
    : `/${trimmedPath}`;
  return `${normalizedBase}${leadingSlashPath}`;
}
