import React, { useEffect } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { MutationErrorState } from '../../hooks/useIdempotentSubmit';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  note?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'neutral';
  submitting?: boolean;
  error?: MutationErrorState | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog for non-destructive Archive/Deactivate and
 * Reactivate lifecycle actions.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  note,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'neutral',
  submitting = false,
  error = null,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="fixed inset-0 bg-[#20232B]/45"
        onClick={() => {
          if (!submitting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[440px] rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                tone === 'danger'
                  ? 'bg-[#FDF2F3] text-[#C9212B]'
                  : 'bg-[#F7F6F3] text-[#20232B]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2
              id="confirm-dialog-title"
              className="text-[15.5px] font-bold tracking-[-0.015em] text-[#20232B]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#7B8190] hover:bg-[#F7F6F3] hover:text-[#20232B] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-[13.5px] leading-relaxed text-[#555B6A]">
            {description}
          </p>
          {note && (
            <p className="mt-3 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3 py-2 text-[12px] text-[#555B6A]">
              {note}
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] p-3 text-[12px] text-[#971923]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9212B]" />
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

        <div className="flex items-center justify-end gap-2.5 border-t border-[#EFECE6] bg-[#FBFBF9] px-5 py-3 rounded-b-xl">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex h-9 items-center rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className={`inline-flex h-9 items-center rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer ${
              tone === 'danger'
                ? 'bg-[#C9212B] hover:bg-[#971923]'
                : 'bg-[#20232B] hover:bg-[#323642]'
            }`}
          >
            {submitting ? 'Updating...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
