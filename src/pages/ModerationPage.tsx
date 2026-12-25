import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  fetchFaceVerificationQueue,
  fetchReports,
  updateReportDecision,
  updateUserAccountStatus,
  updateUserVerificationStatus,
} from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import type { AdminIdentity, ReportRecord, UserProfile } from '../types/models';
import {
  ConfirmDialog,
  CopyableId,
  EmptyState,
  ErrorNotice,
  FilterTabs,
  PageHeader,
  Panel,
  SafeAvatar,
  SkeletonRows,
  StatusLabel,
  formatDateTime,
} from '../components/ui/Primitives';

export function ModerationPage({ admin }: { admin: AdminIdentity }) {
  const [tab, setTab] = useState<'reports' | 'verification'>('reports');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'under_review' | 'resolved' | 'dismissed'>('all');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [verQueue, setVerQueue] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [pendingReportAction, setPendingReportAction] = useState<{
    report: ReportRecord;
    action: 'under_review' | 'resolved' | 'dismissed' | 'ban';
  } | null>(null);
  const [pendingVerAction, setPendingVerAction] = useState<{
    user: UserProfile;
    approve: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const canDecide = hasPermission(admin.role, 'decide_moderation');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rList, vList] = await Promise.all([
        fetchReports(100),
        fetchFaceVerificationQueue(50),
      ]);
      setReports(rList);
      setVerQueue(vList);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load moderation queue'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleReports = reports.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  const handleReportDecision = async (notes: string) => {
    if (!pendingReportAction) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { report, action } = pendingReportAction;
      if (action === 'ban') {
        await updateUserAccountStatus(
          admin,
          { userId: report.reportedUid, memberId: report.reportedPublicId, accountStatus: 'active' } as UserProfile,
          'banned',
          `Via report ${report.id}: ${notes}`
        );
        await updateReportDecision(admin, report, 'resolved', `User banned. ${notes}`);
        setReports((prev) =>
          prev.map((r) => (r.id === report.id ? { ...r, status: 'resolved', adminNotes: `User banned. ${notes}` } : r))
        );
        setFeedback('Account banned across /users & /public_profiles, report resolved, and audit trail recorded.');
      } else {
        await updateReportDecision(admin, report, action, notes);
        setReports((prev) =>
          prev.map((r) => (r.id === report.id ? { ...r, status: action, adminNotes: notes } : r))
        );
        setFeedback(`Report marked "${action.replace('_', ' ')}" with moderation notes.`);
      }
      setPendingReportAction(null);
    } catch (err) {
      setError(parseFirestoreError(err, 'Moderation update failed'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerificationDecision = async (reason: string) => {
    if (!pendingVerAction) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { user, approve } = pendingVerAction;
      await updateUserVerificationStatus(
        admin,
        user,
        approve ? 'verified' : 'unverified',
        approve ? 'verified' : 'failed_retryable',
        reason
      );
      setVerQueue((prev) => prev.filter((u) => u.userId !== user.userId));
      setFeedback(
        approve
          ? `Approved verification for ${user.displayName || user.userId}.`
          : `Rejected verification for ${user.displayName || user.userId}; user can retry.`
      );
      setPendingVerAction(null);
    } catch (err) {
      setError(parseFirestoreError(err, 'Verification update failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Moderation"
        description="Review user-submitted reports and manual selfie verification requests. Note: the Android app does not yet store per-photo approval flags (photos upload to ImgBB); account restriction and verification decisions are recorded with audit logs."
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

      {feedback && (
        <div className="mb-4 rounded-lg border border-mm-ok/30 bg-mm-surface px-4 py-2.5 text-xs font-medium text-mm-ok">
          {feedback}
        </div>
      )}

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void load()} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'reports', label: 'Reported profiles', count: reports.length },
            { value: 'verification', label: 'Face verification queue', count: verQueue.length },
          ]}
        />
        {tab === 'reports' && (
          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'under_review', label: 'Under review' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'dismissed', label: 'Dismissed' },
            ]}
          />
        )}
      </div>

      {tab === 'reports' ? (
        <Panel>
          {loading ? (
            <SkeletonRows rows={6} cols={5} />
          ) : visibleReports.length === 0 ? (
            <EmptyState
              title="No reports in this view"
              description="Reported profiles from ReportUserScreen in the Android app appear here in real time."
            />
          ) : (
            <div className="divide-y divide-mm-border">
              {visibleReports.map((r) => (
                <div key={r.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <SafeAvatar src={r.reportedPhotoUrl} name={r.reportedName} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-base font-semibold text-mm-text">
                          {r.reportedName}
                        </p>
                        <span className="text-mm-text-muted">·</span>
                        <StatusLabel status={r.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-mm-text-muted">
                        Reported ID: <CopyableId value={r.reportedPublicId || r.reportedUid} maxChars={16} />
                        {' · '}Reporter: <CopyableId value={r.reporterUid} maxChars={12} />
                        {' · '}Submitted {formatDateTime(r.createdAt)}
                      </p>
                      <p className="mt-2 text-sm font-medium text-mm-text">
                        {r.reasons.length > 0 ? r.reasons.join(', ') : r.reason || 'Unspecified reason'}
                      </p>
                      {r.details && (
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-mm-text-secondary">
                          {r.details}
                        </p>
                      )}
                      {r.adminNotes && (
                        <p className="mt-2 text-xs text-mm-text-muted">
                          Moderation notes: <span className="text-mm-text-secondary">{r.adminNotes}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {canDecide && r.status !== 'resolved' && r.status !== 'dismissed' && (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {r.status !== 'under_review' && (
                        <button
                          type="button"
                          onClick={() => setPendingReportAction({ report: r, action: 'under_review' })}
                          className="rounded-lg border border-mm-border px-3 py-1.5 text-xs font-medium text-mm-text-secondary hover:bg-mm-elevated cursor-pointer"
                        >
                          Mark reviewing
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingReportAction({ report: r, action: 'dismissed' })}
                        className="rounded-lg border border-mm-border px-3 py-1.5 text-xs font-medium text-mm-text-secondary hover:bg-mm-elevated cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingReportAction({ report: r, action: 'resolved' })}
                        className="rounded-lg border border-mm-ok/40 px-3 py-1.5 text-xs font-medium text-mm-ok hover:bg-mm-elevated cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingReportAction({ report: r, action: 'ban' })}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
                      >
                        Ban user
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : (
        <Panel>
          {loading ? (
            <SkeletonRows rows={4} cols={4} />
          ) : verQueue.length === 0 ? (
            <EmptyState
              title="No pending verification reviews"
              description="Users whose faceVerificationStatus is 'manual_review_requested' appear here for administrator review."
            />
          ) : (
            <div className="divide-y divide-mm-border">
              {verQueue.map((u) => (
                <div key={u.userId} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <SafeAvatar src={u.primaryPhotoUrl} name={u.displayName} size="lg" />
                    <div>
                      <p className="font-display text-base font-semibold text-mm-text">
                        {u.displayName || 'Unnamed user'}
                      </p>
                      <p className="text-xs text-mm-text-muted">
                        {u.memberId || u.userId} · Attempts: {u.faceVerificationAttempts} · Method: {u.faceVerificationMethod || 'in-app'}
                      </p>
                      {u.faceVerificationReason && (
                        <p className="mt-1 text-xs text-mm-text-secondary">{u.faceVerificationReason}</p>
                      )}
                      {u.profilePhotoUrls.length > 0 && (
                        <div className="mt-2 flex gap-1.5">
                          {u.profilePhotoUrls.slice(0, 4).map((url, idx) => (
                            <a
                              key={url + idx}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-12 w-12 overflow-hidden rounded border border-mm-border"
                            >
                              <img src={url} alt={`Profile ${idx + 1}`} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {canDecide && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingVerAction({ user: u, approve: false })}
                        className="rounded-lg border border-mm-border px-3 py-1.5 text-xs font-medium text-mm-err hover:bg-mm-elevated cursor-pointer"
                      >
                        Reject (retryable)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingVerAction({ user: u, approve: true })}
                        className="rounded-lg bg-mm-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-mm-brand-hover cursor-pointer"
                      >
                        Approve verified
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <ConfirmDialog
        open={Boolean(pendingReportAction)}
        title={
          pendingReportAction?.action === 'ban'
            ? 'Ban reported user and resolve report?'
            : `Mark report ${pendingReportAction?.action?.replace('_', ' ')}?`
        }
        description="Moderation decisions and notes are preserved permanently in /reports and /admin_audit_logs (reports are never silently deleted)."
        confirmLabel={pendingReportAction?.action === 'ban' ? 'Ban & resolve' : 'Save decision'}
        destructive={pendingReportAction?.action === 'ban'}
        requireReason
        reasonLabel="Moderation notes"
        busy={busy}
        onCancel={() => setPendingReportAction(null)}
        onConfirm={(notes) => void handleReportDecision(notes)}
      />

      <ConfirmDialog
        open={Boolean(pendingVerAction)}
        title={pendingVerAction?.approve ? 'Approve face verification?' : 'Reject face verification?'}
        description={
          pendingVerAction?.approve
            ? 'Sets verificationStatus="verified" in both /users and /public_profiles.'
            : 'Sets faceVerificationStatus="failed_retryable" so the member can submit a fresh selfie.'
        }
        confirmLabel={pendingVerAction?.approve ? 'Approve' : 'Reject'}
        destructive={!pendingVerAction?.approve}
        requireReason
        busy={busy}
        onCancel={() => setPendingVerAction(null)}
        onConfirm={(reason) => void handleVerificationDecision(reason)}
      />
    </div>
  );
}
