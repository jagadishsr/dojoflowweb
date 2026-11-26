import React from 'react';
import { LogOut, RefreshCw } from 'lucide-react';
import { isDojoFlowApiError } from '../../services/httpClient';
import { DojoFlowLogo } from './DojoFlowLogo';

interface ErrorStateProps {
  error: Error;
  title?: string;
  onRetry?: () => void;
  onReauthenticate?: () => void;
  onSignOut?: () => void;
}

export function isCorsOriginDeniedError(error: unknown): boolean {
  if (!isDojoFlowApiError(error)) {
    return false;
  }
  return (
    (error.status === 403 || error.code === 'ACCESS_DENIED') &&
    /origin/i.test(error.message)
  );
}

function getCurrentBrowserOrigin(): string {
  return typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : '';
}

function describeError(error: Error): {
  heading: string;
  detail: string;
  codeLabel?: string;
  requestId?: string;
  showRetry: boolean;
  needsReauth?: boolean;
  isAccessDenied?: boolean;
} {
  if (isDojoFlowApiError(error)) {
    const currentOrigin = getCurrentBrowserOrigin();
    switch (error.code) {
      case 'API_NOT_CONFIGURED':
        return {
          heading: 'Management API not configured',
          detail:
            'Set VITE_DOJOFLOW_API_BASE_URL to the deployed HTTPS Management API URL, or switch VITE_DOJOFLOW_DATA_MODE back to demo.',
          codeLabel: error.code,
          showRetry: false,
        };
      case 'AUTH_DISCONNECTED':
        return {
          heading: 'Sign-in required',
          detail:
            'Live API requests require an active Firebase Google sign-in session.',
          codeLabel: `${error.status} · ${error.code}`,
          showRetry: false,
          needsReauth: true,
        };
      case 'UNAUTHENTICATED':
        return {
          heading: 'Session expired or invalid',
          detail:
            error.message ||
            'Your Firebase sign-in session expired or was revoked. Sign in again with Google to continue.',
          codeLabel: `${error.status} · ${error.code}`,
          requestId: error.requestId,
          showRetry: false,
          needsReauth: true,
        };
      case 'APPCHECK_REQUIRED':
      case 'APPCHECK_INVALID':
      case 'APPCHECK_NOT_CONFIGURED':
        return {
          heading: 'App Check verification required',
          detail: error.message,
          codeLabel: `${error.status} · ${error.code}`,
          requestId: error.requestId,
          showRetry: true,
        };
      case 'ACCESS_DENIED':
        if (isCorsOriginDeniedError(error)) {
          return {
            heading: 'Web origin not permitted by Management API (CORS)',
            detail: currentOrigin
              ? `The deployed DojoFLOW Management API rejected requests from ${currentOrigin} ("${error.message}"). Add ${currentOrigin} to the backend DOJOFLOW_ALLOWED_ORIGINS setting rather than changing user permissions.`
              : `The deployed DojoFLOW Management API rejected this browser origin ("${error.message}"). Add the web origin to the backend DOJOFLOW_ALLOWED_ORIGINS setting.`,
            codeLabel: `${error.status} · CORS ORIGIN BLOCKED`,
            requestId: error.requestId,
            showRetry: true,
          };
        }
        return {
          heading: 'Access restricted',
          detail:
            error.message ||
            'Web administration is restricted to active Founder and Top Sensei accounts authorised for this organisation.',
          codeLabel: `${error.status} · ${error.code}`,
          requestId: error.requestId,
          showRetry: false,
          isAccessDenied: true,
        };
      case 'NOT_FOUND':
        return {
          heading: 'Record not found',
          detail: error.message,
          codeLabel: `${error.status} · ${error.code}`,
          requestId: error.requestId,
          showRetry: false,
        };
      case 'IDEMPOTENCY_KEY_REUSED':
      case 'VALIDATION_ERROR':
        return {
          heading: 'Request could not be completed',
          detail: error.message,
          codeLabel: `${error.status} · ${error.code}`,
          requestId: error.requestId,
          showRetry: false,
        };
      case 'NETWORK_ERROR':
      case 'TIMEOUT':
        return {
          heading: 'Network or CORS connectivity error',
          detail: currentOrigin
            ? `Unable to reach the DojoFLOW HTTPS Management API from ${currentOrigin}. Verify network connectivity and confirm ${currentOrigin} is included in the backend DOJOFLOW_ALLOWED_ORIGINS setting.`
            : 'Unable to reach the DojoFLOW HTTPS Management API. Check your internet connection, API deployment status, and allowed CORS origins (DOJOFLOW_ALLOWED_ORIGINS).',
          codeLabel: error.code,
          requestId: error.requestId,
          showRetry: true,
        };
      default:
        return {
          heading: 'Unable to reach DojoFLOW API',
          detail: error.message,
          codeLabel:
            error.status > 0 ? `${error.status} · ${error.code}` : error.code,
          requestId: error.requestId,
          showRetry: error.retryable,
        };
    }
  }

  return {
    heading: 'Unable to load data',
    detail: error.message || 'An unexpected error occurred while loading data.',
    showRetry: true,
  };
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  title,
  onRetry,
  onReauthenticate,
  onSignOut,
}) => {
  const info = describeError(error);

  return (
    <div
      role="alert"
      className="rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] px-6 py-8"
    >
      <div className="max-w-xl">
        <p className="text-[12px] font-semibold text-[#971923]">
          {info.codeLabel ?? 'Data request error'}
        </p>
        <h2 className="mt-1 text-[16px] font-bold tracking-[-0.015em] text-[#20232B]">
          {title ?? info.heading}
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#555B6A]">
          {info.detail}
        </p>
        {info.requestId && (
          <p className="mt-2 text-[12px] text-[#7B8190] tabular-nums">
            Request ID: {info.requestId}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {info.needsReauth && onReauthenticate && (
            <button
              type="button"
              onClick={onReauthenticate}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#C9212B] px-4 text-[12.5px] font-semibold text-white hover:bg-[#971923] transition-colors cursor-pointer"
            >
              <span>Sign in again</span>
            </button>
          )}

          {info.isAccessDenied && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#20232B] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2F3340] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out &amp; switch account</span>
            </button>
          )}

          {onRetry && !info.needsReauth && !info.isAccessDenied && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-4 text-[12.5px] font-semibold text-[#20232B] hover:border-[#20232B] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{info.showRetry ? 'Retry request' : 'Try again'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const AuthLoadingScreen: React.FC<{ message?: string }> = ({
  message = 'Verifying administrator session...',
}) => {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#F7F6F3] px-4 text-[#20232B]"
      aria-busy="true"
      aria-label={message}
    >
      <DojoFlowLogo />
      <p className="mt-5 text-[13.5px] font-medium text-[#555B6A]">{message}</p>
    </div>
  );
};

export const DashboardLoadingSkeleton: React.FC = () => {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      {/* Welcome header placeholder */}
      <div className="space-y-2">
        <div className="h-3.5 w-48 rounded bg-[#E7E5E0]/80" />
        <div className="h-7 w-80 max-w-full rounded bg-[#E7E5E0]" />
        <div className="h-4 w-96 max-w-full rounded bg-[#E7E5E0]/70" />
      </div>

      {/* 4-column metric strip placeholder */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] p-5"
          >
            <div className="h-3.5 w-28 rounded bg-[#EFECE6]" />
            <div className="mt-4 h-7 w-24 rounded bg-[#E7E5E0]" />
            <div className="mt-4 h-3 w-40 rounded bg-[#EFECE6]" />
          </div>
        ))}
      </div>

      {/* Asymmetric two-column row placeholder */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="h-[340px] rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] p-6 xl:col-span-7">
          <div className="h-4 w-40 rounded bg-[#EFECE6]" />
          <div className="mt-6 h-[220px] rounded-lg bg-[#F7F6F3]" />
        </div>
        <div className="h-[340px] rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] p-6 xl:col-span-5">
          <div className="h-4 w-48 rounded bg-[#EFECE6]" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2].map((r) => (
              <div key={r} className="h-14 rounded-lg bg-[#F7F6F3]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const TableLoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div
      className="rounded-xl border border-[#E7E5E0] bg-[#FFFFFF]"
      aria-busy="true"
      aria-label="Loading records"
    >
      <div className="border-b border-[#EFECE6] px-6 py-4">
        <div className="h-4 w-44 rounded bg-[#E7E5E0]" />
        <div className="mt-1.5 h-3 w-64 rounded bg-[#EFECE6]" />
      </div>
      <div className="divide-y divide-[#EFECE6]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-6 py-4"
          >
            <div className="space-y-1.5">
              <div className="h-3.5 w-40 rounded bg-[#E7E5E0]" />
              <div className="h-3 w-28 rounded bg-[#EFECE6]" />
            </div>
            <div className="h-3.5 w-24 rounded bg-[#EFECE6]" />
            <div className="hidden h-3.5 w-24 rounded bg-[#EFECE6] sm:block" />
            <div className="h-3.5 w-16 rounded bg-[#E7E5E0]" />
          </div>
        ))}
      </div>
    </div>
  );
};
