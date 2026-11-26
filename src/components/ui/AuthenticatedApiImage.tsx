import React, { useEffect, useState } from 'react';
import { DojoFlowDataService } from '../../services/types';

interface AuthenticatedApiImageProps {
  service: DojoFlowDataService;
  mediaUrl?: string;
  alt: string;
  fallbackText: string;
  className?: string;
  /** Increment to force re-fetching bytes from the authenticated proxy after an upload. */
  refreshKey?: number;
}

/**
 * Loads resource images strictly through the authenticated DojoFLOW HTTPS
 * Management API media proxy (`Authorization: Bearer <ID token>`) using
 * `service.fetchMediaBlob` and revokes object URLs on unmount.
 *
 * Never uses direct Firebase Storage URLs or unauthenticated `<img src>` tags
 * for protected `/v1/organizations/:orgId/media/...` endpoints.
 */
export const AuthenticatedApiImage: React.FC<AuthenticatedApiImageProps> = ({
  service,
  mediaUrl,
  alt,
  fallbackText,
  className = 'h-9 w-9 rounded-lg',
  refreshKey = 0,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);

    if (!mediaUrl || !service.fetchMediaBlob) {
      setObjectUrl(null);
      return;
    }

    const controller = new AbortController();
    let activeObjectUrl: string | null = null;
    let cancelled = false;

    service
      .fetchMediaBlob(mediaUrl, controller.signal)
      .then((blob) => {
        if (cancelled) return;
        if (!blob || blob.size === 0) {
          setObjectUrl(null);
          return;
        }
        activeObjectUrl = URL.createObjectURL(blob);
        setObjectUrl(activeObjectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setObjectUrl(null);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [service, mediaUrl, refreshKey]);

  if (objectUrl && !failed) {
    return (
      <img
        src={objectUrl}
        alt={alt}
        className={`${className} shrink-0 border border-[#E7E5E0] bg-[#F7F6F3] object-cover`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`${className} flex shrink-0 items-center justify-center border border-[#E7E5E0] bg-[#F7F6F3] text-[11px] font-bold uppercase tracking-[0.03em] text-[#555B6A]`}
      aria-hidden="true"
    >
      {fallbackText.slice(0, 2)}
    </div>
  );
};
