import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchCallIceCounts, fetchCalls } from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import type { CallSessionRecord } from '../types/models';
import {
  CopyableId,
  Drawer,
  EmptyState,
  ErrorNotice,
  FilterTabs,
  PageHeader,
  Panel,
  SkeletonRows,
  StatTile,
  StatusLabel,
  formatDateTime,
  formatDuration,
} from '../components/ui/Primitives';

export function CallsPage() {
  const [calls, setCalls] = useState<CallSessionRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'voice' | 'video'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const [selected, setSelected] = useState<CallSessionRecord | null>(null);
  const [iceCounts, setIceCounts] = useState<{ caller: number; receiver: number } | null>(null);
  const [iceLoading, setIceLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCalls(150, 'all');
      setCalls(list);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load calls'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    let audio = 0;
    let video = 0;
    let active = 0;
    let completed = 0;
    let failed = 0;
    let missed = 0;
    let totalDuration = 0;
    let durationCount = 0;

    for (const c of calls) {
      if (c.callType === 'video') video += 1;
      else audio += 1;
      if (['ringing', 'active', 'accepted'].includes(c.status)) active += 1;
      if (c.status === 'ended') completed += 1;
      if (['failed', 'timeout'].includes(c.status)) failed += 1;
      if (['missed', 'rejected', 'busy'].includes(c.status)) missed += 1;
      if (c.durationSeconds > 0) {
        totalDuration += c.durationSeconds;
        durationCount += 1;
      }
    }
    return {
      audio,
      video,
      active,
      completed,
      failed,
      missed,
      avgDuration: durationCount > 0 ? Math.round(totalDuration / durationCount) : 0,
    };
  }, [calls]);

  const filtered = useMemo(() => {
    return calls.filter((c) => {
      if (typeFilter !== 'all' && c.callType !== typeFilter) return false;
      if (statusFilter === 'failed') return ['failed', 'timeout'].includes(c.status);
      if (statusFilter === 'missed') return ['missed', 'rejected', 'busy'].includes(c.status);
      if (statusFilter === 'active') return ['ringing', 'active', 'accepted'].includes(c.status);
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });
  }, [calls, statusFilter, typeFilter]);

  const openCallDetails = async (call: CallSessionRecord) => {
    setSelected(call);
    setIceCounts(null);
    setIceLoading(true);
    try {
      const counts = await fetchCallIceCounts(call.callId);
      setIceCounts(counts);
    } catch {
      setIceCounts(null);
    } finally {
      setIceLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Calls & WebRTC"
        description="Inspect audio and video call outcomes, duration statistics, and safe SDP/ICE signaling metadata without exposing call media streams."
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
        <StatTile label="Audio / Video calls" value={`${stats.audio} / ${stats.video}`} sublabel={`Active now: ${stats.active}`} />
        <StatTile label="Completed" value={stats.completed} sublabel={`Avg duration: ${formatDuration(stats.avgDuration)}`} tone="ok" />
        <StatTile label="Missed / Rejected / Busy" value={stats.missed} tone="warn" />
        <StatTile label="Failed / Timeout" value={stats.failed} tone={stats.failed > 0 ? 'err' : 'default'} />
      </div>

      <Panel className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mm-border p-4">
          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'ended', label: 'Completed' },
              { value: 'missed', label: 'Missed' },
              { value: 'failed', label: 'Failed' },
            ]}
          />
          <FilterTabs
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'voice', label: 'Audio' },
              { value: 'video', label: 'Video' },
            ]}
          />
        </div>

        {loading ? (
          <SkeletonRows rows={6} cols={6} />
        ) : filtered.length === 0 ? (
          <EmptyState title="No call sessions" description="No documents in /calls match this filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Call ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Participants</th>
                  <th className="px-4 py-3">SDP Signaling</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {filtered.map((c) => (
                  <tr
                    key={c.callId}
                    onClick={() => void openCallDetails(c)}
                    className="h-11 hover:bg-mm-elevated/40 cursor-pointer"
                  >
                    <td className="px-4 py-2"><CopyableId value={c.callId} maxChars={14} /></td>
                    <td className="px-4 py-2 capitalize text-mm-text-secondary">{c.callType === 'video' ? 'Video' : 'Audio'}</td>
                    <td className="px-4 py-2 text-mm-text">
                      {c.callerName || c.callerUid.slice(0, 8)} &rarr; {c.receiverName || c.receiverUid.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2 font-mono text-mm-text-muted">
                      {c.hasOffer ? 'Offer' : 'No offer'} / {c.hasAnswer ? 'Answer' : 'No answer'}
                    </td>
                    <td className="px-4 py-2"><StatusLabel status={c.status} /></td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text">
                      {formatDuration(c.durationSeconds)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Drawer
        open={Boolean(selected)}
        title="Call signaling diagnostics"
        subtitle={selected?.callId}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-mm-text-muted">Call type</dt>
                <dd className="mt-0.5 capitalize text-mm-text">{selected.callType}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Status</dt>
                <dd className="mt-0.5"><StatusLabel status={selected.status} /></dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Caller</dt>
                <dd className="mt-0.5 text-mm-text">{selected.callerName || '—'} · <CopyableId value={selected.callerUid} maxChars={14} /></dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Receiver</dt>
                <dd className="mt-0.5 text-mm-text">{selected.receiverName || '—'} · <CopyableId value={selected.receiverUid} maxChars={14} /></dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Connected flag</dt>
                <dd className="mt-0.5 text-mm-text">{selected.callConnected ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Duration</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-mm-text">{formatDuration(selected.durationSeconds)}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Quota consumed</dt>
                <dd className="mt-0.5 text-mm-text">{selected.quotaConsumed ? `Yes (${selected.quotaConsumedDateKey || 'logged'})` : 'No'}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Created</dt>
                <dd className="mt-0.5 font-mono text-mm-text-secondary">{formatDateTime(selected.createdAt)}</dd>
              </div>
            </dl>

            <div className="border-t border-mm-border pt-4">
              <h3 className="font-semibold text-mm-text">WebRTC signaling health</h3>
              <p className="mt-1 text-mm-text-muted">
                Raw SDP payloads and media streams are intentionally redacted; only presence and ICE candidate counts are surfaced.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">SDP Offer</p>
                  <p className={`mt-1 font-semibold ${selected.hasOffer ? 'text-mm-ok' : 'text-mm-err'}`}>
                    {selected.hasOffer ? 'Present' : 'Missing'}
                  </p>
                </div>
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">SDP Answer</p>
                  <p className={`mt-1 font-semibold ${selected.hasAnswer ? 'text-mm-ok' : 'text-mm-warn'}`}>
                    {selected.hasAnswer ? 'Present' : 'Missing'}
                  </p>
                </div>
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">Caller ICE</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-mm-text">
                    {iceLoading ? '…' : iceCounts ? iceCounts.caller : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">Receiver ICE</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-mm-text">
                    {iceLoading ? '…' : iceCounts ? iceCounts.receiver : '—'}
                  </p>
                </div>
              </div>
              {selected.hasOffer && !selected.hasAnswer && ['failed', 'timeout', 'missed'].includes(selected.status) && (
                <p className="mt-3 text-mm-warn">
                  Diagnosis: Offer reached Firestore without an SDP answer—typically receiver offline, notification delay, or rejected/missed ring.
                </p>
              )}
              {selected.hasOffer && selected.hasAnswer && iceCounts && (iceCounts.caller === 0 || iceCounts.receiver === 0) && (
                <p className="mt-3 text-mm-warn">
                  Diagnosis: SDP exchanged but one side posted 0 ICE candidates—check STUN/TURN connectivity or restrictive NAT/firewall.
                </p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
