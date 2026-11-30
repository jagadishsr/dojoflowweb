import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { isDojoFlowApiError } from '../../services/httpClient';
import {
  AcquiredMediaHandle,
  acquireAuthenticatedMedia,
  invalidateAuthenticatedMediaUrl,
} from '../../services/mediaCache';
import { DojoFlowDataService } from '../../services/types';

export interface MediaLoadError {
  readonly code: string;
  readonly message: string;
  readonly retryable: boolean;
  readonly requestId?: string;
}

/**
 * Produces a strictly sanitized, non-sensitive diagnostic error for failed
 * authenticated media proxy retrieval. Never reflects raw URLs, Firebase
 * download tokens, or Firebase ID tokens.
 */
export function formatSafeMediaLoadError(error: unknown): MediaLoadError {
  if (isDojoFlowApiError(error)) {
    const code = error.code || `HTTP_${error.status}`;
    const requestId = error.requestId;

    if (
      error.status === 401 ||
      code === 'UNAUTHENTICATED' ||
      code === 'AUTH_DISCONNECTED' ||
      code === 'APPCHECK_REQUIRED' ||
      code === 'APPCHECK_INVALID'
    ) {
      return {
        code,
        message: 'Authorization failed while loading image. Refresh your session or retry.',
        retryable: true,
        requestId,
      };
    }

    if (error.status === 403 || code === 'ACCESS_DENIED') {
      return {
        code,
        message: 'Access denied when retrieving this image through the Management API.',
        retryable: false,
        requestId,
      };
    }

    if (
      error.status === 404 ||
      code === 'MEDIA_UNAVAILABLE' ||
      code === 'NOT_FOUND'
    ) {
      return {
        code: code === 'NOT_FOUND' ? 'MEDIA_UNAVAILABLE' : code,
        message: 'Stored image could not be retrieved from the Management API.',
        retryable: true,
        requestId,
      };
    }

    if (code === 'INVALID_MEDIA_URL') {
      return {
        code,
        message: 'Image URL is not a valid authenticated Management API proxy path.',
        retryable: false,
        requestId,
      };
    }

    if (code === 'TIMEOUT' || code === 'NETWORK_ERROR' || error.status >= 500) {
      return {
        code,
        message: 'Unable to load image from the Management API. Please retry.',
        retryable: true,
        requestId,
      };
    }

    return {
      code,
      message: 'Image retrieval failed through the Management API.',
      retryable: error.retryable,
      requestId,
    };
  }

  return {
    code: 'MEDIA_LOAD_FAILED',
    message: 'Unable to load image from the Management API. Please retry.',
    retryable: true,
  };
}

interface AuthenticatedApiImageProps {
  service: DojoFlowDataService;
  mediaUrl?: string;
  alt: string;
  fallbackText: string;
  className?: string;
  /** Increment to force re-fetching bytes from the authenticated proxy after an upload. */
  refreshKey?: number;
  /** Set true to skip IntersectionObserver gating for immediately prominent portraits (e.g. open drawers). */
  eager?: boolean;
  /** Optional callback to surface sanitized retrieval diagnostics to parent components (e.g. MediaUploader). */
  onLoadError?: (error: MediaLoadError | null) => void;
}

/**
 * Loads resource images strictly through the authenticated DojoFLOW HTTPS
 * Management API media proxy (`Authorization: Bearer <ID token>` + App Check
 * when configured) using the private session-scoped in-memory media cache
 * (`acquireAuthenticatedMedia`).
 *
 * - Deduplicates concurrent requests and caches decoded blobs strictly in-memory
 *   per active session (never in localStorage/Cache API).
 * - Uses IntersectionObserver lazy gating (`200px` rootMargin) for long lists.
 * - Distinguishes genuinely missing photos (clean initials fallback) from failed
 *   image retrieval (distinct error indicator + retryable action/callback).
 * - Never uses direct Firebase Storage URLs or unauthenticated `<img src>` tags
 *   for protected `/v1/organizations/:orgId/media/...` endpoints.
 */
