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
 * Clean inline/floating feedback banner for Milestone 1+ write mutations.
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
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${
        isSuccess
          ? 'border-[#C2E3D1] bg-[#F2FAF5] text-[#165C3A]'
          : 'border-[#F1C5C8] bg-[#FDF2F3] text-[#971923]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F7A4D]" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9212B]" />
        )}
        <div className="min-w-0">
          <p className="font-semibold">{toast.title}</p>
          {toast.detail && (
            <p className="mt-0.5 text-[12px] opacity-90">{toast.detail}</p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
