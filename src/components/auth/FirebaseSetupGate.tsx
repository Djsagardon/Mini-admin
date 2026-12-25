import React, { useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import logoDark from '../../assets/branding/img_mini_match_logo_dark.png';
import logoLight from '../../assets/branding/img_mini_match_logo_light.png';
import {
  EXPECTED_PROJECT_ID,
  parseFirebaseSnippet,
  saveBrowserFirebaseConfig,
} from '../../lib/firebaseConfig';
import type { FirebaseWebConfig } from '../../types/models';
import { ThemeToggle } from '../ui/Primitives';

export function FirebaseSetupGate({
  dark,
  onToggleTheme,
  onConfigured,
}: {
  dark: boolean;
  onToggleTheme: () => void;
  onConfigured: (cfg: FirebaseWebConfig) => void;
}) {
  const [snippet, setSnippet] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState(`${EXPECTED_PROJECT_ID}.firebaseapp.com`);
  const [projectId, setProjectId] = useState(EXPECTED_PROJECT_ID);
  const [storageBucket, setStorageBucket] = useState(`${EXPECTED_PROJECT_ID}.firebasestorage.app`);
  const [messagingSenderId, setMessagingSenderId] = useState('');
  const [appId, setAppId] = useState('');
  const [allowOtherProject, setAllowOtherProject] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleParseSnippet = (text: string) => {
    setSnippet(text);
    const parsed = parseFirebaseSnippet(text);
    if (parsed.apiKey) setApiKey(parsed.apiKey);
    if (parsed.authDomain) setAuthDomain(parsed.authDomain);
    if (parsed.projectId) setProjectId(parsed.projectId);
    if (parsed.storageBucket) setStorageBucket(parsed.storageBucket);
    if (parsed.messagingSenderId) setMessagingSenderId(parsed.messagingSenderId);
    if (parsed.appId) setAppId(parsed.appId);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!apiKey.trim() || !authDomain.trim() || !projectId.trim() || !messagingSenderId.trim() || !appId.trim()) {
      setError('Please fill in all required Firebase Web App fields (apiKey, authDomain, projectId, messagingSenderId, appId).');
      return;
    }

    if (projectId.trim() !== EXPECTED_PROJECT_ID && !allowOtherProject) {
      setError(
        `Project ID "${projectId.trim()}" does not match the Mini Match Android project "${EXPECTED_PROJECT_ID}". Enable the override checkbox only if you intentionally migrated projects.`
      );
      return;
    }

    const cfg: FirebaseWebConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      projectId: projectId.trim(),
      storageBucket: storageBucket.trim() || `${projectId.trim()}.firebasestorage.app`,
      messagingSenderId: messagingSenderId.trim(),
      appId: appId.trim(),
    };

    saveBrowserFirebaseConfig(cfg);
    onConfigured(cfg);
  };

  return (
    <div className="min-h-screen bg-mm-bg text-mm-text">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8">
        <div className="flex items-center justify-between">
          <img
            src={dark ? logoDark : logoLight}
            alt="Mini Match"
            className="h-10 w-auto object-contain"
          />
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
        </div>

        <div className="my-auto grid gap-10 py-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-mm-text text-balance">
              Connect to your Mini Match Firebase project
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-mm-text-secondary">
              This admin panel connects directly to the exact same Firebase project discovered in
              your Android repository (<span className="font-mono text-mm-text">{EXPECTED_PROJECT_ID}</span>).
              No duplicate database or mock data is used.
            </p>

            <div className="mt-6 space-y-3 border-t border-mm-border pt-6 text-xs text-mm-text-secondary">
              <p className="font-semibold text-mm-text">Where to find these values (public Web SDK config):</p>
              <ol className="list-decimal space-y-2 pl-4 leading-relaxed">
                <li>Open Firebase Console for <span className="font-mono">{EXPECTED_PROJECT_ID}</span>.</li>
                <li>Go to Project Settings &rarr; General &rarr; Your apps &rarr; Add a Web app (if none exists yet).</li>
                <li>Copy the <span className="font-mono">firebaseConfig</span> object and paste it into the quick-import box.</li>
                <li>Add this host domain under Authentication &rarr; Settings &rarr; Authorized domains.</li>
              </ol>
              <a
                href={`https://console.firebase.google.com/project/${EXPECTED_PROJECT_ID}/settings/general`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 pt-1 font-medium text-mm-brand hover:underline"
              >
                Open Firebase Console
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-6 flex items-start gap-2.5 text-xs text-mm-text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mm-ok" />
              <p>
                Only public Firebase Web SDK identifiers are entered here. Never paste a service
                account JSON, private key, or FCM server secret into the browser.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-mm-border bg-mm-surface p-6 lg:col-span-7"
          >
            <h2 className="font-display text-lg font-semibold text-mm-text">
              Firebase Web App Configuration
            </h2>
            <p className="mt-1 text-xs text-mm-text-muted">
              Saved only in this browser, or configure via <span className="font-mono">VITE_FIREBASE_*</span> environment variables for static hosting.
            </p>

            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-mm-text-secondary">
                Quick-import (paste firebaseConfig snippet or JSON)
              </label>
              <textarea
                value={snippet}
                onChange={(e) => handleParseSnippet(e.target.value)}
                rows={3}
                placeholder={'const firebaseConfig = { apiKey: "...", projectId: "dating-buddy-b3581", ... };'}
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Project ID</label>
                <input
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Auth Domain</label>
                <input
                  required
                  value={authDomain}
                  onChange={(e) => setAuthDomain(e.target.value)}
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Web API Key</label>
                <input
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Messaging Sender ID</label>
                <input
                  required
                  value={messagingSenderId}
                  onChange={(e) => setMessagingSenderId(e.target.value)}
                  placeholder="1234567890"
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Web App ID</label>
                <input
                  required
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1:1234567890:web:..."
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">Storage Bucket (optional)</label>
                <input
                  value={storageBucket}
                  onChange={(e) => setStorageBucket(e.target.value)}
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
              </div>
            </div>

            {projectId.trim() !== EXPECTED_PROJECT_ID && (
              <label className="mt-4 flex items-center gap-2 text-xs text-mm-warn">
                <input
                  type="checkbox"
                  checked={allowOtherProject}
                  onChange={(e) => setAllowOtherProject(e.target.checked)}
                />
                I understand this differs from {EXPECTED_PROJECT_ID} and intend to connect here.
              </label>
            )}

            {error && (
              <p role="alert" className="mt-4 text-xs font-medium text-mm-err">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="mt-6 w-full rounded-lg bg-mm-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-mm-brand-hover transition-colors cursor-pointer"
            >
              Save &amp; Connect to Firebase
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
