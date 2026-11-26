import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  DojoFlowRuntimeConfig,
  EXPECTED_FIREBASE_PROJECT_ID,
} from '../../config/env';
import {
  AuthenticatedFirebaseUser,
  FirebaseIdTokenStatus,
} from '../../services/firebaseClient';
import { DojoFlowLogo } from '../ui/DojoFlowLogo';

export type AuthScreenStatus =
  | 'signed_out'
  | 'session_expired'
  | 'access_denied'
  | 'authenticated_api_pending';

interface LoginScreenProps {
  config: DojoFlowRuntimeConfig;
  status: AuthScreenStatus;
  signedInUser: AuthenticatedFirebaseUser | null;
  idTokenStatus?: FirebaseIdTokenStatus | null;
  refreshingToken?: boolean;
  authErrorMessage?: string | null;
  authErrorCode?: string | null;
  requestId?: string | null;
  suggestRedirectSignIn?: boolean;
  signingIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleRedirectSignIn: () => void;
  onSignOut: () => void;
  onRefreshIdToken?: () => void;
  onRetrySession?: () => void;
  onOpenDemoMode: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  config,
  status,
  signedInUser,
  idTokenStatus = null,
  refreshingToken = false,
  authErrorMessage,
  authErrorCode,
  requestId,
  suggestRedirectSignIn = false,
  signingIn,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onSignOut,
  onRefreshIdToken,
  onRetrySession,
  onOpenDemoMode,
}) => {
  const isAccessDenied = status === 'access_denied';
  const isSessionExpired = status === 'session_expired';
  const isAuthenticatedApiPending = status === 'authenticated_api_pending';

  const firebaseConfigIssues: string[] = [];
  if (config.firebase.projectId && !config.firebase.projectIdMatchesExpected) {
    firebaseConfigIssues.push(
      `VITE_FIREBASE_PROJECT_ID must match the existing DojoFLOW Firebase project (${EXPECTED_FIREBASE_PROJECT_ID}).`,
    );
  }
  for (const key of config.firebase.missingKeys) {
    firebaseConfigIssues.push(
      `${key} is required from the Firebase Console Web App config for ${EXPECTED_FIREBASE_PROJECT_ID}.`,
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F7F6F3] px-4 py-8 text-[#20232B] sm:px-6 lg:px-8">
      {/* Top Minimal Brand Bar */}
      <div className="mx-auto flex w-full max-w-[1040px] items-center justify-between">
        <DojoFlowLogo />
        <span className="text-[12px] font-medium text-[#7B8190]">
          Web Administration · Founder &amp; Top Sensei
        </span>
      </div>

      {/* Main Authentication Surface */}
      <main className="mx-auto my-10 w-full max-w-[520px]">
        <div className="rounded-2xl border border-[#E7E5E0] bg-[#FFFFFF] p-7 shadow-[0_1px_2px_rgba(32,35,43,0.03)] sm:p-9">
          {isAccessDenied ? (
            <>
              <div className="flex items-center gap-2.5 text-[#971923]">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">
                  Access Restricted · 403 ACCESS_DENIED
                </span>
              </div>

              <h1 className="mt-3 text-[22px] font-bold tracking-[-0.025em] text-[#20232B]">
                Account not authorised for web administration
              </h1>

              <p className="mt-2 text-[13.5px] leading-relaxed text-[#555B6A]">
                {authErrorMessage ||
                  'DojoFLOW Web is restricted strictly to active Founder and Top Sensei accounts registered in DojoFLOW. Sensei, Shihan, Student, and Parent accounts must use the DojoFLOW Android application.'}
              </p>

              {signedInUser && (
                <dl className="mt-5 divide-y divide-[#EFECE6] rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-4 text-[12.5px]">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Signed-in account</dt>
                    <dd className="truncate font-semibold text-[#20232B]">
                      {signedInUser.email || signedInUser.displayName || signedInUser.uid}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Token role claim</dt>
                    <dd
                      className={`font-semibold ${
                        idTokenStatus?.roleClaim
                          ? 'text-[#20232B]'
                          : 'text-[#971923]'
                      }`}
                    >
                      {idTokenStatus?.roleClaim ?? 'Missing in ID token'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Token orgId claim</dt>
                    <dd
                      className={`truncate font-semibold tabular-nums ${
                        idTokenStatus?.orgIdClaim
                          ? 'text-[#20232B]'
                          : 'text-[#971923]'
                      }`}
                    >
                      {idTokenStatus?.orgIdClaim ?? 'Missing in ID token'}
                    </dd>
                  </div>
                </dl>
              )}

              {requestId && (
                <p className="mt-3 text-[12px] text-[#7B8190] tabular-nums">
                  Request ID: {requestId}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C9212B] px-4 text-[13px] font-semibold text-white hover:bg-[#971923] transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out &amp; switch account</span>
                </button>

                {onRetrySession && (
                  <button
                    type="button"
                    disabled={refreshingToken}
                    onClick={onRetrySession}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#20232B] hover:border-[#20232B] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshingToken ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {refreshingToken
                        ? 'Refreshing token...'
                        : 'Refresh token & recheck access'}
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : isAuthenticatedApiPending ? (
            <>
              <div className="flex items-center gap-2 text-[#1F7A4D]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">
                  Firebase Auth Active · API URL Pending
                </span>
              </div>

              <h1 className="mt-3 text-[22px] font-bold tracking-[-0.025em] text-[#20232B]">
                Signed in with Google
              </h1>

              <p className="mt-2 text-[13.5px] leading-relaxed text-[#555B6A]">
                Firebase Web Authentication and ID token management are active for
                project{' '}
                <strong className="font-semibold text-[#20232B]">
                  {config.firebase.projectId}
                </strong>
                . Set{' '}
                <code className="rounded bg-[#F7F6F3] px-1.5 py-0.5 text-[12px] text-[#20232B]">
                  VITE_DOJOFLOW_API_BASE_URL
                </code>{' '}
                to load live organisation and dojo data through{' '}
                <strong className="font-semibold text-[#20232B]">
                  dojoFlowApi
                </strong>
                .
              </p>

              {authErrorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#F2C6C9] bg-[#FDF3F3] px-4 py-3 text-[12.5px] text-[#971923]"
                >
                  {authErrorMessage}
                </div>
              )}

              <dl className="mt-5 divide-y divide-[#EFECE6] rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-4 text-[12.5px]">
                {signedInUser && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Google Account</dt>
                    <dd className="truncate font-semibold text-[#20232B]">
                      {signedInUser.email || signedInUser.displayName || signedInUser.uid}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#7B8190]">Firebase ID Token</dt>
                  <dd className="font-semibold text-[#1F7A4D]">
                    {idTokenStatus?.active ? 'Verified & Active' : 'Pending check'}
                  </dd>
                </div>
                {idTokenStatus?.issuedAtTime && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Issued At</dt>
                    <dd className="font-medium text-[#555B6A] tabular-nums">
                      {idTokenStatus.issuedAtTime}
                    </dd>
                  </div>
                )}
                {idTokenStatus?.expirationTime && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#7B8190]">Expires At</dt>
                    <dd className="font-medium text-[#555B6A] tabular-nums">
                      {idTokenStatus.expirationTime}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#7B8190]">App Check</dt>
                  <dd className="font-medium text-[#555B6A]">
                    Optional · Enforcement off
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {onRefreshIdToken && (
                  <button
                    type="button"
                    disabled={refreshingToken}
                    onClick={onRefreshIdToken}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#20232B] px-4 text-[13px] font-semibold text-white hover:bg-[#2F3340] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshingToken ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {refreshingToken ? 'Refreshing token...' : 'Refresh ID Token'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#971923] hover:border-[#C9212B] transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-[#971923]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">
                  Founder &amp; Top Sensei Sign-In
                </span>
              </div>

              <h1 className="mt-3 text-[23px] font-bold tracking-[-0.025em] text-[#20232B]">
                Sign in to DojoFLOW Web
              </h1>

              <p className="mt-2 text-[13.5px] leading-relaxed text-[#555B6A]">
                Authenticate with the Google account registered as an active{' '}
                <strong className="font-semibold text-[#20232B]">Founder</strong>{' '}
                or{' '}
                <strong className="font-semibold text-[#20232B]">
                  Top Sensei
                </strong>{' '}
                in your existing DojoFLOW organisation.
              </p>

              {/* Session Expired Banner */}
              {isSessionExpired && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-[#F2C6C9] bg-[#FDF3F3] px-4 py-3 text-[13px]"
                >
                  <p className="font-semibold text-[#971923]">
                    Session expired · 401 UNAUTHENTICATED
                  </p>
                  <p className="mt-1 text-[#555B6A]">
                    {authErrorMessage ||
                      'Your Firebase authentication session expired or was revoked. Please sign in again with Google to continue.'}
                  </p>
                  {requestId && (
                    <p className="mt-1.5 text-[11.5px] text-[#7B8190] tabular-nums">
                      Request ID: {requestId}
                    </p>
                  )}
                </div>
              )}

              {/* Sign-in Error Banner */}
              {!isSessionExpired && authErrorMessage && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-[#F2C6C9] bg-[#FDF3F3] px-4 py-3 text-[13px]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9212B]" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#971923]">
                        {authErrorCode
                          ? `Sign-in failed (${authErrorCode})`
                          : 'Sign-in error'}
                      </p>
                      <p className="mt-1 text-[#555B6A]">{authErrorMessage}</p>
                      {requestId && (
                        <p className="mt-1.5 text-[11.5px] text-[#7B8190] tabular-nums">
                          Request ID: {requestId}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Firebase Web App Configuration Guard (requires only the 5 standard keys) */}
              {!config.firebase.isConfigured ? (
                <div className="mt-6 rounded-xl border border-[#E7E5E0] bg-[#FBFBF9] p-4">
                  <p className="text-[12.5px] font-bold text-[#20232B]">
                    Firebase Web App configuration required
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#555B6A]">
                    Google sign-in requires the five standard Firebase Web App
                    values for existing project{' '}
                    <span className="font-semibold text-[#20232B]">
                      {EXPECTED_FIREBASE_PROJECT_ID}
                    </span>
                    . Demo mode remains fully available without them.
                  </p>
                  <ul className="mt-3 space-y-1.5 text-[12px] text-[#555B6A]">
                    {firebaseConfigIssues.map((issue) => (
                      <li key={issue} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9212B]"
                          aria-hidden="true"
                        />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={onGoogleSignIn}
                    className="flex h-11 w-full items-center justify-center gap-3 rounded-lg bg-[#20232B] px-4 text-[13.5px] font-semibold text-white hover:bg-[#2F3340] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <svg
                      className="h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#FFFFFF"
                        d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.73 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.15 12.17 3.15 7.21 3.15 3.2 7.16 3.2 12.12s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.14-1.22z"
                      />
                    </svg>
                    <span>
                      {signingIn
                        ? 'Signing in with Google...'
                        : isSessionExpired
                          ? 'Sign in again with Google'
                          : 'Continue with Google'}
                    </span>
                  </button>

                  {suggestRedirectSignIn && (
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={onGoogleRedirectSignIn}
                      className="flex h-10 w-full items-center justify-center rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#20232B] hover:border-[#20232B] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      Continue using redirect sign-in
                    </button>
                  )}

                  {!config.isApiConfigured && (
                    <p className="text-[12px] leading-relaxed text-[#7B8190]">
                      Google sign-in and Firebase ID token issuance are ready.
                      Configure{' '}
                      <code className="rounded bg-[#F7F6F3] px-1 py-0.5 text-[11.5px] text-[#20232B]">
                        VITE_DOJOFLOW_API_BASE_URL
                      </code>{' '}
                      to load live organisation records from dojoFlowApi.
                    </p>
                  )}
                </div>
              )}

              {/* Connection Metadata Summary */}
              <dl className="mt-6 divide-y divide-[#EFECE6] border-t border-[#EFECE6] pt-4 text-[12px]">
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-[#7B8190]">Firebase Project</dt>
                  <dd className="font-semibold text-[#20232B] tabular-nums">
                    {config.firebase.projectId || 'Not configured'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-[#7B8190]">Management API</dt>
                  <dd className="truncate font-medium text-[#555B6A]">
                    {config.isApiConfigured ? config.apiBaseUrl : 'Not configured (optional)'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-[#7B8190]">App Check</dt>
                  <dd className="font-medium text-[#555B6A]">
                    {config.appCheck.isConfigured
                      ? config.appCheck.enforce
                        ? 'Configured · Enforced'
                        : 'Configured · Enforcement off'
                      : 'Optional · Enforcement off'}
                  </dd>
                </div>
              </dl>
            </>
          )}

          {/* Isolated Demo Fallback Action */}
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#EFECE6] pt-5">
            <span className="text-[12px] text-[#7B8190]">
              Isolated demo data is never mixed with live API records.
            </span>
            <button
              type="button"
              onClick={onOpenDemoMode}
              className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-[#C9212B] hover:text-[#971923] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open Demo Preview</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </main>

      {/* Footer Attribution */}
      <footer className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#7B8190]">
        <span>CYBEUS FLOW APPS · DojoFLOW Web Administration</span>
        <span>
          Sensei, Shihan, Student &amp; Parent workflows remain on DojoFLOW Android
        </span>
      </footer>
    </div>
  );
};
