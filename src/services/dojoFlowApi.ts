import {
  DojoFlowDataMode,
  DojoFlowRuntimeConfig,
  getDojoFlowConfig,
} from '../config/env';
import { createDemoServiceProvider } from './demoServiceProvider';
import {
  createFirebaseAppCheckTokenProvider,
  createFirebaseIdTokenProvider,
  getCurrentAuthenticatedUser,
} from './firebaseClient';
import { DojoFlowApiError, DojoFlowHttpClient } from './httpClient';
import { createHttpsApiServiceProvider } from './httpsApiServiceProvider';
import {
  AppCheckTokenProvider,
  disconnectedAppCheckTokenProvider,
  disconnectedIdTokenProvider,
  FirebaseIdTokenProvider,
} from './tokenProviders';
import { DojoFlowDataService } from './types';

/**
 * DojoFLOW Web — Service Entry Point & Provider Selector
 *
 * Strictly isolates Demo Mode (`demoServiceProvider.ts`) from Live API Mode
 * (`httpsApiServiceProvider.ts`). Never falls back silently from API mode to demo data.
 *
 * Live API mode wires real Firebase Web Authentication ID tokens and optional
 * App Check tokens (enforcement OFF by default) ONLY when API URL and Firebase
 * Web App configuration for `gen-lang-client-0221706828` are valid.
 */

export interface CreateDojoFlowServiceOptions {
  config?: DojoFlowRuntimeConfig;
  modeOverride?: DojoFlowDataMode;
  idTokenProvider?: FirebaseIdTokenProvider;
  appCheckTokenProvider?: AppCheckTokenProvider;
  onSessionExpired?: (error: DojoFlowApiError) => void;
}

export function canActivateApiMode(options?: {
  config?: DojoFlowRuntimeConfig;
  idTokenProvider?: FirebaseIdTokenProvider;
}): boolean {
  const config = options?.config ?? getDojoFlowConfig();
  const idTokenProvider =
    options?.idTokenProvider ?? createFirebaseIdTokenProvider(config);
  return (
    config.isLiveModeReady &&
    !idTokenProvider.isPlaceholder
  );
}

export function createDojoFlowService(
  options?: CreateDojoFlowServiceOptions,
): DojoFlowDataService {
  const config = options?.config ?? getDojoFlowConfig();
  const activeMode = options?.modeOverride ?? config.dataMode;

  if (activeMode === 'api') {
    const idTokenProvider =
      options?.idTokenProvider ??
      (config.firebase.isConfigured
        ? createFirebaseIdTokenProvider(config)
        : disconnectedIdTokenProvider);

    const appCheckTokenProvider =
      options?.appCheckTokenProvider ??
      (config.appCheck.isConfigured
        ? createFirebaseAppCheckTokenProvider(config)
        : disconnectedAppCheckTokenProvider);

    const httpClient = new DojoFlowHttpClient({
      baseUrl: config.apiBaseUrl,
      timeoutMs: config.requestTimeoutMs,
      idTokenProvider,
      appCheckTokenProvider,
      onSessionExpired: options?.onSessionExpired,
    });

    return createHttpsApiServiceProvider(httpClient, {
      getAuthenticatedUser: () => getCurrentAuthenticatedUser(config),
    });
  }

  return createDemoServiceProvider();
}

export const dojoFlowConfig: DojoFlowRuntimeConfig = getDojoFlowConfig();

export const firebaseIdTokenProvider: FirebaseIdTokenProvider =
  createFirebaseIdTokenProvider(dojoFlowConfig);

export const dojoFlowService: DojoFlowDataService = createDojoFlowService({
  config: dojoFlowConfig,
  idTokenProvider: firebaseIdTokenProvider,
});

export {
  createFirebaseAppCheckTokenProvider,
  createFirebaseIdTokenProvider,
} from './firebaseClient';
export {
  DojoFlowApiError,
  DojoFlowHttpClient,
  isDojoFlowApiError,
} from './httpClient';
export {
  disconnectedAppCheckTokenProvider,
  disconnectedIdTokenProvider,
  generateIdempotencyKey,
  isValidIdempotencyKey,
} from './tokenProviders';
export type {
  AppCheckTokenProvider,
  FirebaseIdTokenProvider,
  TokenFetchOptions,
} from './tokenProviders';
export type {
  DojoFlowDataService,
  ServiceRequestOptions,
  SessionContext,
} from './types';
