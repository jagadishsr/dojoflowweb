import { isValidApiBaseUrl } from '../config/env';
import { ApiErrorCode, ApiErrorResponse } from '../types/api';
import {
  AppCheckTokenProvider,
  disconnectedAppCheckTokenProvider,
  disconnectedIdTokenProvider,
  FirebaseIdTokenProvider,
  isValidIdempotencyKey,
} from './tokenProviders';

/**
 * Centralized HTTP Client for the DojoFLOW HTTPS Management API
 *
 * Implements the exact request/response conventions documented in
 * DOJOFLOW_WEB_INTEGRATION_REFERENCE.md:
 * - Authorization: Bearer <Firebase ID token>
 * - X-Firebase-AppCheck: <App Check token> (attached only when provider returns a token)
 * - Content-Type: application/json (omitted for multipart FormData)
 * - Idempotency-Key (16-128 printable ASCII) for POST collection creates
 * - Request cancellation (external AbortSignal) and timeout
 * - Single forced token-refresh retry on HTTP 401 UNAUTHENTICATED
 * - Standardized DojoFlowApiError preserving status, code, and requestId
 */

export type ClientErrorCode =
  | ApiErrorCode
  | 'API_NOT_CONFIGURED'
  | 'AUTH_DISCONNECTED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'INVALID_RESPONSE'
  | 'INVALID_IDEMPOTENCY_KEY';

export class DojoFlowApiError extends Error {
  public readonly status: number;
  public readonly code: ClientErrorCode | string;
  public readonly requestId?: string;
  public readonly retryable: boolean;

