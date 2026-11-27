import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  title: string;
  detail?: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  autoDismissMs?: number;
}

/**
 * Quiet, authoritative status banner aligned with DojoFLOW's hairline surface language.
 */
export const ToastBanner: React.FC<ToastBannerProps> = ({
  toast,
  onDismiss,
  autoDismissMs = 6000,
}) => {
  useEffect(() => {
    if (!toast || toast.tone === 'error' || autoDismissMs <= 0) return;
    const timer = window.setTimeout(onDismiss, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [toast, autoDismissMs, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.tone === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start justify-between gap-3 rounded-lg border px-5 py-3.5 text-[13.5px] ${
        isSuccess
          ? 'border-[#C1DFCE] bg-[#EDF6F1] text-[#175237]'
          : 'border-[#EBC4BF] bg-[#FBF1EF] text-[#911E19]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F6B48]" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B92922]" />
        )}
        <div className="min-w-0">
          <p className="font-semibold">{toast.title}</p>
          {toast.detail && (
            <p className="mt-0.5 text-[12.5px] leading-relaxed opacity-90">
              {toast.detail}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
