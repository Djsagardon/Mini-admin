import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { fetchAuditLogs } from '../lib/adminService';
import { downloadCsv } from '../lib/csv';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { toMillis, type AdminAuditLogRecord } from '../types/models';
import {
  CopyableId,
  EmptyState,
  ErrorNotice,
  PageHeader,
  Panel,
  SkeletonRows,
  formatDateTime,
} from '../components/ui/Primitives';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AdminAuditLogRecord[]>([]);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAuditLogs(200);
      setLogs(list);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const actions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))).sort(), [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q) {
        return (
          l.adminEmail.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.targetUserId.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, actionFilter, search]);

  const handleExport = () => {
    downloadCsv(
      `minimatch-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Log ID', 'Timestamp', 'Admin Email', 'Admin UID', 'Action', 'Target ID', 'Details'],
      filtered.map((l) => [
        l.logId,
        toMillis(l.createdAt) ? new Date(toMillis(l.createdAt)!).toISOString() : '',
        l.adminEmail,
        l.adminUid,
        l.action,
        l.targetUserId,
        l.details,
      ])
    );
  };

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        description="Immutable append-only trail from /admin_audit_logs. firestore.rules permanently disallow edits and deletions from clients."
        actions={
          <>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-mm-border bg-mm-surface px-3.5 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-mm-border bg-mm-surface px-3.5 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      <Panel>
        <div className="flex flex-col gap-3 border-b border-mm-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search admin email, action, target ID, or details..."
            className="w-full max-w-md rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text focus:border-mm-brand focus:outline-none"
          />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text focus:border-mm-brand focus:outline-none"
          >
            <option value="all">All actions ({logs.length})</option>
            {actions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <SkeletonRows rows={6} cols={5} />
        ) : filtered.length === 0 ? (
          <EmptyState title="No audit logs found" description="Administrative actions performed in this panel or the Android app appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {filtered.map((l) => (
                  <tr key={l.logId} className="align-top hover:bg-mm-elevated/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-mm-text-secondary">
                      {l.adminEmail || <CopyableId value={l.adminUid} maxChars={12} />}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-mm-text">
                      {l.action}
                    </td>
                    <td className="px-4 py-3"><CopyableId value={l.targetUserId} maxChars={14} /></td>
                    <td className="max-w-md px-4 py-3 text-mm-text-secondary">{l.details}</td>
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
