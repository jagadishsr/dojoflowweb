import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RotateCw,
  Upload,
} from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
} from '../../hooks/useIdempotentSubmit';
import { invalidateAuthenticatedMediaUrl } from '../../services/mediaCache';
import { DojoFlowDataService } from '../../services/types';
import { MediaKind, MediaUploadItem } from '../../types/api';
import {
  AuthenticatedApiImage,
  MediaLoadError,
} from './AuthenticatedApiImage';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MiB per API contract

interface MediaUploaderProps {
  service: DojoFlowDataService;
  orgId: string;
  kind: MediaKind;
  resourceId: string;
  dojoId?: string;
  currentMediaUrl?: string;
  fallbackText: string;
  label: string;
  mediaLabel?: string;
  helperText?: string;
  disabled?: boolean;
  refreshKey?: number;
  onUploaded: (item: MediaUploadItem) => void;
  /** Notifies parent drawer whenever an upload starts or settles to prevent accidental closure mid-upload. */
  onUploadingChange?: (uploading: boolean) => void;
}

/**
 * Authenticated media uploader submitting strictly through the HTTPS Management
 * API media proxy (`POST /v1/organizations/:orgId/media`).
 * Never touches Firebase Storage SDK directly and never persists blob/proxy URLs
 * into Firestore.
 */
export const MediaUploader: React.FC<MediaUploaderProps> = ({
  service,
  orgId,
  kind,
  resourceId,
  dojoId,
  currentMediaUrl,
  fallbackText,
  label,
  mediaLabel = 'Logo',
  helperText = 'JPEG, PNG, or WebP up to 5 MB. Stored via authenticated Management API.',
  disabled = false,
  refreshKey = 0,
  onUploaded,
  onUploadingChange,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevResourceIdRef = useRef<string>(resourceId);
  const prevMediaUrlRef = useRef<string | undefined>(currentMediaUrl);
  const onUploadingChangeRef = useRef(onUploadingChange);
  onUploadingChangeRef.current = onUploadingChange;

  const [uploading, setUploading] = useState(false);
  const [localRefresh, setLocalRefresh] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(
    currentMediaUrl,
  );
  const [error, setError] = useState<MutationErrorState | null>(null);
  const [loadError, setLoadError] = useState<MediaLoadError | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    const resourceChanged = prevResourceIdRef.current !== resourceId;
    const mediaUrlChanged = prevMediaUrlRef.current !== currentMediaUrl;

    if (resourceChanged) {
      prevResourceIdRef.current = resourceId;
      prevMediaUrlRef.current = currentMediaUrl;
      setPreviewUrl(currentMediaUrl);
      setError(null);
      setLoadError(null);
      setSuccessNote(null);
      setLocalRefresh(0);
      return;
    }

    if (mediaUrlChanged) {
      prevMediaUrlRef.current = currentMediaUrl;
      setPreviewUrl(currentMediaUrl);
    }
  }, [resourceId, currentMediaUrl]);

  useEffect(() => {
    return () => {
      onUploadingChangeRef.current?.(false);
    };
  }, []);

  const canUpload = Boolean(
    !disabled &&
      service.mode === 'api' &&
      service.uploadMedia &&
      orgId &&
      resourceId,
  );

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    // Reset input value so re-selecting the same file after a retry fires onChange
    event.target.value = '';
    if (!file || !canUpload || !service.uploadMedia) return;

    setError(null);
    setSuccessNote(null);

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Please select a JPEG, PNG, or WebP image file.',
      });
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError({
        code: 'FILE_TOO_LARGE',
        message: 'Selected image exceeds the 5 MB upload limit.',
      });
      return;
    }

    setUploading(true);
    onUploadingChangeRef.current?.(true);
    try {
      const uploaded = await service.uploadMedia(orgId, {
        kind,
        resourceId,
        dojoId,
        file,
        fileName: file.name,
      });
      invalidateAuthenticatedMediaUrl(service, uploaded.mediaUrl);
      if (currentMediaUrl && currentMediaUrl !== uploaded.mediaUrl) {
        invalidateAuthenticatedMediaUrl(service, currentMediaUrl);
      }
      setLoadError(null);
      setPreviewUrl(uploaded.mediaUrl);
      setLocalRefresh((prev) => prev + 1);
      setSuccessNote(`${mediaLabel} saved and linked.`);
      onUploaded(uploaded);
    } catch (err: unknown) {
      setError(formatMutationError(err));
    } finally {
      setUploading(false);
      onUploadingChangeRef.current?.(false);
    }
  };

  const activeMediaUrl = previewUrl ?? currentMediaUrl;

  return (
    <div className="rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <AuthenticatedApiImage
            service={service}
            mediaUrl={activeMediaUrl}
            alt={label}
            fallbackText={fallbackText}
            className="h-12 w-12 rounded-md"
            refreshKey={refreshKey + localRefresh}
            eager
            onLoadError={setLoadError}
          />
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[#171614]">{label}</p>
            <p className="mt-0.5 text-[12px] text-[#787268]">{helperText}</p>
          </div>
        </div>

        <div className="shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            disabled={!canUpload || uploading}
          />
          <button
            type="button"
            disabled={!canUpload || uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#171614] hover:border-[#171614] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>
              {uploading
                ? 'Uploading...'
                : activeMediaUrl
                  ? `Replace ${mediaLabel}`
                  : `Upload ${mediaLabel}`}
            </span>
          </button>
        </div>
      </div>

      {successNote && (
        <div
          role="status"
          className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-[#1F6B48]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{successNote}</span>
        </div>
      )}

      {loadError && !uploading && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-[#E8CFA4] bg-[#FDF6EB] px-3.5 py-2.5 text-[12.5px] text-[#7A4309]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A55A10]" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {loadError.code}: {loadError.message}
                </p>
                {loadError.requestId && (
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-[#787268]">
                    Request ID: {loadError.requestId}
                  </p>
                )}
              </div>
            </div>
            {loadError.retryable && (
              <button
                type="button"
                onClick={() => setLocalRefresh((prev) => prev + 1)}
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[#E8CFA4] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-semibold text-[#7A4309] hover:border-[#A55A10] cursor-pointer"
              >
                <RotateCw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-3.5 py-2.5 text-[12.5px] text-[#911E19]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B92922]" />
            <div className="min-w-0">
              <p className="font-semibold">
                {error.code ? `${error.code}: ` : ''}
                {error.message}
              </p>
              {error.requestId && (
                <p className="mt-0.5 font-mono-tabular text-[11px] text-[#787268]">
                  Request ID: {error.requestId}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
