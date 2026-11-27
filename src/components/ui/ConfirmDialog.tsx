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
        className="fixed inset-0 bg-[#171614]/45 backdrop-blur-[1px]"
        onClick={() => {
          if (!submitting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[460px] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] shadow-[0_24px_60px_rgba(23,22,20,0.18)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDE8DE] bg-[#FAF8F4] px-6 py-4 rounded-t-lg">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                tone === 'danger'
                  ? 'bg-[#FBF1EF] text-[#B92922]'
                  : 'bg-[#F4F1EA] text-[#171614]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2
              id="confirm-dialog-title"
              className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#171614]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#787268] hover:bg-[#F4F1EA] hover:text-[#171614] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-[#534F49]">
            {description}
          </p>
          {note && (
            <p className="mt-4 rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#534F49]">
              {note}
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] p-3.5 text-[12.5px] text-[#911E19]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B92922]" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {error.code ? `${error.code}: ` : ''}
                    {error.message}
                  </p>
                  {error.requestId && (
                    <p className="mt-1 font-mono-tabular text-[11px] text-[#787268]">
                      Request ID: {error.requestId}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 rounded-b-lg border-t border-[#EDE8DE] bg-[#FAF8F4] px-6 py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex h-9 items-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#534F49] hover:border-[#171614] hover:text-[#171614] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className={`inline-flex h-9 items-center rounded-md px-4 text-[13px] font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap ${
              tone === 'danger'
                ? 'bg-[#B92922] hover:bg-[#911E19]'
                : 'bg-[#171614] hover:bg-[#2E2B27]'
            }`}
          >
            {submitting ? 'Updating...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
