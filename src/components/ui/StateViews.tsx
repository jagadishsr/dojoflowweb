import React from 'react';
import { LogOut, RefreshCw } from 'lucide-react';
import { isDojoFlowApiError } from '../../services/httpClient';
import { DojoFlowLogo } from './DojoFlowLogo';
import { EnsoMark } from './EnsoMark';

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
      className="rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] px-7 py-9"
    >
      <div className="max-w-xl">
        <p className="font-mono-tabular text-[12px] font-medium text-[#911E19]">
          {info.codeLabel ?? 'Data request error'}
        </p>
        <h2 className="mt-1.5 font-display text-[20px] font-bold tracking-[-0.015em] text-[#171614]">
          {title ?? info.heading}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#534F49]">
          {info.detail}
        </p>
        {info.requestId && (
          <p className="mt-2.5 font-mono-tabular text-[12px] text-[#787268]">
            Request ID: {info.requestId}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {info.needsReauth && onReauthenticate && (
            <button
              type="button"
              onClick={onReauthenticate}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#B92922] px-4 text-[13.5px] font-semibold text-white hover:bg-[#911E19] transition-colors cursor-pointer"
            >
              <span>Sign in again</span>
            </button>
          )}

          {info.isAccessDenied && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#171614] px-4 text-[13.5px] font-semibold text-white hover:bg-[#2E2B27] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out &amp; switch account</span>
            </button>
          )}

          {onRetry && !info.needsReauth && !info.isAccessDenied && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#171614] hover:border-[#171614] hover:bg-[#FAF8F4] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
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
      className="washi-backdrop flex min-h-screen flex-col items-center justify-center px-6 text-[#171614]"
      aria-busy="true"
      aria-label={message}
    >
      <div className="animate-enso-calm mb-5">
        <EnsoMark
          className="h-14 w-14"
          strokeColor="#171614"
          accentColor="#B92922"
          showAccentDot
        />
      </div>
      <DojoFlowLogo variant="light" />
      <p className="mt-4 text-[14px] font-medium text-[#534F49]">{message}</p>
    </div>
  );
};

export const DashboardLoadingSkeleton: React.FC = () => {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
      {/* Welcome banner placeholder */}
      <div className="rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] p-7">
        <div className="h-3.5 w-52 rounded bg-[#EDE8DE]" />
        <div className="mt-3 h-8 w-80 max-w-full rounded bg-[#E6E0D5]" />
        <div className="mt-2.5 h-4 w-96 max-w-full rounded bg-[#F2ECE1]" />
      </div>

      {/* 4-column metric ledger placeholder */}
      <div className="grid grid-cols-1 divide-y divide-[#E6E0D5] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="p-6">
            <div className="h-3.5 w-28 rounded bg-[#EDE8DE]" />
            <div className="mt-4 h-9 w-24 rounded bg-[#E6E0D5]" />
            <div className="mt-4 h-3 w-40 rounded bg-[#F2ECE1]" />
          </div>
        ))}
      </div>

      {/* Asymmetric two-column row placeholder */}
      <div className="grid grid-cols-1 gap-7 xl:grid-cols-12">
        <div className="h-[360px] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] p-7 xl:col-span-7">
          <div className="h-5 w-44 rounded bg-[#EDE8DE]" />
          <div className="mt-6 h-[240px] rounded-md bg-[#F4F1EA]" />
        </div>
        <div className="h-[360px] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] p-7 xl:col-span-5">
          <div className="h-5 w-52 rounded bg-[#EDE8DE]" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2].map((r) => (
              <div key={r} className="h-16 rounded-md bg-[#F4F1EA]" />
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
      className="rounded-lg border border-[#E6E0D5] bg-[#FFFFFF]"
      aria-busy="true"
      aria-label="Loading records"
    >
      <div className="border-b border-[#EDE8DE] px-7 py-5">
        <div className="h-5 w-48 rounded bg-[#E6E0D5]" />
        <div className="mt-2 h-3.5 w-72 rounded bg-[#F2ECE1]" />
      </div>
      <div className="divide-y divide-[#EDE8DE]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-7 py-4"
          >
            <div className="space-y-2">
              <div className="h-4 w-44 rounded bg-[#E6E0D5]" />
              <div className="h-3 w-28 rounded bg-[#F2ECE1]" />
            </div>
            <div className="h-3.5 w-24 rounded bg-[#F2ECE1]" />
            <div className="hidden h-3.5 w-24 rounded bg-[#F2ECE1] sm:block" />
            <div className="h-3.5 w-16 rounded bg-[#E6E0D5]" />
          </div>
        ))}
      </div>
    </div>
  );
};
