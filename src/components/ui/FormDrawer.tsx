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
 * Reusable DojoFLOW architectural slide-over drawer for Create / Edit forms.
 * Maintains warm washi/ivory hierarchy, Shippori Mincho headings, and generous spacing
 * while preserving busy/upload lock and Done-vs-Save semantics.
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
        className="fixed inset-0 bg-[#171614]/45 backdrop-blur-[1px] transition-opacity"
        onClick={() => {
          if (!isLocked) onClose();
        }}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 flex h-full w-full max-w-[600px] flex-col border-l border-[#E6E0D5] bg-[#FFFFFF] shadow-[0_24px_60px_rgba(23,22,20,0.18)]">
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EDE8DE] bg-[#FAF8F4] px-7 py-5">
          <div className="min-w-0">
            <h2
              id={`${formId}-drawer-title`}
              className="font-display text-[20px] font-bold tracking-[-0.015em] text-[#171614]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-[13px] leading-relaxed text-[#534F49]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={isLocked}
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#171614] hover:text-[#171614] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-7 py-6">
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] p-4 text-[13px] text-[#911E19]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B92922]" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#911E19]">
                    {error.code ? `${error.code}: ` : ''}
                    {error.message}
                  </p>
                  {error.requestId && (
                    <p className="mt-1 font-mono-tabular text-[11.5px] text-[#787268]">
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDE8DE] bg-[#FAF8F4] px-7 py-4">
          <div className="min-w-0">
            {footerNotice && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F6B48]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{footerNotice}</span>
              </span>
            )}
          </div>
          <div className="ml-auto flex items-center gap-3">
            {primaryDoneAction ? (
              <>
                <button
                  type="submit"
                  form={formId}
                  disabled={true}
                  title="No profile field changes to save."
                  className="inline-flex h-10 items-center rounded-md border border-[#E6E0D5] bg-[#F4F1EA] px-4 text-[13.5px] font-semibold text-[#787268] cursor-not-allowed whitespace-nowrap"
                >
                  {submitLabel}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={onClose}
                  className="inline-flex h-10 items-center rounded-md bg-[#171614] px-5 text-[13.5px] font-semibold text-white hover:bg-[#2E2B27] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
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
                  className="inline-flex h-10 items-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#534F49] hover:border-[#171614] hover:text-[#171614] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {cancelLabel}
                </button>
                <button
                  type="submit"
                  form={formId}
                  disabled={isLocked || submitDisabled}
                  className="inline-flex h-10 items-center rounded-md bg-[#B92922] px-5 text-[13.5px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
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
