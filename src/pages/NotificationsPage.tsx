import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, Send } from 'lucide-react';
import {
  createBroadcastRecord,
  fetchBroadcasts,
  fetchFcmTokenStats,
} from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import type { AdminBroadcastRecord, AdminIdentity } from '../types/models';
import {
  ConfirmDialog,
  EmptyState,
  ErrorNotice,
  FilterTabs,
  PageHeader,
  Panel,
  SkeletonRows,
  StatTile,
  StatusLabel,
  formatDateTime,
} from '../components/ui/Primitives';

export function NotificationsPage({ admin }: { admin: AdminIdentity }) {
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastRecord[]>([]);
  const [tokenStats, setTokenStats] = useState<{
    sampledUsers: number;
    usersWithTokens: number;
    usersWithoutTokens: number;
    totalTokens: number;
    potentialInvalidTokens: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const [audience, setAudience] = useState<'all' | 'selected' | 'single'>('all');
  const [targetUidsText, setTargetUidsText] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('admin_announcement');
  const [writeDirectInbox, setWriteDirectInbox] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const canSend = hasPermission(admin.role, 'send_notifications');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bList, fcm] = await Promise.all([
        fetchBroadcasts(50),
        fetchFcmTokenStats(200),
      ]);
      setBroadcasts(bList);
      setTokenStats(fcm);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load notification records'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const parsedTargetIds = targetUidsText
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!title.trim() || !message.trim()) {
      setFeedback({ tone: 'err', text: 'Enter both a notification title and message.' });
      return;
    }
    if (audience !== 'all' && parsedTargetIds.length === 0) {
      setFeedback({ tone: 'err', text: 'Provide at least one target Firebase UID.' });
      return;
    }
    setConfirmOpen(true);
  };

  const executeSend = async () => {
    setSending(true);
    setFeedback(null);
    try {
      const res = await createBroadcastRecord({
        admin,
        title,
        message,
        targetAudience: audience,
        targetUserIds: parsedTargetIds,
        category,
        writeDirectInbox,
      });
      setFeedback({
        tone: 'ok',
        text: `Broadcast saved (${res.broadcastId}). Direct in-app inbox notifications written: ${res.inboxWrittenCount}. Background FCM push remains pending until the Cloud Function sender runs (Blaze plan).`,
      });
      setTitle('');
      setMessage('');
      setTargetUidsText('');
      setConfirmOpen(false);
      await load();
    } catch (err) {
      setFeedback({ tone: 'err', text: parseFirestoreError(err).message });
      setConfirmOpen(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Manage announcement broadcasts and inspect FCM token registration coverage. Background push delivery requires the server-side FCM Cloud Function."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-mm-border bg-mm-surface px-3.5 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-mm-warn/35 bg-mm-surface p-4 text-xs text-mm-text-secondary">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-mm-warn" />
        <p className="leading-relaxed">
          <span className="font-semibold text-mm-text">Spark Free plan delivery status:</span>{' '}
          Never expose Firebase Admin SDK service-account credentials in the browser. Saving a
          broadcast creates a real document in <span className="font-mono">/broadcasts</span> (and
          optionally in-app inbox items under <span className="font-mono">/users/&#123;uid&#125;/notifications</span>
          for targeted sends up to 25 users). Background Android push delivery via FCM is NOT
          claimed until the <span className="font-mono">sendAdminBroadcast</span> /{' '}
          <span className="font-mono">onAdminBroadcastCreated</span> backend runs.
        </p>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Sampled users" value={tokenStats ? tokenStats.sampledUsers : '—'} />
        <StatTile label="With FCM tokens" value={tokenStats ? tokenStats.usersWithTokens : '—'} tone="ok" />
        <StatTile label="Total registered tokens" value={tokenStats ? tokenStats.totalTokens : '—'} />
        <StatTile
          label="Malformed token flags"
          value={tokenStats ? tokenStats.potentialInvalidTokens : '—'}
          sublabel="Length < 40 or whitespace"
          tone={tokenStats && tokenStats.potentialInvalidTokens > 0 ? 'warn' : 'default'}
        />
      </div>

      {canSend && (
        <Panel className="mt-6 p-5">
          <h2 className="font-display text-base font-semibold text-mm-text">Compose announcement</h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <FilterTabs
                value={audience}
                onChange={setAudience}
                options={[
                  { value: 'all', label: 'All users' },
                  { value: 'single', label: 'Single UID' },
                  { value: 'selected', label: 'Selected UIDs' },
                ]}
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text focus:border-mm-brand focus:outline-none"
              >
                <option value="admin_announcement">Official announcement</option>
                <option value="safety">Safety notice</option>
                <option value="system">System update</option>
              </select>
            </div>

            {audience !== 'all' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-mm-text-secondary">
                  Target Firebase UID(s) (comma or newline separated)
                </label>
                <textarea
                  rows={2}
                  value={targetUidsText}
                  onChange={(e) => setTargetUidsText(e.target.value)}
                  placeholder="uid_1, uid_2"
                  className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-xs text-mm-text focus:border-mm-brand focus:outline-none"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-mm-text-secondary">
                  <input
                    type="checkbox"
                    checked={writeDirectInbox}
                    onChange={(e) => setWriteDirectInbox(e.target.checked)}
                  />
                  Also deliver directly to each user&apos;s in-app notifications inbox (max 25 UIDs)
                </label>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-mm-text-secondary">
                Title (max 160 chars)
              </label>
              <input
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Important Mini Match update"
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-text focus:border-mm-brand focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-mm-text-secondary">
                Message (max 4000 chars)
              </label>
              <textarea
                rows={4}
                maxLength={4000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a clear message for members..."
                className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-text focus:border-mm-brand focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-mm-brand px-4 py-2 text-xs font-semibold text-white hover:bg-mm-brand-hover disabled:opacity-50 cursor-pointer"
              >
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Save broadcast
              </button>
            </div>

            {feedback && (
              <p className={`text-xs font-medium ${feedback.tone === 'ok' ? 'text-mm-ok' : 'text-mm-err'}`}>
                {feedback.text}
              </p>
            )}
          </form>
        </Panel>
      )}

      <Panel className="mt-6">
        <div className="border-b border-mm-border px-4 py-3">
          <h2 className="font-display text-base font-semibold text-mm-text">Broadcast history</h2>
        </div>
        {loading ? (
          <SkeletonRows rows={5} cols={5} />
        ) : broadcasts.length === 0 ? (
          <EmptyState title="No broadcasts yet" description="Saved announcements in /broadcasts appear here with exact push delivery counts." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Audience</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">FCM pushes</th>
                  <th className="px-4 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {broadcasts.map((b) => (
                  <tr key={b.broadcastId} className="h-11 hover:bg-mm-elevated/40">
                    <td className="max-w-sm truncate px-4 py-2 font-medium text-mm-text">{b.title}</td>
                    <td className="px-4 py-2 capitalize text-mm-text-secondary">
                      {b.targetAudience}
                      {b.targetAudience !== 'all' && ` (${b.targetUserIds.length})`}
                    </td>
                    <td className="px-4 py-2"><StatusLabel status={b.status} /></td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {b.pushSuccessCount} / {b.recipientCount || '—'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(b.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={confirmOpen}
        title="Publish broadcast record?"
        description={`Creates a /broadcasts document targeting "${audience}". Background FCM push delivery requires the Cloud Functions sender and will show 0 pushes sent until dispatched by a trusted server.`}
        confirmLabel="Publish record"
        busy={sending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void executeSend()}
      />
    </div>
  );
}
