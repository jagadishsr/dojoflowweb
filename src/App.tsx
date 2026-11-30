/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthScreenStatus, LoginScreen } from './components/auth/LoginScreen';
import { DashboardView } from './components/dashboard/DashboardView';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { ModuleScreen } from './components/modules/ModuleScreen';
import {
  AuthLoadingScreen,
  DashboardLoadingSkeleton,
  ErrorState,
  isCorsOriginDeniedError,
} from './components/ui/StateViews';
import { DojoFlowDataMode } from './config/env';
import { NAVIGATION_ITEMS } from './config/navigation';
import { useAsyncResource } from './hooks/useAsyncResource';
import { fetchAllDojos } from './services/dojoPagination';
import {
  createDojoFlowService,
  dojoFlowConfig,
  DojoFlowApiError,
  firebaseIdTokenProvider,
  isDojoFlowApiError,
} from './services/dojoFlowApi';
import {
  AuthenticatedFirebaseUser,
  completeGoogleRedirectIfPending,
  FirebaseIdTokenStatus,
  forceRefreshFirebaseIdToken,
  normalizeFirebaseAuthError,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutFirebase,
  subscribeToFirebaseAuthState,
} from './services/firebaseClient';
import { clearAuthenticatedMediaCache } from './services/mediaCache';
import { SessionOrganizationSummary } from './types/api';
import {
  AdminProfile,
  Dojo,
  NavigationModuleId,
  NotificationItem,
  Organisation,
} from './types/viewModels';

interface AppBootstrapData {
  mode: DojoFlowDataMode;
  adminProfiles: AdminProfile[];
  activeAdmin: AdminProfile;
  organisations: SessionOrganizationSummary[];
  activeOrgId: string;
  organisation: Organisation;
  dojos: Dojo[];
  notifications: NotificationItem[];
}

const FALLBACK_SHELL_ORG: Organisation = {
  id: '',
  name: 'DojoFLOW Administration',
  shortName: 'DojoFLOW',
  style: '',
  foundedYear: '—',
  headquarters: '',
  currencySymbol: '₹',
  currencyCode: 'INR',
};

const FALLBACK_SHELL_ADMIN: AdminProfile = {
  id: '',
  name: 'Administrator',
  honorificTitle: '',
  role: 'Founder',
  rank: 'Web Administration',
  email: '',
  initials: 'DF',
  assignedScope: 'Authorised Organisation',
};

