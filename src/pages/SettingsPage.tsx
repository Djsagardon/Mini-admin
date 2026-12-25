import React, { useCallback, useEffect, useState } from 'react';
import { Info, Loader2, Save } from 'lucide-react';
import { DEFAULT_APP_CONFIG, fetchAppConfig, saveAppConfig } from '../lib/adminService';
import {
  ANDROID_CURRENT_VERSION,
  ANDROID_CURRENT_VERSION_CODE,
} from '../lib/firebaseConfig';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import type { AdminIdentity, AppConfigRecord } from '../types/models';
import { ErrorNotice, PageHeader, Panel } from '../components/ui/Primitives';

export function SettingsPage({ admin }: { admin: AdminIdentity }) {
  const [config, setConfig] = useState<AppConfigRecord>(DEFAULT_APP_CONFIG);
  const [docExists, setDocExists] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const canEdit = hasPermission(admin.role, 'edit_settings');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAppConfig();
      setConfig(res.data);
      setDocExists(res.exists);
    } catch (err) {
      setError(parseFirestoreError(err, 'Unable to read /app_config/global'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await saveAppConfig(admin, config);
      setDocExists(true);
      setSavedMsg('Saved to /app_config/global and recorded in admin_audit_logs.');
    } catch (err) {
      setError(parseFirestoreError(err, 'Could not save app settings'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof AppConfigRecord, label: string, description: string) => (
    <label className="flex items-start justify-between gap-4 border-b border-mm-border py-3 last:border-b-0">
      <div>
        <p className="text-sm font-medium text-mm-text">{label}</p>
        <p className="text-xs text-mm-text-muted">{description}</p>
      </div>
      <input
        type="checkbox"
        disabled={!canEdit || loading}
        checked={Boolean(config[key])}
        onChange={(e) => setConfig((prev) => ({ ...prev, [key]: e.target.checked }))}
        className="mt-1 h-4 w-4 shrink-0"
      />
    </label>
  );

  return (
    <div>
      <PageHeader
        title="App Settings"
        description={`Remote configuration document /app_config/global. Android repo version: v${ANDROID_CURRENT_VERSION} (Build ${ANDROID_CURRENT_VERSION_CODE}).`}
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-mm-border bg-mm-surface p-4 text-xs text-mm-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-mm-warn" />
        <p className="leading-relaxed">
          <span className="font-semibold text-mm-text">Repository audit finding:</span> The current
          Mini Match Android APK does not yet subscribe to <span className="font-mono">/app_config/global</span>{' '}
          or Firebase Remote Config. Add the recommended <span className="font-mono">/app_config</span> rule
          and a read listener in a future APK release to activate zero-update remote toggling.
        </p>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      {savedMsg && (
        <div className="mb-4 rounded-lg border border-mm-ok/30 bg-mm-surface px-4 py-2.5 text-xs font-medium text-mm-ok">
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel className="p-5">
            <h2 className="font-display text-base font-semibold text-mm-text">Availability &amp; maintenance</h2>
            <div className="mt-2">
              {toggle('maintenanceMode', 'Maintenance mode', 'Shows maintenance screen to users when enabled in APK.')}
              {toggle('registrationEnabled', 'New user registrations', 'Allow new accounts to complete onboarding.')}
              {toggle('discoverEnabled', 'Discover feature', 'Enable profile discovery feed.')}
              {toggle('chatEnabled', 'Messaging', 'Allow sending new chat messages.')}
              {toggle('callsEnabled', 'Audio & video calls', 'Allow WebRTC voice and video sessions.')}
            </div>
            <label className="mt-4 block text-xs">
              <span className="text-mm-text-muted">Maintenance message</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={config.maintenanceMessage}
                onChange={(e) => setConfig((p) => ({ ...p, maintenanceMessage: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-xs text-mm-text"
              />
            </label>
          </Panel>

          <Panel className="p-5">
            <h2 className="font-display text-base font-semibold text-mm-text">Version gating &amp; updates</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-mm-text-muted">Min supported version</span>
                <input
                  disabled={!canEdit}
                  value={config.minSupportedVersion}
                  onChange={(e) => setConfig((p) => ({ ...p, minSupportedVersion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Min versionCode</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.minSupportedVersionCode}
                  onChange={(e) => setConfig((p) => ({ ...p, minSupportedVersionCode: Number(e.target.value) || 1 }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Latest recommended</span>
                <input
                  disabled={!canEdit}
                  value={config.latestVersion}
                  onChange={(e) => setConfig((p) => ({ ...p, latestVersion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Latest versionCode</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.latestVersionCode}
                  onChange={(e) => setConfig((p) => ({ ...p, latestVersionCode: Number(e.target.value) || 1 }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
            </div>
            <label className="mt-4 flex items-center gap-2 text-xs text-mm-text-secondary">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={config.updateNotificationEnabled}
                onChange={(e) => setConfig((p) => ({ ...p, updateNotificationEnabled: e.target.checked }))}
              />
              Show in-app update prompt
            </label>
            <label className="mt-3 block text-xs">
              <span className="text-mm-text-muted">Update message</span>
              <input
                disabled={!canEdit}
                value={config.updateMessage}
                onChange={(e) => setConfig((p) => ({ ...p, updateMessage: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text"
              />
            </label>
          </Panel>

          <Panel className="p-5">
            <h2 className="font-display text-base font-semibold text-mm-text">Bcoin policy defaults (BcoinPolicy.kt)</h2>
            <p className="mt-0.5 text-xs text-mm-text-muted">
              Matches Android defaults: deduction flags start disabled until pre-Bcoin account migration is confirmed.
            </p>
            <div className="mt-2">
              {toggle('welcomeBonusEnabled', 'Welcome bonus', 'One-time bonus on completed profile initialization.')}
              {toggle('bcoinMatchRequestEnabled', 'Charge for match requests', 'Requires matching rule cost in firestore.rules.')}
              {toggle('bcoinMessageEnabled', 'Charge for messages', 'Requires matching rule cost in firestore.rules.')}
              {toggle('bcoinCallsEnabled', 'Charge for connected calls', 'Bills per completed 5-minute call block.')}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <label className="block">
                <span className="text-mm-text-muted">Welcome</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.welcomeBonusAmount}
                  onChange={(e) => setConfig((p) => ({ ...p, welcomeBonusAmount: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Audio / 5m</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.audioCallCostPerBlock}
                  onChange={(e) => setConfig((p) => ({ ...p, audioCallCostPerBlock: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Video / 5m</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.videoCallCostPerBlock}
                  onChange={(e) => setConfig((p) => ({ ...p, videoCallCostPerBlock: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="font-display text-base font-semibold text-mm-text">Announcement &amp; support (AppLinksConfig.kt)</h2>
            <div className="mt-3 space-y-3 text-xs">
              <label className="flex items-center gap-2 text-mm-text-secondary">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={config.announcementEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, announcementEnabled: e.target.checked }))}
                />
                Show user-facing announcement banner
              </label>
              <input
                disabled={!canEdit}
                value={config.announcementTitle}
                onChange={(e) => setConfig((p) => ({ ...p, announcementTitle: e.target.value }))}
                placeholder="Announcement title"
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-mm-text"
              />
              <textarea
                rows={2}
                disabled={!canEdit}
                value={config.announcementBody}
                onChange={(e) => setConfig((p) => ({ ...p, announcementBody: e.target.value }))}
                placeholder="Announcement message"
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-mm-text"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  disabled={!canEdit}
                  value={config.supportEmail}
                  onChange={(e) => setConfig((p) => ({ ...p, supportEmail: e.target.value }))}
                  placeholder="Support email"
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-mm-text"
                />
                <input
                  disabled={!canEdit}
                  value={config.supportHours}
                  onChange={(e) => setConfig((p) => ({ ...p, supportHours: e.target.value }))}
                  placeholder="Support hours"
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-mm-text"
                />
              </div>
              <input
                disabled={!canEdit}
                value={config.playStoreUrl}
                onChange={(e) => setConfig((p) => ({ ...p, playStoreUrl: e.target.value }))}
                placeholder="Play Store URL (https://play.google.com/...)"
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
              />
              <p className="text-mm-text-muted">
                Document state: {docExists ? 'Present (/app_config/global)' : 'Not yet created in Firestore'}
              </p>
            </div>
          </Panel>
        </div>

        {canEdit && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-mm-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-mm-brand-hover disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save app settings
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
