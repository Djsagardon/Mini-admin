import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchDashboardCounts,
  fetchRecentUserSessions,
  fetchRecentUsersForCharts,
} from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import {
  toMillis,
  type DashboardCounts,
  type NavSection,
  type UserProfile,
  type UserSessionRecord,
} from '../types/models';
import {
  ErrorNotice,
  PageHeader,
  Panel,
  StatTile,
  formatDateTime,
} from '../components/ui/Primitives';

export function OverviewPage({ onNavigate }: { onNavigate: (next: NavSection) => void }) {
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [recentUsers, setRecentUsers] = useState<UserProfile[]>([]);
  const [sessions, setSessions] = useState<UserSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [chartRange, setChartRange] = useState<'14d' | '30d'>('14d');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, u, s] = await Promise.all([
        fetchDashboardCounts(),
        fetchRecentUsersForCharts(300),
        fetchRecentUserSessions(300),
      ]);
      setCounts(c);
      setRecentUsers(u);
      setSessions(s);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load dashboard metrics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const growthSeries = useMemo(() => {
    const days = chartRange === '14d' ? 14 : 30;
    const buckets = new Map<string, { date: string; signups: number; sessions: number }>();
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      buckets.set(key, { date: label, signups: 0, sessions: 0 });
    }
    for (const u of recentUsers) {
      const ms = toMillis(u.createdAt);
      if (!ms) continue;
      const key = new Date(ms).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) b.signups += 1;
    }
    for (const s of sessions) {
      const key = s.dateString && /^\d{4}-\d{2}-\d{2}$/.test(s.dateString)
        ? s.dateString
        : toMillis(s.startedAt)
          ? new Date(toMillis(s.startedAt)!).toISOString().slice(0, 10)
          : '';
      const b = buckets.get(key);
      if (b) b.sessions += 1;
    }
    return Array.from(buckets.values());
  }, [chartRange, recentUsers, sessions]);

  const genderBreakdown = useMemo(() => {
    if (!counts) return [];
    const other = Math.max(0, counts.totalUsers - counts.maleCount - counts.femaleCount);
    return [
      { label: 'Male', count: counts.maleCount },
      { label: 'Female', count: counts.femaleCount },
      { label: 'Unspecified / Other', count: other },
    ];
  }, [counts]);

  return (
    <div>
      <PageHeader
        title="Overview"
        description={
          counts
            ? `Live Firestore aggregates fetched ${formatDateTime(counts.fetchedAt)}. No placeholder or hardcoded statistics.`
            : 'Live platform metrics aggregated directly from Mini Match Firestore collections.'
        }
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-mm-border bg-mm-surface px-3.5 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="mb-6">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Registered users"
          value={counts ? counts.totalUsers : '—'}
          sublabel={counts ? `${counts.activeUsers.toLocaleString()} active · ${counts.completedProfiles.toLocaleString()} completed` : undefined}
        />
        <StatTile
          label="Currently online"
          value={counts ? counts.onlineNow : '—'}
          sublabel="Active within last 2 min"
          tone="ok"
        />
        <StatTile
          label="Matches"
          value={counts ? counts.totalMatches : '—'}
          sublabel={counts ? `${counts.totalMatchRequests.toLocaleString()} total requests · ${counts.pendingMatchRequests.toLocaleString()} pending` : undefined}
        />
        <StatTile
          label="Pending reports"
          value={counts ? counts.pendingReports : '—'}
          sublabel={counts ? `${counts.totalReports.toLocaleString()} total reports` : undefined}
          tone={counts && counts.pendingReports > 0 ? 'warn' : 'default'}
        />
      </div>

      {/* Secondary KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="New today / 7d / 30d"
          value={counts ? `${counts.newToday} / ${counts.newThisWeek} / ${counts.newThisMonth}` : '—'}
          sublabel="Based on users.createdAt"
        />
        <StatTile
          label="Calls (Audio / Video)"
          value={counts ? counts.totalCalls : '—'}
          sublabel={counts ? `${counts.audioCalls} audio · ${counts.videoCalls} video · ${counts.activeCalls} active` : undefined}
        />
        <StatTile
          label="Bcoin in circulation"
          value={counts && counts.sampledBcoinCirculation !== null ? counts.sampledBcoinCirculation : '—'}
          sublabel={
            counts
              ? counts.isPartialSample
                ? `Sum of ${counts.walletsSampled}/${counts.totalWallets} wallets`
                : `Across ${counts.totalWallets.toLocaleString()} wallets`
              : undefined
          }
          tone="brand"
        />
        <StatTile
          label="Messages (aggregate)"
          value={
            counts
              ? counts.totalMessagesEstimate !== null
                ? counts.totalMessagesEstimate
                : 'Restricted'
              : '—'
          }
          sublabel={
            counts && counts.totalMessagesEstimate === null
              ? 'Collection group index required'
              : 'No message text read'
          }
        />
      </div>

      {/* Charts Row */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Panel className="p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-mm-text">
                Registrations &amp; sessions
              </h2>
              <p className="text-xs text-mm-text-muted">
                From the latest {recentUsers.length} user records and {sessions.length} session logs
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-mm-elevated p-1">
              {(['14d', '30d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setChartRange(r)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    chartRange === r ? 'bg-mm-surface text-mm-text shadow-xs' : 'text-mm-text-muted'
                  }`}
                >
                  {r === '14d' ? '14 days' : '30 days'}
                </button>
              ))}
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--mm-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: 'var(--mm-text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--mm-text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--mm-surface)',
                    border: '1px solid var(--mm-border)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--mm-text)',
                  }}
                />
                <Area type="monotone" dataKey="signups" name="Signups" stroke="#d91b5c" fill="rgba(217,27,92,0.14)" strokeWidth={2} />
                <Area type="monotone" dataKey="sessions" name="Sessions" stroke="#832ce5" fill="rgba(131,44,229,0.10)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5 lg:col-span-4">
          <h2 className="font-display text-base font-semibold text-mm-text">Gender distribution</h2>
          <p className="text-xs text-mm-text-muted">Exact counts from users.gender</p>
          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={genderBreakdown} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke="var(--mm-border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--mm-text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="label" width={105} tick={{ fill: 'var(--mm-text-secondary)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--mm-surface)',
                    border: '1px solid var(--mm-border)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--mm-text)',
                  }}
                />
                <Bar dataKey="count" name="Users" fill="#832ce5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {counts && (
            <div className="mt-4 flex items-center justify-between border-t border-mm-border pt-3 text-xs text-mm-text-muted">
              <span>Suspended: <span className="font-mono text-mm-text">{counts.suspendedUsers}</span></span>
              <span>Banned: <span className="font-mono text-mm-text">{counts.bannedUsers}</span></span>
              <span>Blocks: <span className="font-mono text-mm-text">{counts.totalBlocks}</span></span>
            </div>
          )}
        </Panel>
      </div>

      {/* Operational shortcuts */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { id: 'moderation' as NavSection, title: 'Review moderation queue', meta: counts ? `${counts.pendingReports} pending reports` : 'Loading…' },
          { id: 'bcoin' as NavSection, title: 'Manage Bcoin ledger', meta: counts ? `${counts.totalWallets} initialized wallets` : 'Loading…' },
          { id: 'calls' as NavSection, title: 'Inspect call diagnostics', meta: counts ? `${counts.failedCalls} failed · ${counts.missedCalls} missed` : 'Loading…' },
          { id: 'health' as NavSection, title: 'Check system health', meta: 'Run live Spark & rule checks' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className="rounded-xl border border-mm-border bg-mm-surface p-4 text-left transition-colors hover:bg-mm-elevated cursor-pointer"
          >
            <p className="text-sm font-semibold text-mm-text">{item.title}</p>
            <p className="mt-1 text-xs text-mm-text-muted">{item.meta}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
