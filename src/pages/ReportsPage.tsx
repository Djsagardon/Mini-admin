import { useState } from 'react';
import { Download, Loader2, Printer } from 'lucide-react';
import {
  fetchDashboardCounts,
  fetchRecentBcoinTransactions,
  fetchRecentUsersForCharts,
  fetchReports,
} from '../lib/adminService';
import { downloadCsv } from '../lib/csv';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import { toMillis, type AdminIdentity } from '../types/models';
import { ErrorNotice, PageHeader, Panel } from '../components/ui/Primitives';

export function ReportsPage({ admin }: { admin: AdminIdentity }) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);

  const canPii = hasPermission(admin.role, 'export_pii');

  const inDateRange = (ts: unknown) => {
    const ms = toMillis(ts as Parameters<typeof toMillis>[0]);
    if (!ms) return !fromDate && !toDate;
    if (fromDate && ms < new Date(`${fromDate}T00:00:00`).getTime()) return false;
    if (toDate && ms > new Date(`${toDate}T23:59:59`).getTime()) return false;
    return true;
  };

  const runExport = async (key: 'stats' | 'users' | 'bcoin' | 'moderation') => {
    setBusyKey(key);
    setError(null);
    setFeedback(null);
    const stamp = new Date().toISOString().slice(0, 10);

    try {
      if (key === 'stats') {
        const c = await fetchDashboardCounts();
        downloadCsv(
          `minimatch-stats-${stamp}.csv`,
          ['Metric', 'Value'],
          [
            ['Total Users', c.totalUsers],
            ['Active Users', c.activeUsers],
            ['Suspended Users', c.suspendedUsers],
            ['Banned Users', c.bannedUsers],
            ['Completed Profiles', c.completedProfiles],
            ['Male Users', c.maleCount],
            ['Female Users', c.femaleCount],
            ['New Today', c.newToday],
            ['New This Week', c.newThisWeek],
            ['New This Month', c.newThisMonth],
            ['Online Now', c.onlineNow],
            ['Total Matches', c.totalMatches],
            ['Total Match Requests', c.totalMatchRequests],
            ['Total Calls', c.totalCalls],
            ['Audio Calls', c.audioCalls],
            ['Video Calls', c.videoCalls],
            ['Failed Calls', c.failedCalls],
            ['Pending Reports', c.pendingReports],
            ['Total Wallets', c.totalWallets],
            ['Sampled Bcoin Circulation', c.sampledBcoinCirculation ?? 'N/A'],
          ]
        );
        setFeedback('Downloaded platform summary CSV.');
      } else if (key === 'users') {
        const users = (await fetchRecentUsersForCharts(500)).filter((u) => inDateRange(u.createdAt));
        downloadCsv(
          `minimatch-users-${stamp}.csv`,
          canPii
            ? ['UID', 'Member ID', 'Display Name', 'Gender', 'Age', 'City', 'State', 'Masked Mobile', 'Status', 'Verification', 'Profile Completed', 'Created At']
            : ['Member ID', 'Gender', 'Age', 'City', 'Status', 'Verification', 'Profile Completed', 'Created At'],
          users.map((u) => {
            const created = toMillis(u.createdAt) ? new Date(toMillis(u.createdAt)!).toISOString() : '';
            return canPii
              ? [u.userId, u.memberId, u.displayName, u.gender, u.age, u.city, u.state, u.maskedMobileNumber, u.accountStatus, u.verificationStatus, u.profileCompleted, created]
              : [u.memberId, u.gender, u.age, u.city, u.accountStatus, u.verificationStatus, u.profileCompleted, created];
          })
        );
        setFeedback(`Downloaded ${users.length} user records${canPii ? '' : ' (PII redacted for Analyst role)'}.`);
      } else if (key === 'bcoin') {
        const txs = (await fetchRecentBcoinTransactions(300)).filter((t) => inDateRange(t.createdAt));
        downloadCsv(
          `minimatch-bcoin-transactions-${stamp}.csv`,
          ['Tx ID', 'User UID', 'Type', 'Direction', 'Amount', 'Balance After', 'Reference ID', 'Reason', 'Created At'],
          txs.map((t) => [
            t.id,
            canPii ? t.userId : '[redacted]',
            t.type,
            t.direction,
            t.amount,
            t.balanceAfter,
            t.referenceId,
            t.reason,
            toMillis(t.createdAt) ? new Date(toMillis(t.createdAt)!).toISOString() : '',
          ])
        );
        setFeedback(`Downloaded ${txs.length} Bcoin transactions.`);
      } else if (key === 'moderation') {
        const reps = (await fetchReports(200)).filter((r) => inDateRange(r.createdAt));
        downloadCsv(
          `minimatch-moderation-reports-${stamp}.csv`,
          ['Report ID', 'Status', 'Reported ID', 'Reasons', 'Details', 'Admin Notes', 'Created At'],
          reps.map((r) => [
            r.id,
            r.status,
            r.reportedPublicId || (canPii ? r.reportedUid : '[redacted]'),
            r.reasons.join('; ') || r.reason,
            r.details,
            r.adminNotes,
            toMillis(r.createdAt) ? new Date(toMillis(r.createdAt)!).toISOString() : '',
          ])
        );
        setFeedback(`Downloaded ${reps.length} moderation reports.`);
      }
    } catch (err) {
      setError(parseFirestoreError(err, 'Export failed'));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Exports"
        description="Generate formula-safe CSV exports and printable reports filtered by date range and scoped by your admin role."
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-mm-border bg-mm-surface px-3.5 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print report
          </button>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} />
        </div>
      )}

      {feedback && (
        <div className="mb-4 rounded-lg border border-mm-ok/30 bg-mm-surface px-4 py-2.5 text-xs font-medium text-mm-ok">
          {feedback}
        </div>
      )}

      <Panel className="mb-6 p-5">
        <h2 className="font-display text-sm font-semibold text-mm-text">Date range filter (optional)</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-mm-text-muted">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-mm-text"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-mm-text-muted">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-mm-text"
            />
          </label>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-mm-brand hover:underline cursor-pointer"
            >
              Clear dates
            </button>
          )}
        </div>
        {!canPii && (
          <p className="mt-3 text-xs text-mm-warn">
            Your Read-only Analyst role automatically redacts personal identifiers (UIDs, display names, mobile numbers) in exports.
          </p>
        )}
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { key: 'stats' as const, title: 'Platform statistics summary', desc: 'Aggregate counts across users, matches, calls, reports, and wallets.' },
          { key: 'users' as const, title: 'Registered user records', desc: 'Up to 500 most recent registrations with status and verification flags.' },
          { key: 'bcoin' as const, title: 'Bcoin ledger transactions', desc: 'Up to 300 recent credit/debit ledger entries (requires collection-group index).' },
          { key: 'moderation' as const, title: 'Moderation reports', desc: 'Up to 200 reports with status, reasons, and admin resolution notes.', restricted: !canPii },
        ].map((card) => (
          <Panel key={card.key} className="flex flex-col justify-between p-5">
            <div>
              <h3 className="font-display text-base font-semibold text-mm-text">{card.title}</h3>
              <p className="mt-1 text-xs text-mm-text-muted">{card.desc}</p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                disabled={busyKey !== null || card.restricted}
                onClick={() => void runExport(card.key)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-mm-border bg-mm-elevated px-4 py-2 text-xs font-medium text-mm-text hover:bg-mm-border/60 disabled:opacity-40 cursor-pointer"
              >
                {busyKey === card.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {card.restricted ? 'Restricted for Analyst' : 'Download CSV'}
              </button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
