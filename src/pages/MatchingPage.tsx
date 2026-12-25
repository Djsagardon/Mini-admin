import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchMatchRequests, fetchMatches } from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import type { MatchRecord, MatchRequestRecord } from '../types/models';
import {
  CopyableId,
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

export function MatchingPage() {
  const [tab, setTab] = useState<'requests' | 'matches'>('requests');
  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'accepted' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<MatchRequestRecord[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, ms] = await Promise.all([
        fetchMatchRequests(150, 'all'),
        fetchMatches(150),
      ]);
      setRequests(reqs);
      setMatches(ms);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load matching records'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'pending').length;
    const accepted = requests.filter((r) => r.status === 'accepted').length;
    const rejected = requests.filter((r) => r.status === 'rejected').length;
    return { pending, accepted, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (reqFilter !== 'all' && r.status !== reqFilter) return false;
      if (q) {
        return (
          r.id.toLowerCase().includes(q) ||
          r.senderId.toLowerCase().includes(q) ||
          r.receiverId.toLowerCase().includes(q) ||
          r.senderName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [requests, reqFilter, search]);

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.user1MemberId.toLowerCase().includes(q) ||
        m.user2MemberId.toLowerCase().includes(q) ||
        m.user1Name.toLowerCase().includes(q) ||
        m.user2Name.toLowerCase().includes(q) ||
        m.user1Id.toLowerCase().includes(q) ||
        m.user2Id.toLowerCase().includes(q)
    );
  }, [matches, search]);

  return (
    <div>
      <PageHeader
        title="Matching"
        description="Inspect match requests and confirmed matches across /match_requests and /matches without altering user preferences."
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

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Loaded matches" value={matches.length} />
        <StatTile label="Pending requests" value={stats.pending} tone="warn" />
        <StatTile label="Accepted requests" value={stats.accepted} tone="ok" />
        <StatTile label="Rejected requests" value={stats.rejected} />
      </div>

      <Panel className="mt-6">
        <div className="flex flex-col gap-3 border-b border-mm-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <FilterTabs
              value={tab}
              onChange={setTab}
              options={[
                { value: 'requests', label: 'Match requests', count: requests.length },
                { value: 'matches', label: 'Confirmed matches', count: matches.length },
              ]}
            />
            {tab === 'requests' && (
              <FilterTabs
                value={reqFilter}
                onChange={setReqFilter}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'accepted', label: 'Accepted' },
                  { value: 'rejected', label: 'Rejected' },
                ]}
              />
            )}
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Member ID, UID, or name..."
            className="w-full max-w-xs rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
          />
        </div>

        {loading ? (
          <SkeletonRows rows={6} cols={5} />
        ) : tab === 'requests' ? (
          filteredRequests.length === 0 ? (
            <EmptyState title="No match requests" description="No documents in /match_requests match this filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                  <tr>
                    <th className="px-4 py-3">Sender</th>
                    <th className="px-4 py-3">Sender UID</th>
                    <th className="px-4 py-3">Receiver UID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mm-border">
                  {filteredRequests.map((r) => (
                    <tr key={r.id} className="h-11 hover:bg-mm-elevated/40">
                      <td className="px-4 py-2 font-medium text-mm-text">
                        {r.senderName || '—'}
                        {r.senderAge > 0 && <span className="ml-1 font-normal text-mm-text-muted">({r.senderAge})</span>}
                        {r.senderCity && <span className="ml-1 font-normal text-mm-text-muted">· {r.senderCity}</span>}
                      </td>
                      <td className="px-4 py-2"><CopyableId value={r.senderId} maxChars={14} /></td>
                      <td className="px-4 py-2"><CopyableId value={r.receiverId} maxChars={14} /></td>
                      <td className="px-4 py-2"><StatusLabel status={r.status} /></td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                        {formatDateTime(r.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredMatches.length === 0 ? (
          <EmptyState title="No matches found" description="No documents in /matches match this search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Match ID</th>
                  <th className="px-4 py-3">Participant 1</th>
                  <th className="px-4 py-3">Participant 2</th>
                  <th className="px-4 py-3 text-right">Last activity</th>
                  <th className="px-4 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {filteredMatches.map((m) => (
                  <tr key={m.id} className="h-11 hover:bg-mm-elevated/40">
                    <td className="px-4 py-2"><CopyableId value={m.id} maxChars={16} /></td>
                    <td className="px-4 py-2 text-mm-text">
                      {m.user1Name || 'User 1'}{' '}
                      <span className="font-mono text-mm-text-muted">{m.user1MemberId || m.user1Id.slice(0, 8)}</span>
                    </td>
                    <td className="px-4 py-2 text-mm-text">
                      {m.user2Name || 'User 2'}{' '}
                      <span className="font-mono text-mm-text-muted">{m.user2MemberId || m.user2Id.slice(0, 8)}</span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(m.lastMessageTimestamp)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(m.createdAt)}
                    </td>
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
