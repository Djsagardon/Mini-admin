import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Loader2, LogOut, ShieldAlert, Settings2 } from 'lucide-react';
import logoDark from '../../assets/branding/img_mini_match_logo_dark.png';
import logoLight from '../../assets/branding/img_mini_match_logo_light.png';
import { getActiveFirebase } from '../../lib/firebase';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebaseConfig';
import { FilterTabs, ThemeToggle } from '../ui/Primitives';

export function AdminLoginScreen({
  dark,
  projectId,
  configSource,
  deniedReason,
  deniedEmail,
  onToggleTheme,
  onResetConfig,
}: {
  dark: boolean;
  projectId: string;
  configSource: 'env' | 'browser' | 'none';
  deniedReason?: string | null;
  deniedEmail?: string | null;
  onToggleTheme: () => void;
  onResetConfig: () => void;
}) {
  const [mode, setMode] = useState<'google' | 'email'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const { auth } = getActiveFirebase();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const e = err as { code?: string; message?: string };
      if (e.code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing.');
      } else if (e.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Console → Authentication → Settings → Authorized domains.');
      } else {
        setError(e.message || 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { auth } = getActiveFirebase();
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const er = err as { code?: string; message?: string };
      if (er.code === 'auth/invalid-credential' || er.code === 'auth/wrong-password') {
        setError('Invalid email or password.');
      } else if (er.code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is disabled in Firebase Console. Use Google Sign-In or enable Email/Password.');
      } else {
        setError(er.message || 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const { auth } = getActiveFirebase();
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-mm-bg text-mm-text">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8">
        <div className="flex items-center justify-between gap-4">
          <img
            src={dark ? logoDark : logoLight}
            alt="Mini Match"
            className="h-10 w-auto object-contain"
          />
          <div className="flex items-center gap-2">
            {configSource === 'browser' && (
              <button
                type="button"
                onClick={onResetConfig}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-xs font-medium text-mm-text-secondary hover:text-mm-text cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Change project
              </button>
            )}
            <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          </div>
        </div>

        <div className="my-auto flex flex-col items-center py-12">
          <div className="w-full max-w-md rounded-xl border border-mm-border bg-mm-surface p-7">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-mm-text">
              Mini Match Admin
            </h1>
            <p className="mt-1 text-xs text-mm-text-muted">
              Connected project <span className="font-mono text-mm-text-secondary">{projectId}</span>
            </p>

            {deniedReason ? (
              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-mm-err/30 bg-mm-bg p-4">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-mm-err" />
                  <div className="text-xs leading-relaxed">
                    <p className="font-semibold text-mm-text">Administrator access denied</p>
                    {deniedEmail && (
                      <p className="mt-1 font-mono text-mm-text-secondary">{deniedEmail}</p>
                    )}
                    <p className="mt-1.5 text-mm-text-muted">{deniedReason}</p>
                  </div>
                </div>
                <p className="text-xs text-mm-text-muted">
                  Authorized access requires either Firebase Auth custom claims
                  (<span className="font-mono">role</span> / <span className="font-mono">admin: true</span>),
                  membership in a readable <span className="font-mono">/admins/&#123;uid&#125;</span> allowlist,
                  or the verified primary admin email (<span className="font-mono">{PRIMARY_ADMIN_EMAIL}</span>).
                </p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-mm-border bg-mm-elevated px-4 py-2.5 text-sm font-medium text-mm-text hover:bg-mm-border/60 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out and switch account
                </button>
              </div>
            ) : (
              <div className="mt-6">
                <FilterTabs
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'google', label: 'Google Sign-In' },
                    { value: 'email', label: 'Email & Password' },
                  ]}
                />

                {mode === 'google' ? (
                  <div className="mt-5 space-y-4">
                    <p className="text-xs leading-relaxed text-mm-text-muted">
                      Sign in with your verified administrator Google account. Permissions are
                      enforced by Firebase Security Rules and Auth token claims—never by client-side passwords.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleGoogleSignIn}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mm-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-mm-brand-hover disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      Continue with Google
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleEmailSignIn} className="mt-5 space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-mm-text-secondary">
                        Admin email
                      </label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-text focus:border-mm-brand focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-mm-text-secondary">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-text focus:border-mm-brand focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mm-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-mm-brand-hover disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      Sign in
                    </button>
                  </form>
                )}

                {error && (
                  <p role="alert" className="mt-4 text-xs font-medium text-mm-err">
                    {error}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
