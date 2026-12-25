import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchAuditLogs, runLiveHealthChecks } from '../lib/adminService';
import {
  ANDROID_CURRENT_VERSION,
  ANDROID_CURRENT_VERSION_CODE,
  ANDROID_PACKAGE_NAME,
} from '../lib/firebaseConfig';
import type { AdminAuditLogRecord, AdminIdentity, HealthCheckResult } from '../types/models';
import {
  PageHeader,
  Panel,
  StatusLabel,
  formatDateTime,
} from '../components/ui/Primitives';

export function HealthPage({ admin }: { admin: AdminIdentity }) {
  const [checks, setChecks] = useState<HealthCheckResult[]>([]);
  const [recentEvents, setRecentEvents] = useState<AdminAuditLogRecord[]>([]);
  const [running, setRunning] = useState(true);

  const run = useCallback(async () => {
    setRunning(true);
    try {
      const [c, logs] = await Promise.all([
        runLiveHealthChecks(admin),
        fetchAuditLogs(12).catch(() => []),
      ]);
      setChecks(c);
      setRecentEvents(logs);
    } finally {
      setRunning(false);
    }
  }, [admin]);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <div>
      <PageHeader
        title="System Health"
        description="Real-time probe results executed directly from your signed-in session. No service is marked healthy without a successful live check."
        actions={
          <button
            type="button"
            disabled={running}
            onClick={() => void run()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-mm-brand px-4 py-2 text-xs font-semibold text-white hover:bg-mm-brand-hover disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
            Run live checks
          </button>
        }
      />

      <Panel>
        <div className="divide-y divide-mm-border">
          {running && checks.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-mm-text-muted">
              Executing live Firebase checks…
            </div>
          ) : (
            checks.map((c) => (
              <div key={c.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-mm-text">{c.service}</p>
                    <span className="text-mm-text-muted">·</span>
                    <StatusLabel status={c.status} customLabel={c.summary} />
                  </div>
                  <p className="mt-1 max-w-3xl text-xs leading-relaxed text-mm-text-secondary">
                    {c.detail}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-mm-text-muted">
                  {formatDateTime(c.checkedAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Panel className="p-5 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-mm-text">Android release baseline</h2>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-mm-text-muted">Package name</dt>
              <dd className="font-mono text-mm-text">{ANDROID_PACKAGE_NAME}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mm-text-muted">Repo versionName</dt>
              <dd className="font-mono text-mm-text">{ANDROID_CURRENT_VERSION}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mm-text-muted">Repo versionCode</dt>
              <dd className="font-mono tabular-nums text-mm-text">{ANDROID_CURRENT_VERSION_CODE}</dd>
            </div>
            <div className="flex justify-between border-t border-mm-border pt-2">
              <dt className="text-mm-text-muted">Per-user appVersion distribution</dt>
              <dd className="text-mm-text-secondary">Not yet tracked by APK</dd>
            </div>
          </dl>
        </Panel>

        <Panel className="lg:col-span-7">
          <div className="border-b border-mm-border px-5 py-3">
            <h2 className="font-display text-base font-semibold text-mm-text">Recent admin events</h2>
          </div>
          {recentEvents.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-mm-text-muted">No recent audit records loaded.</p>
          ) : (
            <div className="divide-y divide-mm-border">
              {recentEvents.map((ev) => (
                <div key={ev.logId} className="flex items-start justify-between gap-4 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-mm-text">{ev.action}</p>
                    <p className="truncate text-mm-text-muted">{ev.details}</p>
                  </div>
                  <span className="shrink-0 font-mono text-mm-text-muted">
                    {formatDateTime(ev.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
