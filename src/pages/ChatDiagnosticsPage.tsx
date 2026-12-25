import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, RefreshCw } from 'lucide-react';
import { fetchMatches } from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { toMillis, type MatchRecord } from '../types/models';
import {
  CopyableId,
  EmptyState,
  ErrorNotice,
  PageHeader,
  Panel,
  SkeletonRows,
  StatTile,
  formatDateTime,
} from '../components/ui/Primitives';

export function ChatDiagnosticsPage() {
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatches(200);
      setMatches(data);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load conversation metadata'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = useMemo(() => {
    const now = Date.now();
    let active24h = 0;
    let active7d = 0;
    let totalUnread = 0;
    let silentMatches = 0;

    for (const m of matches) {
      const ts = toMillis(m.lastMessageTimestamp);
      if (!ts) {
        silentMatches += 1;
      } else {
        if (now - ts < 86_400_000) active24h += 1;
        if (now - ts < 7 * 86_400_000) active7d += 1;
      }
      for (const count of Object.values(m.unreadCounts)) {
        totalUnread += Math.max(0, count);
      }
    }
    return { active24h, active7d, totalUnread, silentMatches };
  }, [matches]);

  return (
    <div>
      <PageHeader
        title="Chat Diagnostics"
        description="Aggregate messaging activity and unread delivery counts derived from /matches metadata. Private conversation bodies are intentionally never fetched or displayed."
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

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-mm-border bg-mm-surface p-4 text-xs text-mm-text-secondary">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-mm-brand" />
        <p className="leading-relaxed">
          <span className="font-semibold text-mm-text">Privacy boundary enforced:</span> This panel
          intentionally omits unrestricted access to private message text. To investigate an abuse
          complaint, use the Moderation queue to review user-submitted reports, timestamps, and
          account IDs. The Android app also does not currently log failed-message error codes into
          a dedicated Firestore diagnostics collection.
        </p>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Active threads (24h)" value={metrics.active24h} tone="ok" />
        <StatTile label="Active threads (7d)" value={metrics.active7d} />
        <StatTile label="Total unread count" value={metrics.totalUnread} sublabel="Sum across loaded matches" />
        <StatTile label="Matches without activity" value={metrics.silentMatches} />
      </div>

      <Panel className="mt-6">
        <div className="border-b border-mm-border px-4 py-3">
          <h2 className="font-display text-base font-semibold text-mm-text">
            Conversation metadata (timestamps &amp; IDs only)
          </h2>
        </div>

        {loading ? (
          <SkeletonRows rows={6} cols={5} />
        ) : matches.length === 0 ? (
          <EmptyState title="No conversations recorded" description="Match threads will appear here once members start connecting." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Match ID</th>
                  <th className="px-4 py-3">Participants (UIDs)</th>
                  <th className="px-4 py-3">Last sender UID</th>
                  <th className="px-4 py-3 text-right">Unread sum</th>
                  <th className="px-4 py-3 text-right">Last message time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {matches.map((m) => {
                  const unread = Object.values(m.unreadCounts).reduce((a, b) => a + Math.max(0, b), 0);
                  return (
                    <tr key={m.id} className="h-11 hover:bg-mm-elevated/40">
                      <td className="px-4 py-2"><CopyableId value={m.id} maxChars={16} /></td>
                      <td className="px-4 py-2 font-mono text-mm-text-secondary">
                        {m.user1MemberId || m.user1Id.slice(0, 8)} · {m.user2MemberId || m.user2Id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2">
                        {m.lastMessageSenderId ? <CopyableId value={m.lastMessageSenderId} maxChars={14} /> : <span className="text-mm-text-muted">—</span>}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text">{unread}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                        {formatDateTime(m.lastMessageTimestamp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
