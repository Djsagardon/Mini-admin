import React, { useCallback, useEffect, useState } from 'react';
import { Info, Loader2, Save } from 'lucide-react';
import {
  DEFAULT_AD_CONFIG,
  fetchAdConfig,
  fetchRecentBcoinTransactions,
  saveAdConfig,
} from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import type {
  AdPlacementConfigRecord,
  AdminIdentity,
  BcoinTransaction,
} from '../types/models';
import {
  ErrorNotice,
  PageHeader,
  Panel,
  formatDateTime,
} from '../components/ui/Primitives';

export function AdsPage({ admin }: { admin: AdminIdentity }) {
  const [config, setConfig] = useState<AdPlacementConfigRecord>(DEFAULT_AD_CONFIG);
  const [docExists, setDocExists] = useState(false);
  const [rewardTxs, setRewardTxs] = useState<BcoinTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const canEdit = hasPermission(admin.role, 'edit_ads');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await fetchAdConfig();
      setConfig(cfg.data);
      setDocExists(cfg.exists);
      try {
        const allTxs = await fetchRecentBcoinTransactions(100);
        setRewardTxs(allTxs.filter((t) => t.type === 'future_reward' && t.direction === 'credit'));
      } catch {
        setRewardTxs([]);
      }
    } catch (err) {
      setError(parseFirestoreError(err, 'Unable to read /ad_config/global'));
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
      await saveAdConfig(admin, config);
      setDocExists(true);
      setSavedMsg('Saved to /ad_config/global and recorded in admin_audit_logs.');
    } catch (err) {
      setError(parseFirestoreError(err, 'Could not save ad configuration'));
    } finally {
      setSaving(false);
    }
  };

  const setNum = <K extends keyof AdPlacementConfigRecord>(key: K, value: string) => {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setConfig((prev) => ({ ...prev, [key]: parsed }));
    }
  };

  return (
    <div>
      <PageHeader
        title="AdMob Policy"
        description="Configure placement flags and frequency caps mirroring AdConfig.kt. Revenue and impression reporting are intentionally omitted because the AdMob Reporting API is not connected."
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-mm-border bg-mm-surface p-4 text-xs text-mm-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-mm-warn" />
        <p className="leading-relaxed">
          <span className="font-semibold text-mm-text">Android sync notice:</span> Mini Match Android
          currently reads AdMob IDs from compile-time BuildConfig and holds default frequency caps
          in <span className="font-mono">AdConfig.kt</span>. Saving changes here persists them in
          <span className="font-mono"> /ad_config/global</span> (once added to firestore.rules),
          and an Android APK update is required for the app to fetch them remotely. Never store
          secret credentials in this form.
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
          {/* App Open */}
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-mm-text">App Open Ads</h2>
              <label className="flex items-center gap-2 text-xs font-medium text-mm-text-secondary">
                <input
                  type="checkbox"
                  disabled={!canEdit || loading}
                  checked={config.appOpenEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, appOpenEnabled: e.target.checked }))}
                />
                Enabled
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-mm-text-muted">Cooldown (minutes)</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.appOpenCooldownMinutes}
                  onChange={(e) => setNum('appOpenCooldownMinutes', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Max per session</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.appOpenMaxPerSession}
                  onChange={(e) => setNum('appOpenMaxPerSession', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Min gap after any ad (s)</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.appOpenMinGapAfterAnyAdSeconds}
                  onChange={(e) => setNum('appOpenMinGapAfterAnyAdSeconds', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Cache max age (hours)</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.appOpenCacheMaxHours}
                  onChange={(e) => setNum('appOpenCacheMaxHours', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
            </div>
          </Panel>

          {/* Interstitial */}
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-mm-text">Interstitial Ads</h2>
              <label className="flex items-center gap-2 text-xs font-medium text-mm-text-secondary">
                <input
                  type="checkbox"
                  disabled={!canEdit || loading}
                  checked={config.interstitialEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, interstitialEnabled: e.target.checked }))}
                />
                Enabled
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-mm-text-muted">Cooldown (seconds)</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.interstitialCooldownSeconds}
                  onChange={(e) => setNum('interstitialCooldownSeconds', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Max per session</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.interstitialMaxPerSession}
                  onChange={(e) => setNum('interstitialMaxPerSession', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Min actions between ads</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.interstitialMinActionsBetweenAds}
                  onChange={(e) => setNum('interstitialMinActionsBetweenAds', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Min gap after call (s)</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.interstitialMinGapAfterCallSeconds}
                  onChange={(e) => setNum('interstitialMinGapAfterCallSeconds', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
            </div>
          </Panel>

          {/* Rewarded */}
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-mm-text">Rewarded Ads</h2>
              <label className="flex items-center gap-2 text-xs font-medium text-mm-text-secondary">
                <input
                  type="checkbox"
                  disabled={!canEdit || loading}
                  checked={config.rewardedEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, rewardedEnabled: e.target.checked }))}
                />
                Enabled
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-mm-text-muted">Bcoin per reward</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.rewardedBcoinAmount}
                  onChange={(e) => setNum('rewardedBcoinAmount', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
              <label className="block">
                <span className="text-mm-text-muted">Daily cap per user</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={config.rewardedDailyCap}
                  onChange={(e) => setNum('rewardedDailyCap', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-mm-text"
                />
              </label>
            </div>
            <p className="mt-3 text-xs text-mm-text-muted">
              Production rewarded Bcoin credits require server-side AdMob SSV verification (not available on Spark client-only hosting).
            </p>
          </Panel>

          {/* Banner & Mode */}
          <Panel className="p-5">
            <h2 className="font-display text-base font-semibold text-mm-text">Banner &amp; mode status</h2>
            <div className="mt-4 space-y-3 text-xs">
              <label className="flex items-center justify-between">
                <span className="text-mm-text-secondary">Banner placement (not yet in Android APK)</span>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={config.bannerEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, bannerEnabled: e.target.checked }))}
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="text-mm-text-secondary">Official Google test mode flag</span>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={config.testModeFlag}
                  onChange={(e) => setConfig((p) => ({ ...p, testModeFlag: e.target.checked }))}
                />
              </label>
              <div className="border-t border-mm-border pt-3 text-mm-text-muted">
                Firestore document state:{' '}
                <span className="font-medium text-mm-text">
                  {docExists ? 'Present (/ad_config/global)' : 'Showing AdConfig.kt defaults (not saved yet)'}
                </span>
              </div>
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
              Save AdMob policy
            </button>
          </div>
        )}
      </form>

      {/* Reward credit transactions */}
      <Panel className="mt-6">
        <div className="border-b border-mm-border px-4 py-3">
          <h2 className="font-display text-base font-semibold text-mm-text">
            Recent reward / credit ledger entries
          </h2>
        </div>
        {rewardTxs.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-mm-text-muted">
            No credit transactions of type <span className="font-mono">future_reward</span> found in the latest ledger scan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-2.5">User UID</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {rewardTxs.map((t) => (
                  <tr key={`${t.userId}_${t.id}`}>
                    <td className="px-4 py-2 font-mono text-mm-text-secondary">{t.userId.slice(0, 14)}</td>
                    <td className="px-4 py-2 text-mm-text-secondary">{t.reason}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-mm-ok">+{t.amount}</td>
                    <td className="px-4 py-2 text-right font-mono text-mm-text-muted">{formatDateTime(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
