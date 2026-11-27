import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { MutationErrorState } from '../../hooks/useIdempotentSubmit';

interface FormDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  submitting?: boolean;
  /** Prevents accidental drawer closure during out-of-band operations such as media uploads. */
  busy?: boolean;
  error?: MutationErrorState | null;
  submitLabel?: string;
  cancelLabel?: string;
  submitDisabled?: boolean;
  /** Optional status notice shown on the left side of the sticky footer (e.g. "Photo saved"). */
  footerNotice?: string | null;
  /**
   * When true (e.g. media was uploaded in this session and no form text fields changed),
   * highlights an active Done button so the user can finish cleanly without submitting an empty PATCH.
   */
  primaryDoneAction?: boolean;
  formId: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable DojoFLOW slide-over drawer for Create / Edit administration forms.
 * Keeps full responsive usability on desktop and mobile while preserving
 * DojoFLOW typography, border geometry, and color hierarchy.
 */
export const FormDrawer: React.FC<FormDrawerProps> = ({
  open,
  title,
  subtitle,
  submitting = false,
  busy = false,
  error = null,
  submitLabel = 'Save changes',
  cancelLabel = 'Cancel',
  submitDisabled = false,
  footerNotice = null,
  primaryDoneAction = false,
  formId,
  onClose,
  children,
}) => {
  const isLocked = submitting || busy;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLocked) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isLocked, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${formId}-drawer-title`}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#20232B]/40 transition-opacity"
        onClick={() => {
          if (!isLocked) onClose();
        }}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 flex h-full w-full max-w-[580px] flex-col border-l border-[#E7E5E0] bg-[#FFFFFF] shadow-xl">
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFECE6] px-6 py-4">
          <div className="min-w-0">
            <h2
              id={`${formId}-drawer-title`}
              className="text-[17px] font-bold tracking-[-0.015em] text-[#20232B]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12.5px] text-[#555B6A]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            disabled={isLocked}
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E7E5E0] bg-[#FBFBF9] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] p-3.5 text-[12.5px] text-[#971923]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9212B]" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#971923]">
                    {error.code ? `${error.code}: ` : ''}
                    {error.message}
                  </p>
                  {error.requestId && (
                    <p className="mt-1 text-[11.5px] text-[#7B8190] tabular-nums">
                      Request ID: {error.requestId}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {children}
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] bg-[#FBFBF9] px-6 py-3.5">
          <div className="min-w-0">
            {footerNotice && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1F7A4D]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{footerNotice}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            {primaryDoneAction ? (
              <>
                <button
                  type="submit"
                  form={formId}
                  disabled={true}
                  title="No profile field changes to save."
                  className="inline-flex h-9 items-center rounded-lg border border-[#E7E5E0] bg-[#F3F2EE] px-4 text-[13px] font-semibold text-[#7B8190] cursor-not-allowed"
                >
                  {submitLabel}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={onClose}
                  className="inline-flex h-9 items-center rounded-lg bg-[#20232B] px-4 text-[13px] font-semibold text-white hover:bg-[#323743] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={onClose}
                  className="inline-flex h-9 items-center rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {cancelLabel}
                </button>
                <button
                  type="submit"
                  form={formId}
                  disabled={isLocked || submitDisabled}
                  className="inline-flex h-9 items-center rounded-lg bg-[#C9212B] px-4 text-[13px] font-semibold text-white hover:bg-[#971923] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Saving...' : submitLabel}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
