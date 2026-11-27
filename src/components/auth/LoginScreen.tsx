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
import { EnsoMark } from '../ui/EnsoMark';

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
    <div className="grid min-h-screen grid-cols-1 bg-[#F4F1EA] text-[#171614] lg:grid-cols-12">
      {/* Left Architectural Sumi Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#171614] px-7 py-8 text-[#FAF8F4] sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div className="relative z-10">
          <DojoFlowLogo variant="dark" showWebQualifier />
        </div>

        {/* Center Editorial Composition */}
        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <EnsoMark
            className="h-24 w-24 sm:h-28 sm:w-28"
            strokeColor="#C8B598"
            accentColor="#B92922"
            showAccentDot
          />
          <h2 className="mt-7 font-display text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-[#FAF8F4] sm:text-[34px]">
            Calm discipline across every dojo.
          </h2>
          <p className="mt-4 text-[14.5px] leading-relaxed text-[#D6D0C5]/80">
            Executive administration for Founder and Top Sensei leadership —
            unifying karateka registries, branch timetables, attendance logs,
            tournaments, and tuition ledgers.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-[#C8B598]/18 pt-6 text-[13px]">
            <div>
              <dt className="text-[#C8B598]/70">Web Governance</dt>
              <dd className="mt-1 font-semibold text-[#FAF8F4]">
                Founder &amp; Top Sensei
              </dd>
            </div>
            <div>
              <dt className="text-[#C8B598]/70">Mobile Companion</dt>
              <dd className="mt-1 font-semibold text-[#FAF8F4]">
                DojoFLOW Android
              </dd>
            </div>
          </dl>
        </div>

        {/* Quiet Colophon */}
        <div className="relative z-10 border-t border-[#C8B598]/15 pt-5 text-[12px] text-[#FAF8F4]/45">
          CYBEUS FLOW APPS · DojoFLOW Web Administration
        </div>
      </aside>

      {/* Right Washi Authentication Workspace */}
      <div className="washi-backdrop flex flex-col justify-between px-5 py-8 sm:px-10 lg:col-span-7 lg:px-14 lg:py-12">
        <div className="mx-auto flex w-full max-w-[540px] items-center justify-end">
          <span className="text-[12.5px] font-medium text-[#787268]">
            Authorised Federation Access
          </span>
        </div>

        <main className="mx-auto my-8 w-full max-w-[540px]">
          <div className="rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] p-7 sm:p-10">
            {isAccessDenied ? (
              <>
                <div className="flex items-center gap-2 text-[#911E19]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span className="font-mono-tabular text-[12px] font-semibold">
                    Access Restricted · 403 ACCESS_DENIED
                  </span>
                </div>

                <h1 className="mt-3 font-display text-[26px] font-bold leading-snug tracking-[-0.02em] text-[#171614]">
                  Account not authorised for web administration
                </h1>

                <p className="mt-2.5 text-[14px] leading-relaxed text-[#534F49]">
                  {authErrorMessage ||
                    'DojoFLOW Web is restricted strictly to active Founder and Top Sensei accounts registered in DojoFLOW. Sensei, Shihan, Student, and Parent accounts must use the DojoFLOW Android application.'}
                </p>

                {signedInUser && (
                  <dl className="mt-6 divide-y divide-[#EDE8DE] rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-4 text-[13px]">
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Signed-in account</dt>
                      <dd className="truncate font-semibold text-[#171614]">
                        {signedInUser.email ||
                          signedInUser.displayName ||
                          signedInUser.uid}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Token role claim</dt>
                      <dd
                        className={`font-semibold ${
                          idTokenStatus?.roleClaim
                            ? 'text-[#171614]'
                            : 'text-[#911E19]'
                        }`}
                      >
                        {idTokenStatus?.roleClaim ?? 'Missing in ID token'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Token orgId claim</dt>
                      <dd
                        className={`truncate font-mono-tabular font-semibold ${
                          idTokenStatus?.orgIdClaim
                            ? 'text-[#171614]'
                            : 'text-[#911E19]'
                        }`}
                      >
                        {idTokenStatus?.orgIdClaim ?? 'Missing in ID token'}
                      </dd>
                    </div>
                  </dl>
                )}

                {requestId && (
                  <p className="mt-3 font-mono-tabular text-[12px] text-[#787268]">
                    Request ID: {requestId}
                  </p>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex h-10 items-center gap-2 rounded-md bg-[#B92922] px-4 text-[13.5px] font-semibold text-white hover:bg-[#911E19] transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out &amp; switch account</span>
                  </button>

                  {onRetrySession && (
                    <button
                      type="button"
                      disabled={refreshingToken}
                      onClick={onRetrySession}
                      className="inline-flex h-10 items-center gap-2 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#171614] hover:border-[#171614] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${refreshingToken ? 'animate-spin' : ''}`}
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
                <div className="flex items-center gap-2 text-[#1F6B48]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="text-[12.5px] font-semibold">
                    Firebase Auth Active · API URL Pending
                  </span>
                </div>

                <h1 className="mt-3 font-display text-[26px] font-bold leading-snug tracking-[-0.02em] text-[#171614]">
                  Signed in with Google
                </h1>

                <p className="mt-2.5 text-[14px] leading-relaxed text-[#534F49]">
                  Firebase Web Authentication and ID token management are active
                  for project{' '}
                  <strong className="font-semibold text-[#171614]">
                    {config.firebase.projectId}
                  </strong>
                  . Set{' '}
                  <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-[12px] text-[#171614]">
                    VITE_DOJOFLOW_API_BASE_URL
                  </code>{' '}
                  to load live organisation and dojo data through{' '}
                  <strong className="font-semibold text-[#171614]">
                    dojoFlowApi
                  </strong>
                  .
                </p>

                {authErrorMessage && (
                  <div
                    role="alert"
                    className="mt-5 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-4 py-3 text-[13px] text-[#911E19]"
                  >
                    {authErrorMessage}
                  </div>
                )}

                <dl className="mt-6 divide-y divide-[#EDE8DE] rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-4 text-[13px]">
                  {signedInUser && (
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Google Account</dt>
                      <dd className="truncate font-semibold text-[#171614]">
                        {signedInUser.email ||
                          signedInUser.displayName ||
                          signedInUser.uid}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#787268]">Firebase ID Token</dt>
                    <dd className="font-semibold text-[#1F6B48]">
                      {idTokenStatus?.active ? 'Verified & Active' : 'Pending check'}
                    </dd>
                  </div>
                  {idTokenStatus?.issuedAtTime && (
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Issued At</dt>
                      <dd className="font-mono-tabular font-medium text-[#534F49]">
                        {idTokenStatus.issuedAtTime}
                      </dd>
                    </div>
                  )}
                  {idTokenStatus?.expirationTime && (
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#787268]">Expires At</dt>
                      <dd className="font-mono-tabular font-medium text-[#534F49]">
                        {idTokenStatus.expirationTime}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#787268]">App Check</dt>
                    <dd className="font-medium text-[#534F49]">
                      Optional · Enforcement off
                    </dd>
                  </div>
                </dl>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {onRefreshIdToken && (
                    <button
                      type="button"
                      disabled={refreshingToken}
                      onClick={onRefreshIdToken}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#171614] px-4 text-[13.5px] font-semibold text-white hover:bg-[#2E2B27] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${refreshingToken ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {refreshingToken
                          ? 'Refreshing token...'
                          : 'Refresh ID Token'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#911E19] hover:border-[#B92922] transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-[#911E19]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="text-[12.5px] font-semibold">
                    Founder &amp; Top Sensei Sign-In
                  </span>
                </div>

                <h1 className="mt-3 font-display text-[28px] font-bold leading-snug tracking-[-0.02em] text-[#171614]">
                  Sign in to DojoFLOW Web
                </h1>

                <p className="mt-2.5 text-[14px] leading-relaxed text-[#534F49]">
                  Authenticate with the Google account registered as an active{' '}
                  <strong className="font-semibold text-[#171614]">
                    Founder
                  </strong>{' '}
                  or{' '}
                  <strong className="font-semibold text-[#171614]">
                    Top Sensei
                  </strong>{' '}
                  in your existing DojoFLOW organisation.
                </p>

                {/* Session Expired Banner */}
                {isSessionExpired && (
                  <div
                    role="alert"
                    className="mt-5 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-4 py-3.5 text-[13px]"
                  >
                    <p className="font-semibold text-[#911E19]">
                      Session expired · 401 UNAUTHENTICATED
                    </p>
                    <p className="mt-1 text-[#534F49]">
                      {authErrorMessage ||
                        'Your Firebase authentication session expired or was revoked. Please sign in again with Google to continue.'}
                    </p>
                    {requestId && (
                      <p className="mt-1.5 font-mono-tabular text-[11.5px] text-[#787268]">
                        Request ID: {requestId}
                      </p>
                    )}
                  </div>
                )}

                {/* Sign-in Error Banner */}
                {!isSessionExpired && authErrorMessage && (
                  <div
                    role="alert"
                    className="mt-5 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-4 py-3.5 text-[13px]"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B92922]" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#911E19]">
                          {authErrorCode
                            ? `Sign-in failed (${authErrorCode})`
                            : 'Sign-in error'}
                        </p>
                        <p className="mt-1 text-[#534F49]">{authErrorMessage}</p>
                        {requestId && (
                          <p className="mt-1.5 font-mono-tabular text-[11.5px] text-[#787268]">
                            Request ID: {requestId}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Firebase Web App Configuration Guard */}
                {!config.firebase.isConfigured ? (
                  <div className="mt-6 rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-4">
                    <p className="text-[13px] font-bold text-[#171614]">
                      Firebase Web App configuration required
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#534F49]">
                      Google sign-in requires the five standard Firebase Web App
                      values for existing project{' '}
                      <span className="font-semibold text-[#171614]">
                        {EXPECTED_FIREBASE_PROJECT_ID}
                      </span>
                      . Demo mode remains fully available without them.
                    </p>
                    <ul className="mt-3 space-y-1.5 text-[12.5px] text-[#534F49]">
                      {firebaseConfigIssues.map((issue) => (
                        <li key={issue} className="flex items-start gap-2">
                          <span
                            className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#B92922]"
                            aria-hidden="true"
                          />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="mt-7 space-y-3">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={onGoogleSignIn}
                      className="flex h-11 w-full items-center justify-center gap-3 rounded-md bg-[#171614] px-5 text-[14px] font-semibold text-[#FAF8F4] hover:bg-[#2E2B27] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <svg
                        className="h-4 w-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#FAF8F4"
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
                        className="flex h-10 w-full items-center justify-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#171614] hover:border-[#171614] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        Continue using redirect sign-in
                      </button>
                    )}

                    {!config.isApiConfigured && (
                      <p className="text-[12.5px] leading-relaxed text-[#787268]">
                        Google sign-in and Firebase ID token issuance are ready.
                        Configure{' '}
                        <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-[11.5px] text-[#171614]">
                          VITE_DOJOFLOW_API_BASE_URL
                        </code>{' '}
                        to load live organisation records from dojoFlowApi.
                      </p>
                    )}
                  </div>
                )}

                {/* Connection Metadata Summary */}
                <dl className="mt-7 divide-y divide-[#EDE8DE] border-t border-[#EDE8DE] pt-4 text-[12.5px]">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#787268]">Firebase Project</dt>
                    <dd className="font-mono-tabular font-semibold text-[#171614]">
                      {config.firebase.projectId || 'Not configured'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#787268]">Management API</dt>
                    <dd className="truncate font-medium text-[#534F49]">
                      {config.isApiConfigured
                        ? config.apiBaseUrl
                        : 'Not configured (optional)'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#787268]">App Check</dt>
                    <dd className="font-medium text-[#534F49]">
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
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EDE8DE] pt-5">
              <span className="text-[12.5px] text-[#787268]">
                Isolated demo data is never mixed with live API records.
              </span>
              <button
                type="button"
                onClick={onOpenDemoMode}
                className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#B92922] hover:text-[#911E19] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open Demo Preview</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>

        <footer className="mx-auto flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 text-[12px] text-[#787268]">
          <span>Sensei, Shihan, Student &amp; Parent workflows remain on DojoFLOW Android</span>
        </footer>
      </div>
    </div>
  );
};