export const AuthenticatedApiImage: React.FC<AuthenticatedApiImageProps> = ({
  service,
  mediaUrl,
  alt,
  fallbackText,
  className = 'h-9 w-9 rounded-lg',
  refreshKey = 0,
  eager = false,
  onLoadError,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<MediaLoadError | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);
  const [isVisible, setIsVisible] = useState<boolean>(
    () => eager || typeof IntersectionObserver === 'undefined',
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const onLoadErrorRef = useRef(onLoadError);
  onLoadErrorRef.current = onLoadError;
  const lastRefreshKeyRef = useRef<number>(refreshKey);

  const trimmedMediaUrl = mediaUrl?.trim() ?? '';

  useEffect(() => {
    if (eager || isVisible || !trimmedMediaUrl) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const target = containerRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(target);

    return () => observer.disconnect();
  }, [eager, isVisible, trimmedMediaUrl]);

  useEffect(() => {
    setLoadError(null);
    onLoadErrorRef.current?.(null);

    if (!trimmedMediaUrl || !service.fetchMediaBlob) {
      setObjectUrl(null);
      return;
    }

    if (!isVisible && !eager) {
      return;
    }

    const refreshIncremented = refreshKey !== lastRefreshKeyRef.current;
    lastRefreshKeyRef.current = refreshKey;
    const bypassCache = refreshIncremented || retryToken > 0;

    const controller = new AbortController();
    let activeHandle: AcquiredMediaHandle | null = null;
    let cancelled = false;

    acquireAuthenticatedMedia(service, trimmedMediaUrl, {
      bypassCache,
      signal: controller.signal,
    })
      .then((handle) => {
        if (cancelled) {
          handle?.release();
          return;
        }
        if (!handle || !handle.objectUrl || handle.sizeBytes === 0) {
          handle?.release();
          const emptyErr: MediaLoadError = {
            code: 'MEDIA_UNAVAILABLE',
            message: 'The server returned an empty image payload. Please retry.',
            retryable: true,
          };
          setObjectUrl(null);
          setLoadError(emptyErr);
          onLoadErrorRef.current?.(emptyErr);
          return;
        }
        activeHandle = handle;
        setObjectUrl(handle.objectUrl);
        setLoadError(null);
        onLoadErrorRef.current?.(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isDojoFlowApiError(err) && err.code === 'ABORTED') {
          return;
        }
        const safeErr = formatSafeMediaLoadError(err);
        setObjectUrl(null);
        setLoadError(safeErr);
        onLoadErrorRef.current?.(safeErr);
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (activeHandle) {
        activeHandle.release();
      }
    };
  }, [service, trimmedMediaUrl, refreshKey, retryToken, isVisible, eager]);

  if (objectUrl && !loadError) {
    return (
      <img
        src={objectUrl}
        alt={alt}
        decoding="async"
        data-media-status="loaded"
        className={`${className} shrink-0 border border-[#E6E0D5] bg-[#F4F1EA] object-cover`}
        onError={() => {
          invalidateAuthenticatedMediaUrl(service, trimmedMediaUrl);
          const decodeErr: MediaLoadError = {
            code: 'MEDIA_DECODE_ERROR',
            message: 'The downloaded image could not be displayed. Please retry.',
            retryable: true,
          };
          setLoadError(decodeErr);
          setObjectUrl(null);
          onLoadErrorRef.current?.(decodeErr);
        }}
      />
    );
  }

  if (loadError) {
    const tooltip = `${loadError.code}: ${loadError.message}${loadError.retryable ? ' Click to retry.' : ''}`;
    if (loadError.retryable && !onLoadError) {
      return (
        <button
          type="button"
          onClick={() => setRetryToken((prev) => prev + 1)}
          title={tooltip}
          aria-label={`Retry loading ${alt} (${loadError.code})`}
          data-media-status="error"
          data-media-error-code={loadError.code}
          className={`${className} flex shrink-0 items-center justify-center border border-[#EBC4BF] bg-[#FBF1EF] text-[#B92922] hover:border-[#B92922] transition-colors cursor-pointer`}
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      );
    }

    return (
      <div
        role="img"
        title={tooltip}
        aria-label={`${alt} failed to load (${loadError.code})`}
        data-media-status="error"
        data-media-error-code={loadError.code}
        className={`${className} flex shrink-0 items-center justify-center border border-[#EBC4BF] bg-[#FBF1EF] text-[#B92922]`}
      >
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-media-status={trimmedMediaUrl ? 'loading' : 'empty'}
      className={`${className} flex shrink-0 items-center justify-center border border-[#E6E0D5] bg-[#F4F1EA] text-[11px] font-bold uppercase tracking-[0.04em] text-[#534F49]`}
      aria-hidden="true"
    >
      {fallbackText.slice(0, 2)}
    </div>
  );
};
