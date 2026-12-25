import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AdminLoginScreen } from './components/auth/AdminLoginScreen';
import { FirebaseSetupGate } from './components/auth/FirebaseSetupGate';
import { AppShell } from './components/layout/AppShell';
import { initFirebaseBundle, resetFirebaseBundle } from './lib/firebase';
import {
  clearBrowserFirebaseConfig,
  resolveActiveFirebaseConfig,
} from './lib/firebaseConfig';
import { NAV_REQUIRED_PERMISSION, hasPermission, resolveVerifiedAdmin } from './lib/rbac';
import type { AdminIdentity, FirebaseWebConfig, NavSection } from './types/models';
import { AccessDocsPage } from './pages/AccessDocsPage';
import { AdsPage } from './pages/AdsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { BcoinPage } from './pages/BcoinPage';
import { CallsPage } from './pages/CallsPage';
import { ChatDiagnosticsPage } from './pages/ChatDiagnosticsPage';
import { HealthPage } from './pages/HealthPage';
import { MatchingPage } from './pages/MatchingPage';
import { ModerationPage } from './pages/ModerationPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';

const THEME_KEY = 'minimatch_admin_theme';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-mm-bg p-6 text-mm-text">
          <div className="max-w-md rounded-xl border border-mm-border bg-mm-surface p-6">
            <h1 className="font-display text-lg font-semibold">Unexpected error</h1>
            <p className="mt-2 text-xs text-mm-text-muted">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-mm-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Reload panel
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const [fbState, setFbState] = useState(() => resolveActiveFirebaseConfig());
  const [initError, setInitError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [deniedReason, setDeniedReason] = useState<string | null>(null);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('overview');

  useEffect(() => {
    if (!fbState.config) {
      setInitError(null);
      setAuthReady(true);
      setAdmin(null);
      return;
    }

    let unsub: (() => void) | undefined;
    try {
      const bundle = initFirebaseBundle(fbState.config);
      setInitError(null);
      setAuthReady(false);
      setDeniedReason(null);
      setDeniedEmail(null);

      unsub = onAuthStateChanged(
        bundle.auth,
        async (user) => {
          if (!user) {
            setAdmin(null);
            setDeniedReason(null);
            setDeniedEmail(null);
            setAuthReady(true);
            return;
          }

          const check = await resolveVerifiedAdmin(user, bundle.db);
          if (check.identity) {
            setAdmin(check.identity);
            setDeniedReason(null);
            setDeniedEmail(null);
          } else {
            setAdmin(null);
            setDeniedEmail(user.email || user.uid);
            setDeniedReason(check.reason || 'Unauthorized account.');
          }
          setAuthReady(true);
        },
        (err) => {
          setInitError(err instanceof Error ? err.message : 'Firebase Authentication listener failed.');
          setAuthReady(true);
        }
      );
    } catch (err) {
      setInitError(
        err instanceof Error
          ? err.message
          : 'Failed to initialize Firebase with the supplied configuration.'
      );
      setAuthReady(true);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [fbState.config]);

  const handleConfigured = (cfg: FirebaseWebConfig) => {
    setInitError(null);
    setFbState({ config: cfg, source: 'browser' });
  };

  const handleResetConfig = async () => {
    clearBrowserFirebaseConfig();
    await resetFirebaseBundle();
    setAdmin(null);
    setDeniedReason(null);
    setDeniedEmail(null);
    setFbState({ config: null, source: 'none' });
  };

  const handleSignOut = async () => {
    if (!fbState.config) return;
    const bundle = initFirebaseBundle(fbState.config);
    await signOut(bundle.auth);
    setActiveNav('overview');
  };

  const safeNav: NavSection =
    admin && hasPermission(admin.role, NAV_REQUIRED_PERMISSION[activeNav])
      ? activeNav
      : 'overview';

  const renderPage = () => {
    if (!admin) return null;
    switch (safeNav) {
      case 'overview':
        return <OverviewPage onNavigate={setActiveNav} />;
      case 'users':
        return <UsersPage admin={admin} />;
      case 'moderation':
        return <ModerationPage admin={admin} />;
      case 'bcoin':
        return <BcoinPage admin={admin} />;
      case 'matching':
        return <MatchingPage />;
      case 'chat':
        return <ChatDiagnosticsPage />;
      case 'calls':
        return <CallsPage />;
      case 'ads':
        return <AdsPage admin={admin} />;
      case 'notifications':
        return <NotificationsPage admin={admin} />;
      case 'settings':
        return <SettingsPage admin={admin} />;
      case 'health':
        return <HealthPage admin={admin} />;
      case 'reports':
        return <ReportsPage admin={admin} />;
      case 'audit':
        return <AuditLogsPage />;
      case 'access':
        return <AccessDocsPage admin={admin} />;
      default:
        return <OverviewPage onNavigate={setActiveNav} />;
    }
  };

  return (
    <ErrorBoundary>
      {!fbState.config ? (
        <FirebaseSetupGate
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          onConfigured={handleConfigured}
        />
      ) : initError ? (
        <div className="flex min-h-screen items-center justify-center bg-mm-bg p-6 text-mm-text">
          <div className="w-full max-w-md rounded-xl border border-mm-border bg-mm-surface p-6">
            <h1 className="font-display text-lg font-semibold text-mm-text">
              Firebase initialization failed
            </h1>
            <p className="mt-2 break-words text-xs leading-relaxed text-mm-text-secondary">
              {initError}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-mm-border bg-mm-elevated px-4 py-2 text-xs font-medium text-mm-text cursor-pointer"
              >
                Retry
              </button>
              {fbState.source === 'browser' && (
                <button
                  type="button"
                  onClick={() => void handleResetConfig()}
                  className="rounded-lg bg-mm-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Reconfigure Firebase
                </button>
              )}
            </div>
          </div>
        </div>
      ) : !authReady ? (
        <div className="flex min-h-screen items-center justify-center bg-mm-bg text-mm-text">
          <div className="flex items-center gap-2.5 text-sm text-mm-text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-mm-brand" />
            Verifying administrator session…
          </div>
        </div>
      ) : !admin ? (
        <AdminLoginScreen
          dark={dark}
          projectId={fbState.config.projectId}
          configSource={fbState.source}
          deniedReason={deniedReason}
          deniedEmail={deniedEmail}
          onToggleTheme={() => setDark((d) => !d)}
          onResetConfig={() => void handleResetConfig()}
        />
      ) : (
        <AppShell
          active={safeNav}
          admin={admin}
          projectId={fbState.config.projectId}
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          onNavigate={setActiveNav}
          onSignOut={() => void handleSignOut()}
        >
          {renderPage()}
        </AppShell>
      )}
    </ErrorBoundary>
  );
}