export default function App() {
  // Active runtime mode starts strictly from env (`demo` by default).
  // Never silently falls back from `api` to `demo` on auth/config/network errors.
  const [activeMode, setActiveMode] = useState<DojoFlowDataMode>(
    dojoFlowConfig.dataMode,
  );
  // Tracks explicit user choice to stay in demo preview even if signed in
  const [manualDemoOverride, setManualDemoOverride] = useState<boolean>(false);
  const [activeModule, setActiveModule] =
    useState<NavigationModuleId>('dashboard');
  const [selectedDojoId, setSelectedDojoId] = useState<string>('all');
  const [selectedOrgIdOverride, setSelectedOrgIdOverride] = useState<string>('');
  const [currentAdminId, setCurrentAdminId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [mediaVersion, setMediaVersion] = useState<number>(0);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const [refreshedOrgState, setRefreshedOrgState] = useState<{
    mode: DojoFlowDataMode;
    orgId: string;
    organisation: Organisation;
    dojos: Dojo[];
  } | null>(null);

  // Firebase Web Authentication state (used strictly when activeMode === 'api')
  const [authInitializing, setAuthInitializing] = useState<boolean>(
    dojoFlowConfig.dataMode === 'api' && dojoFlowConfig.firebase.isConfigured,
  );
  const [firebaseUser, setFirebaseUser] =
    useState<AuthenticatedFirebaseUser | null>(null);
  // Tracks which signed-in UID has completed its mandatory getIdToken(true)
  // force-refresh before GET /v1/session is permitted to run.
  const [tokenReadyUid, setTokenReadyUid] = useState<string | null>(null);
  const [idTokenStatus, setIdTokenStatus] =
    useState<FirebaseIdTokenStatus | null>(null);
  const [refreshingToken, setRefreshingToken] = useState<boolean>(false);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [suggestRedirectSignIn, setSuggestRedirectSignIn] =
    useState<boolean>(false);
  const [sessionExpiredError, setSessionExpiredError] =
    useState<DojoFlowApiError | null>(null);

  // Guard refs so automatic getIdToken(true) runs at most ONCE per sign-in
  // session (never retrying infinitely) and does not race manual popup sign-in.
  const attemptedRefreshUidRef = useRef<string | null>(null);
  const manualSignInInFlightRef = useRef<boolean>(false);

  const handleSessionExpired = useCallback((error: DojoFlowApiError) => {
    setSessionExpiredError(error);
  }, []);

  // Create strictly isolated service provider for the active mode
  const activeService = useMemo(
    () =>
      createDojoFlowService({
        config: dojoFlowConfig,
        modeOverride: activeMode,
        idTokenProvider:
          activeMode === 'api' ? firebaseIdTokenProvider : undefined,
        onSessionExpired:
          activeMode === 'api' ? handleSessionExpired : undefined,
      }),
    [activeMode, handleSessionExpired],
  );

  // Subscribe to Firebase Web Auth changes whenever the 5 standard Firebase Web App
  // config values are set. For every signed-in session, force-refresh the ID token
  // ONCE via `getIdToken(true)` BEFORE permitting `GET /v1/session`.
  useEffect(() => {
    if (!dojoFlowConfig.firebase.isConfigured) {
      setAuthInitializing(false);
      setTokenReadyUid(null);
      setIdTokenStatus(null);
      return;
    }

    if (activeMode === 'api') {
      setAuthInitializing(true);
    }
    let mounted = true;

    completeGoogleRedirectIfPending(dojoFlowConfig).catch((err: unknown) => {
      if (!mounted) return;
      const normalized = normalizeFirebaseAuthError(err);
      setAuthErrorMessage(normalized.message);
      setAuthErrorCode(normalized.code);
    });

    const unsubscribe = subscribeToFirebaseAuthState(dojoFlowConfig, (user) => {
      if (!mounted) return;

      if (!user) {
        attemptedRefreshUidRef.current = null;
        setFirebaseUser(null);
        setTokenReadyUid(null);
        setRefreshingToken(false);
        setAuthInitializing(false);
        activeService.clearSessionCaches?.();
        clearAuthenticatedMediaCache(activeService);
        setIdTokenStatus(null);
        setSelectedOrgIdOverride('');
        setSelectedDojoId('all');
        setCurrentAdminId('');
        return;
      }

      setFirebaseUser(user);

      // If handleGoogleSignIn is actively completing sign-in + getIdToken(true),
      // let it finish setting tokenReadyUid without issuing a duplicate refresh.
      if (manualSignInInFlightRef.current) {
        return;
      }

      // Already force-refreshed for this signed-in UID in this session
      if (attemptedRefreshUidRef.current === user.uid) {
        setAuthInitializing(false);
        if (dojoFlowConfig.isLiveModeReady && !manualDemoOverride) {
          setActiveMode((prev) => (prev === 'api' ? prev : 'api'));
        }
        return;
      }

      attemptedRefreshUidRef.current = user.uid;
      setTokenReadyUid(null);
      setRefreshingToken(true);
      setSessionExpiredError(null);
      setAuthErrorMessage(null);
      setAuthErrorCode(null);

      forceRefreshFirebaseIdToken(dojoFlowConfig)
        .then((status) => {
          if (!mounted) return;
          setIdTokenStatus(status);
          setTokenReadyUid(user.uid);
          setRefreshingToken(false);
          setAuthInitializing(false);
          if (dojoFlowConfig.isLiveModeReady && !manualDemoOverride) {
            setActiveMode((prev) => (prev === 'api' ? prev : 'api'));
          }
        })
        .catch((err: unknown) => {
          if (!mounted) return;
          setIdTokenStatus(null);
          setTokenReadyUid(null);
          setRefreshingToken(false);
          setAuthInitializing(false);
          setSessionExpiredError(
            isDojoFlowApiError(err)
              ? err
              : new DojoFlowApiError({
                  status: 401,
                  code: 'UNAUTHENTICATED',
                  message:
                    err instanceof Error
                      ? err.message
                      : 'Unable to refresh Firebase ID token. Please sign in again.',
                  retryable: false,
                }),
          );
        });
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [activeMode, activeService, manualDemoOverride]);

  const handleRefreshIdToken = useCallback(async () => {
    setRefreshingToken(true);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    try {
      const refreshedStatus = await forceRefreshFirebaseIdToken(dojoFlowConfig);
      setIdTokenStatus(refreshedStatus);
      if (firebaseUser) {
        setTokenReadyUid(firebaseUser.uid);
      }
    } catch (err: unknown) {
      setAuthErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to refresh Firebase ID token. Please sign in again.',
      );
    } finally {
      setRefreshingToken(false);
    }
  }, [firebaseUser]);

  const handleGoogleSignIn = useCallback(async () => {
    manualSignInInFlightRef.current = true;
    setSigningIn(true);
    setRefreshingToken(true);
    setTokenReadyUid(null);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    setSuggestRedirectSignIn(false);
    setSessionExpiredError(null);

    try {
      // Signs in via Google AND immediately executes user.getIdToken(true)
      const { user, tokenStatus } = await signInWithGooglePopup(dojoFlowConfig);
      activeService.clearSessionCaches?.();
      clearAuthenticatedMediaCache(activeService);
      setSelectedOrgIdOverride('');
      setSelectedDojoId('all');
      attemptedRefreshUidRef.current = user.uid;
      setFirebaseUser(user);
      setIdTokenStatus(tokenStatus);
      setTokenReadyUid(user.uid);
      setAuthInitializing(false);
    } catch (err: unknown) {
      attemptedRefreshUidRef.current = null;
      const normalized = normalizeFirebaseAuthError(err);
      setAuthErrorMessage(normalized.message);
      setAuthErrorCode(normalized.code);
      setSuggestRedirectSignIn(Boolean(normalized.suggestRedirect));
    } finally {
      manualSignInInFlightRef.current = false;
      setRefreshingToken(false);
      setSigningIn(false);
    }
  }, [activeService]);

  const handleGoogleRedirectSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    try {
      await signInWithGoogleRedirect(dojoFlowConfig);
    } catch (err: unknown) {
      const normalized = normalizeFirebaseAuthError(err);
      setAuthErrorMessage(normalized.message);
      setAuthErrorCode(normalized.code);
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    attemptedRefreshUidRef.current = null;
    activeService.clearSessionCaches?.();
    clearAuthenticatedMediaCache(activeService);
    setSelectedOrgIdOverride('');
    setSelectedDojoId('all');
    setCurrentAdminId('');
    setNotifications([]);
    setSessionExpiredError(null);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    setTokenReadyUid(null);
    setActiveModule('dashboard');
    try {
      await signOutFirebase(dojoFlowConfig);
    } finally {
      setFirebaseUser(null);
      setIdTokenStatus(null);
    }
  }, [activeService]);

  const handleOpenDemoMode = useCallback(() => {
    activeService.clearSessionCaches?.();
    clearAuthenticatedMediaCache(activeService);
    setManualDemoOverride(true);
    setSelectedOrgIdOverride('');
    setSelectedDojoId('all');
    setCurrentAdminId('');
    setSessionExpiredError(null);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    setActiveModule('dashboard');
    setActiveMode('demo');
  }, [activeService]);

  const handleOpenLiveSignIn = useCallback(() => {
    activeService.clearSessionCaches?.();
    clearAuthenticatedMediaCache(activeService);
    setManualDemoOverride(false);
    setSelectedOrgIdOverride('');
    setSelectedDojoId('all');
    setCurrentAdminId('');
    setNotifications([]);
    setSessionExpiredError(null);
    setAuthErrorMessage(null);
    setAuthErrorCode(null);
    setActiveModule('dashboard');
    setActiveMode('api');
  }, [activeService]);

  const handleReauthenticate = useCallback(async () => {
    await handleSignOut();
  }, [handleSignOut]);

  const handleSelectOrganisation = useCallback(
    (orgId: string) => {
      activeService.clearSessionCaches?.();
      clearAuthenticatedMediaCache(activeService);
      setSelectedOrgIdOverride(orgId);
      setSelectedDojoId('all');
    },
    [activeService],
  );

  // Only call GET /v1/session in live mode AFTER Firebase Auth + forced
  // getIdToken(true) refresh have completed for the active signed-in UID.
  const isSessionTokenReady =
    Boolean(firebaseUser) &&
    tokenReadyUid === firebaseUser?.uid &&
    !refreshingToken;

  const canBootstrap =
    activeMode === 'demo' ||
    (activeMode === 'api' &&
      dojoFlowConfig.isLiveModeReady &&
      !authInitializing &&
      isSessionTokenReady &&
      !sessionExpiredError);

  const bootstrap = useAsyncResource<AppBootstrapData>(
    async (signal) => {
      const session = await activeService.getSessionContext({ signal });
      const resolvedOrgId =
        (selectedOrgIdOverride &&
          session.organisations.some((o) => o.id === selectedOrgIdOverride) &&
          selectedOrgIdOverride) ||
        session.activeOrgId;

      const [organisation, allDojos, initialNotifications] = await Promise.all([
        activeService.getOrganisation(resolvedOrgId, { signal }),
        fetchAllDojos(activeService, resolvedOrgId, signal),
        activeService.getNotifications(resolvedOrgId, { signal }),
      ]);

      return {
        mode: activeMode,
        adminProfiles: session.adminProfiles,
        activeAdmin: session.activeAdmin,
        organisations: session.organisations,
        activeOrgId: resolvedOrgId,
        organisation,
        dojos: allDojos,
        notifications: initialNotifications,
      };
    },
    [
      activeService,
      activeMode,
      firebaseUser?.uid ?? '',
      tokenReadyUid ?? '',
      selectedOrgIdOverride,
    ],
    { enabled: canBootstrap, keepPreviousData: false },
  );

  // User-initiated "Refresh token & recheck access" runs ONE explicit getIdToken(true)
  // before re-requesting GET /v1/session (never auto-retried infinitely).
  const handleRetrySessionWithFreshToken = useCallback(async () => {
    setRefreshingToken(true);
    try {
      const refreshed = await forceRefreshFirebaseIdToken(dojoFlowConfig);
      setIdTokenStatus(refreshed);
      if (firebaseUser) {
        setTokenReadyUid(firebaseUser.uid);
      }
      activeService.clearSessionCaches?.();
      bootstrap.retry();
    } catch (err: unknown) {
      if (isDojoFlowApiError(err)) {
        setSessionExpiredError(err);
      } else {
        setAuthErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to refresh Firebase ID token. Please sign in again.',
        );
      }
    } finally {
      setRefreshingToken(false);
    }
  }, [activeService, bootstrap, firebaseUser]);

  // Strict mode isolation: never read demo bootstrap orgId/data while in live API mode
  const activeBootstrapData =
    bootstrap.data && bootstrap.data.mode === activeMode
      ? bootstrap.data
      : null;

  useEffect(() => {
    setRefreshedOrgState(null);
    if (!activeBootstrapData) return;
    setNotifications(activeBootstrapData.notifications);
    setCurrentAdminId((prev) => {
      if (
        prev &&
        activeBootstrapData.adminProfiles.some((profile) => profile.id === prev)
      ) {
        return prev;
      }
      return activeBootstrapData.activeAdmin.id;
    });
  }, [activeBootstrapData]);

  const activeOrgId = activeBootstrapData?.activeOrgId ?? '';
  const matchingRefresh =
    refreshedOrgState &&
    refreshedOrgState.mode === activeMode &&
    refreshedOrgState.orgId === activeOrgId
      ? refreshedOrgState
      : null;

  const organisation =
    matchingRefresh?.organisation ??
    activeBootstrapData?.organisation ??
    FALLBACK_SHELL_ORG;
  const dojos = matchingRefresh?.dojos ?? activeBootstrapData?.dojos ?? [];
  const organisations = useMemo(() => {
    const base = activeBootstrapData?.organisations ?? [];
    if (!matchingRefresh) return base;
    return base.map((org) =>
      org.id === matchingRefresh.orgId
        ? { ...org, name: matchingRefresh.organisation.name }
        : org,
    );
  }, [activeBootstrapData?.organisations, matchingRefresh]);
  const adminProfiles = activeBootstrapData?.adminProfiles ?? [FALLBACK_SHELL_ADMIN];

  const handleDataMutated = useCallback(
    async (options?: { mediaChanged?: boolean }) => {
      if (activeMode !== 'api' || !activeOrgId) return;
      if (options?.mediaChanged) {
        setMediaVersion((v) => v + 1);
      }
      setDataVersion((v) => v + 1);
      activeService.clearSessionCaches?.();
      try {
        const [freshOrganisation, freshDojos] = await Promise.all([
          activeService.getOrganisation(activeOrgId),
          fetchAllDojos(activeService, activeOrgId),
        ]);
        setRefreshedOrgState({
          mode: activeMode,
          orgId: activeOrgId,
          organisation: freshOrganisation,
          dojos: freshDojos,
        });
      } catch {
        // Fallback to full bootstrap reload if targeted refresh fails
        bootstrap.retry();
      }
    },
    [activeMode, activeOrgId, activeService, bootstrap],
  );

  const currentAdmin = useMemo(
    () =>
      adminProfiles.find((p) => p.id === currentAdminId) ??
      activeBootstrapData?.activeAdmin ??
      FALLBACK_SHELL_ADMIN,
    [adminProfiles, currentAdminId, activeBootstrapData],
  );

  const activeModuleMeta = useMemo(
    () =>
      NAVIGATION_ITEMS.find((item) => item.id === activeModule) ??
      NAVIGATION_ITEMS[0],
    [activeModule],
  );

  const dashboardState = useAsyncResource(
    (signal) =>
      activeService.getDashboardSnapshot(selectedDojoId, activeOrgId, {
        signal,
      }),
    [activeService, selectedDojoId, activeOrgId, dataVersion],
    {
      enabled:
        canBootstrap &&
        activeModule === 'dashboard' &&
        Boolean(activeBootstrapData) &&
        Boolean(activeOrgId),
      keepPreviousData: false,
    },
  );

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  // --- Live API Authentication & Authorisation Gate ---
  if (activeMode === 'api') {
    if (!dojoFlowConfig.firebase.isConfigured) {
      return (
        <LoginScreen
          config={dojoFlowConfig}
          status="signed_out"
          signedInUser={null}
          signingIn={false}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onSignOut={handleSignOut}
          onOpenDemoMode={handleOpenDemoMode}
        />
      );
    }

    if (authInitializing || (Boolean(firebaseUser) && refreshingToken)) {
      return (
        <AuthLoadingScreen
          message={
            firebaseUser
              ? 'Refreshing administrator session token...'
              : 'Checking Google sign-in session...'
          }
        />
      );
    }

    if (sessionExpiredError) {
      return (
        <LoginScreen
          config={dojoFlowConfig}
          status="session_expired"
          signedInUser={firebaseUser}
          idTokenStatus={idTokenStatus}
          authErrorMessage={sessionExpiredError.message}
          authErrorCode={sessionExpiredError.code}
          requestId={sessionExpiredError.requestId ?? null}
          suggestRedirectSignIn={suggestRedirectSignIn}
          signingIn={signingIn}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onSignOut={handleSignOut}
          onOpenDemoMode={handleOpenDemoMode}
        />
      );
    }

    if (!firebaseUser) {
      return (
        <LoginScreen
          config={dojoFlowConfig}
          status="signed_out"
          signedInUser={null}
          authErrorMessage={authErrorMessage}
          authErrorCode={authErrorCode}
          suggestRedirectSignIn={suggestRedirectSignIn}
          signingIn={signingIn}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onSignOut={handleSignOut}
          onOpenDemoMode={handleOpenDemoMode}
        />
      );
    }

    // Authenticated with Firebase Web Auth, while optional Management API base URL is still empty
    if (!dojoFlowConfig.isApiConfigured) {
      return (
        <LoginScreen
          config={dojoFlowConfig}
          status="authenticated_api_pending"
          signedInUser={firebaseUser}
          idTokenStatus={idTokenStatus}
          refreshingToken={refreshingToken}
          authErrorMessage={authErrorMessage}
          authErrorCode={authErrorCode}
          signingIn={false}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onRefreshIdToken={handleRefreshIdToken}
          onSignOut={handleSignOut}
          onOpenDemoMode={handleOpenDemoMode}
        />
      );
    }

    // Intercept 401 UNAUTHENTICATED or 403 ACCESS_DENIED from /v1/session bootstrap.
    // Per Reference Section 10: never treat CORS origin errors as user permission decisions.
    if (bootstrap.error && isDojoFlowApiError(bootstrap.error)) {
      if (
        (bootstrap.error.status === 403 ||
          bootstrap.error.code === 'ACCESS_DENIED') &&
        !isCorsOriginDeniedError(bootstrap.error)
      ) {
        return (
          <LoginScreen
            config={dojoFlowConfig}
            status="access_denied"
            signedInUser={firebaseUser}
            idTokenStatus={idTokenStatus}
            refreshingToken={refreshingToken}
            authErrorMessage={bootstrap.error.message}
            authErrorCode={bootstrap.error.code}
            requestId={bootstrap.error.requestId ?? null}
            signingIn={false}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
            onSignOut={handleSignOut}
            onRetrySession={handleRetrySessionWithFreshToken}
            onOpenDemoMode={handleOpenDemoMode}
          />
        );
      }

      if (
        bootstrap.error.status === 401 &&
        (bootstrap.error.code === 'UNAUTHENTICATED' ||
          bootstrap.error.code === 'AUTH_DISCONNECTED')
      ) {
        const status: AuthScreenStatus = 'session_expired';
        return (
          <LoginScreen
            config={dojoFlowConfig}
            status={status}
            signedInUser={firebaseUser}
            authErrorMessage={bootstrap.error.message}
            authErrorCode={bootstrap.error.code}
            requestId={bootstrap.error.requestId ?? null}
            suggestRedirectSignIn={suggestRedirectSignIn}
            signingIn={signingIn}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
            onSignOut={handleSignOut}
            onOpenDemoMode={handleOpenDemoMode}
          />
        );
      }
    }
  }

  const renderMainViewport = () => {
    if (bootstrap.error) {
      return (
        <ErrorState
          error={bootstrap.error}
          onRetry={bootstrap.retry}
          onReauthenticate={handleReauthenticate}
          onSignOut={activeMode === 'api' ? handleSignOut : undefined}
        />
      );
    }

    if (bootstrap.loading || !activeBootstrapData) {
      return <DashboardLoadingSkeleton />;
    }

    if (activeModule === 'dashboard') {
      if (dashboardState.error) {
        return (
          <ErrorState
            error={dashboardState.error}
            onRetry={dashboardState.retry}
            onReauthenticate={handleReauthenticate}
            onSignOut={activeMode === 'api' ? handleSignOut : undefined}
          />
        );
      }

      if (dashboardState.loading && !dashboardState.data) {
        return <DashboardLoadingSkeleton />;
      }

      if (!dashboardState.data) {
        return <DashboardLoadingSkeleton />;
      }

      return (
        <DashboardView
          admin={currentAdmin}
          organisation={organisation}
          dojos={dojos}
          snapshot={dashboardState.data}
          selectedDojoId={selectedDojoId}
          dataMode={activeMode}
          onSelectDojo={setSelectedDojoId}
          onNavigateModule={setActiveModule}
        />
      );
    }

    return (
      <ModuleScreen
        key={`${activeMode}:${activeModule}`}
        moduleId={activeModule}
        service={activeService}
        runtimeConfig={dojoFlowConfig}
        organisation={organisation}
        activeOrgId={activeOrgId}
        dataMode={activeMode}
        currentAdmin={currentAdmin}
        dojos={dojos}
        selectedDojoId={selectedDojoId}
        mediaVersion={mediaVersion}
        onDataMutated={handleDataMutated}
        onSelectDojo={setSelectedDojoId}
        onBackToDashboard={() => setActiveModule('dashboard')}
        onReauthenticate={handleReauthenticate}
        onSignOut={activeMode === 'api' ? handleSignOut : undefined}
        onOpenLiveSignIn={activeMode === 'demo' ? handleOpenLiveSignIn : undefined}
      />
    );
  };

  return (
    <div className="washi-backdrop flex min-h-screen text-[#171614]">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Shell */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <TopHeader
          organisation={organisation}
          activeModuleLabel={activeModuleMeta.label}
          dataMode={activeMode}
          dojos={dojos}
          selectedDojoId={selectedDojoId}
          onSelectDojo={setSelectedDojoId}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onNavigateModule={setActiveModule}
          adminProfiles={adminProfiles}
          currentAdmin={currentAdmin}
          onSwitchAdminProfile={setCurrentAdminId}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          organisations={organisations}
          activeOrgId={activeOrgId}
          onSelectOrganisation={handleSelectOrganisation}
          onSignOut={activeMode === 'api' ? handleSignOut : undefined}
          onOpenLiveSignIn={activeMode === 'demo' ? handleOpenLiveSignIn : undefined}
        />

        <main
          className={
            activeModule === 'dashboard'
              ? 'mx-auto w-full max-w-[1440px] flex-1 px-4 pb-6 pt-0 sm:px-6 lg:px-7'
              : 'mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-7 lg:px-10 lg:py-8'
          }
        >
          {renderMainViewport()}
        </main>
      </div>
    </div>
  );
}