  constructor(params: {
    message: string;
    status: number;
    code: ClientErrorCode | string;
    requestId?: string;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'DojoFlowApiError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
    this.retryable =
      params.retryable ??
      (params.status >= 500 ||
        params.code === 'NETWORK_ERROR' ||
        params.code === 'TIMEOUT');
  }
}

export function isDojoFlowApiError(error: unknown): error is DojoFlowApiError {
  return error instanceof DojoFlowApiError;
}

export interface HttpClientConfig {
  baseUrl: string;
  timeoutMs?: number;
  idTokenProvider?: FirebaseIdTokenProvider;
  appCheckTokenProvider?: AppCheckTokenProvider;
  onSessionExpired?: (error: DojoFlowApiError) => void;
}

export interface HttpRequestOptions {
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function isApiErrorEnvelope(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }
  const err = (value as { error?: unknown }).error;
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { code?: unknown }).code === 'string' &&
    typeof (err as { message?: unknown }).message === 'string'
  );
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | undefined | null>,
): string {
  const normalizedBase = baseUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${normalizedBase}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).length > 0) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export class DojoFlowHttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly idTokenProvider: FirebaseIdTokenProvider;
  private readonly appCheckTokenProvider: AppCheckTokenProvider;
  private readonly onSessionExpired?: (error: DojoFlowApiError) => void;

  constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl.trim().replace(/\/+$/, '');
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.idTokenProvider = config.idTokenProvider ?? disconnectedIdTokenProvider;
    this.appCheckTokenProvider =
      config.appCheckTokenProvider ?? disconnectedAppCheckTokenProvider;
    this.onSessionExpired = config.onSessionExpired;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async get<T>(path: string, options?: HttpRequestOptions): Promise<T> {
    return this.requestJson<T>('GET', path, undefined, options);
  }

  public async post<T>(
    path: string,
    body: unknown,
    options?: HttpRequestOptions,
  ): Promise<T> {
    if (!options?.idempotencyKey || !isValidIdempotencyKey(options.idempotencyKey)) {
      throw new DojoFlowApiError({
        status: 0,
        code: 'INVALID_IDEMPOTENCY_KEY',
        message:
          'Collection POST creates require an Idempotency-Key of 16 to 128 printable ASCII characters.',
        retryable: false,
      });
    }
    return this.requestJson<T>('POST', path, body, options);
  }

  public async patch<T>(
    path: string,
    body: unknown,
    options?: HttpRequestOptions,
  ): Promise<T> {
    return this.requestJson<T>('PATCH', path, body, options);
  }

  public async delete<T>(path: string, options?: HttpRequestOptions): Promise<T> {
    return this.requestJson<T>('DELETE', path, undefined, options);
  }

  public async postMultipart<T>(
    path: string,
    formData: FormData,
    options?: HttpRequestOptions,
  ): Promise<T> {
    const response = await this.executeWithAuthRetry(
      'POST',
      path,
      formData,
      options,
      false,
    );
    return this.parseJsonResponse<T>(response);
  }

  public async getBinary(
    path: string,
    options?: HttpRequestOptions,
  ): Promise<Blob> {
    const response = await this.executeWithAuthRetry(
      'GET',
      path,
      undefined,
      options,
      false,
      'image/*, application/octet-stream',
    );
    return response.blob();
  }

  private async requestJson<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    options?: HttpRequestOptions,
  ): Promise<T> {
    const serializedBody = body !== undefined ? JSON.stringify(body) : undefined;
    const response = await this.executeWithAuthRetry(
      method,
      path,
      serializedBody,
      options,
      body !== undefined,
      'application/json',
    );
    return this.parseJsonResponse<T>(response);
  }

  private async executeWithAuthRetry(
    method: string,
    path: string,
    body: BodyInit | undefined,
    options: HttpRequestOptions | undefined,
    isJsonBody: boolean,
    acceptHeader = 'application/json',
  ): Promise<Response> {
    if (!isValidApiBaseUrl(this.baseUrl)) {
      throw new DojoFlowApiError({
        status: 0,
        code: 'API_NOT_CONFIGURED',
        message:
          'VITE_DOJOFLOW_API_BASE_URL is missing or invalid. Configure a valid HTTPS Management API URL before enabling API mode.',
        retryable: false,
      });
    }

    if (this.idTokenProvider.isPlaceholder) {
      throw new DojoFlowApiError({
        status: 401,
        code: 'AUTH_DISCONNECTED',
        message:
          'Firebase Authentication is currently disconnected. Connect a Firebase ID token provider before issuing live API requests.',
        retryable: false,
      });
    }

    const attempt = async (forceRefreshToken: boolean): Promise<Response> => {
      const idToken = await this.idTokenProvider.getIdToken({
        forceRefresh: forceRefreshToken,
      });

      if (!idToken) {
        throw new DojoFlowApiError({
          status: 401,
          code: 'AUTH_DISCONNECTED',
          message:
            'Firebase Authentication is currently disconnected. Connect a Firebase ID token provider before issuing live API requests.',
          retryable: false,
        });
      }

      const appCheckToken = this.appCheckTokenProvider.isPlaceholder
        ? null
        : await this.appCheckTokenProvider.getAppCheckToken({
            forceRefresh: forceRefreshToken,
          });

      const headers = new Headers();
      headers.set('Authorization', `Bearer ${idToken}`);
      headers.set('Accept', acceptHeader);

      if (isJsonBody) {
        headers.set('Content-Type', 'application/json');
      }

      if (appCheckToken) {
        headers.set('X-Firebase-AppCheck', appCheckToken);
      }

      if (options?.idempotencyKey) {
        headers.set('Idempotency-Key', options.idempotencyKey);
      }

      const controller = new AbortController();
      const timeoutMs = options?.timeoutMs ?? this.timeoutMs;
      let timedOut = false;

      const onExternalAbort = () => controller.abort();
      if (options?.signal) {
        if (options.signal.aborted) {
          throw new DojoFlowApiError({
            status: 0,
            code: 'ABORTED',
            message: 'Request was cancelled.',
            retryable: false,
          });
        }
        options.signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      try {
        const url = buildUrl(this.baseUrl, path, options?.query);
        const response = await fetch(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (!response.ok) {
          throw await this.buildHttpError(response);
        }

        return response;
      } catch (err) {
        if (isDojoFlowApiError(err)) {
          throw err;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (timedOut) {
            throw new DojoFlowApiError({
              status: 0,
              code: 'TIMEOUT',
              message: `Request timed out after ${timeoutMs}ms.`,
              retryable: true,
            });
          }
          throw new DojoFlowApiError({
            status: 0,
            code: 'ABORTED',
            message: 'Request was cancelled.',
            retryable: false,
          });
        }
        throw new DojoFlowApiError({
          status: 0,
          code: 'NETWORK_ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Network request failed. Check connectivity and CORS configuration.',
          retryable: true,
        });
      } finally {
        clearTimeout(timeoutId);
        if (options?.signal) {
          options.signal.removeEventListener('abort', onExternalAbort);
        }
      }
    };

    try {
      return await attempt(false);
    } catch (error) {
      // Section 6 of reference: On 401 UNAUTHENTICATED, refresh Firebase ID token once then retry.
      // Never auto-retry 403/404/409/422 or AUTH_DISCONNECTED.
      if (
        isDojoFlowApiError(error) &&
        error.status === 401 &&
        error.code === 'UNAUTHENTICATED'
      ) {
        try {
          return await attempt(true);
        } catch (retryError) {
          if (
            isDojoFlowApiError(retryError) &&
            retryError.status === 401 &&
            retryError.code === 'UNAUTHENTICATED'
          ) {
            this.onSessionExpired?.(retryError);
          }
          throw retryError;
        }
      }
      throw error;
    }
  }

  private async buildHttpError(response: Response): Promise<DojoFlowApiError> {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }

    if (isApiErrorEnvelope(parsed)) {
      const { code, message, requestId } = parsed.error;
      return new DojoFlowApiError({
        status: response.status,
        code,
        message,
        requestId,
        retryable: response.status >= 500,
      });
    }

    return new DojoFlowApiError({
      status: response.status,
      code: response.status >= 500 ? 'INTERNAL' : 'INVALID_RESPONSE',
      message: `API request failed with HTTP ${response.status}.`,
      retryable: response.status >= 500,
    });
  }

  private async parseJsonResponse<T>(response: Response): Promise<T> {
    try {
      return (await response.json()) as T;
    } catch {
      throw new DojoFlowApiError({
        status: response.status,
        code: 'INVALID_RESPONSE',
        message: 'API returned a non-JSON response payload.',
        retryable: false,
      });
    }
  }
}
