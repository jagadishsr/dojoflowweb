import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { isDojoFlowApiError } from '../../services/httpClient';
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
  /** Optional callback to surface sanitized retrieval diagnostics to parent components (e.g. MediaUploader). */
  onLoadError?: (error: MediaLoadError | null) => void;
}

/**
 * Loads resource images strictly through the authenticated DojoFLOW HTTPS
 * Management API media proxy (`Authorization: Bearer <ID token>` + App Check
 * when configured) using `service.fetchMediaBlob` and revokes temporary blob
 * object URLs on change, retry, or unmount.
 *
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
  onLoadError,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<MediaLoadError | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const onLoadErrorRef = useRef(onLoadError);
  onLoadErrorRef.current = onLoadError;

  const trimmedMediaUrl = mediaUrl?.trim() ?? '';

  useEffect(() => {
    setLoadError(null);
    onLoadErrorRef.current?.(null);

    if (!trimmedMediaUrl || !service.fetchMediaBlob) {
      setObjectUrl(null);
      return;
    }

    const controller = new AbortController();
    let activeObjectUrl: string | null = null;
    let cancelled = false;

    service
      .fetchMediaBlob(trimmedMediaUrl, controller.signal)
      .then((blob) => {
        if (cancelled) return;
        if (!blob || blob.size === 0) {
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
        activeObjectUrl = URL.createObjectURL(blob);
        setObjectUrl(activeObjectUrl);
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
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [service, trimmedMediaUrl, refreshKey, retryToken]);

  if (objectUrl && !loadError) {
    return (
      <img
        src={objectUrl}
        alt={alt}
        data-media-status="loaded"
        className={`${className} shrink-0 border border-[#E7E5E0] bg-[#F7F6F3] object-cover`}
        onError={() => {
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
          className={`${className} flex shrink-0 items-center justify-center border border-[#F1C5C8] bg-[#FDF2F3] text-[#C9212B] hover:border-[#C9212B] transition-colors cursor-pointer`}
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
        className={`${className} flex shrink-0 items-center justify-center border border-[#F1C5C8] bg-[#FDF2F3] text-[#C9212B]`}
      >
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      data-media-status={trimmedMediaUrl ? 'loading' : 'empty'}
      className={`${className} flex shrink-0 items-center justify-center border border-[#E7E5E0] bg-[#F7F6F3] text-[11px] font-bold uppercase tracking-[0.03em] text-[#555B6A]`}
      aria-hidden="true"
    >
      {fallbackText.slice(0, 2)}
    </div>
  );
};
