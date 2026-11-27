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
    <div className="rounded-xl border border-[#E7E5E0] bg-[#FBFBF9] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <AuthenticatedApiImage
            service={service}
            mediaUrl={activeMediaUrl}
            alt={label}
            fallbackText={fallbackText}
            className="h-12 w-12 rounded-xl"
            refreshKey={refreshKey + localRefresh}
            onLoadError={setLoadError}
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#20232B]">{label}</p>
            <p className="mt-0.5 text-[11.5px] text-[#7B8190]">{helperText}</p>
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
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#20232B] hover:border-[#20232B] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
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
          className="mt-3 flex items-center gap-1.5 text-[12px] font-medium text-[#1F7A4D]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{successNote}</span>
        </div>
      )}

      {loadError && !uploading && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-[#E9D2A6] bg-[#FFFBF2] px-3 py-2 text-[12px] text-[#7A4B0B]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B46312]" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {loadError.code}: {loadError.message}
                </p>
                {loadError.requestId && (
                  <p className="mt-0.5 text-[11px] text-[#7B8190] tabular-nums">
                    Request ID: {loadError.requestId}
                  </p>
                )}
              </div>
            </div>
            {loadError.retryable && (
              <button
                type="button"
                onClick={() => setLocalRefresh((prev) => prev + 1)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E9D2A6] bg-[#FFFFFF] px-2 py-1 text-[11px] font-semibold text-[#7A4B0B] hover:border-[#B46312] cursor-pointer"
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
          className="mt-3 rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] px-3 py-2 text-[12px] text-[#971923]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9212B]" />
            <div className="min-w-0">
              <p className="font-semibold">
                {error.code ? `${error.code}: ` : ''}
                {error.message}
              </p>
              {error.requestId && (
                <p className="mt-0.5 text-[11px] text-[#7B8190] tabular-nums">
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
