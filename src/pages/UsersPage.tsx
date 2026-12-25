import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Trash2, UserCheck, UserX, Ban } from 'lucide-react';
import {
  deleteUserProfileDocuments,
  fetchUserWalletAndTransactions,
  fetchUsersPage,
  searchUsers,
  updateUserAccountStatus,
} from '../lib/adminService';
import { parseFirestoreError } from '../lib/firestoreErrors';
import { hasPermission } from '../lib/rbac';
import type {
  AdminIdentity,
  BcoinTransaction,
  BcoinWallet,
  UserProfile,
} from '../types/models';
import {
  ConfirmDialog,
  CopyableId,
  Drawer,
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

export function UsersPage({ admin }: { admin: AdminIdentity }) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'banned'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [lastDocId, setLastDocId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<BcoinWallet | null>(null);
  const [txs, setTxs] = useState<BcoinTransaction[]>([]);
  const [walletLoading, setWalletLoading] = useState(false);

  const [pendingAction, setPendingAction] = useState<
    | { type: 'status'; status: 'active' | 'suspended' | 'banned'; user: UserProfile }
    | { type: 'delete'; user: UserProfile }
    | null
  >(null);
  const [actionBusy, setActionBusy] = useState(false);

  const canManage = hasPermission(admin.role, 'manage_users');
  const canDelete = hasPermission(admin.role, 'delete_users');

  const loadFirstPage = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsSearchMode(false);
    try {
      const page = await fetchUsersPage({ pageSize: 25, statusFilter });
      setUsers(page.users);
      setLastDocId(page.lastDocId);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load users'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  const handleLoadMore = async () => {
    if (!lastDocId || !hasMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchUsersPage({ pageSize: 25, lastDocId, statusFilter });
      setUsers((prev) => [...prev, ...page.users]);
      setLastDocId(page.lastDocId);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load next page'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      void loadFirstPage();
      return;
    }
    setLoading(true);
    setError(null);
    setIsSearchMode(true);
    try {
      const res = await searchUsers(q);
      setUsers(res);
      setHasMore(false);
      setLastDocId(null);
    } catch (err) {
      setError(parseFirestoreError(err, 'Search failed'));
    } finally {
      setLoading(false);
    }
  };

  const openProfile = async (user: UserProfile) => {
    setSelected(user);
    setWallet(null);
    setTxs([]);
    setWalletLoading(true);
    try {
      const data = await fetchUserWalletAndTransactions(user.userId, 50);
      setWallet(data.wallet);
      setTxs(data.transactions);
    } catch {
      // Wallet may not exist yet or rule restricted
    } finally {
      setWalletLoading(false);
    }
  };

  const executePendingAction = async (reason: string) => {
    if (!pendingAction) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      if (pendingAction.type === 'status') {
        await updateUserAccountStatus(admin, pendingAction.user, pendingAction.status, reason);
        setUsers((prev) =>
          prev.map((u) =>
            u.userId === pendingAction.user.userId ? { ...u, accountStatus: pendingAction.status } : u
          )
        );
        if (selected?.userId === pendingAction.user.userId) {
          setSelected({ ...selected, accountStatus: pendingAction.status });
        }
        setFeedback(`Updated account status to "${pendingAction.status}" and recorded audit entry.`);
      } else {
        await deleteUserProfileDocuments(admin, pendingAction.user, reason);
        setUsers((prev) => prev.filter((u) => u.userId !== pendingAction.user.userId));
        if (selected?.userId === pendingAction.user.userId) setSelected(null);
        setFeedback('Firestore profile and public projections deleted. Remove the Firebase Auth account via Console/Admin SDK to complete deletion.');
      }
      setPendingAction(null);
    } catch (err) {
      setError(parseFirestoreError(err, 'Action failed'));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Users"
        description="Search registered Mini Match accounts by Member ID (BD format), UID, name, email, or masked mobile number."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadFirstPage()}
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
          <ErrorNotice message={error.message} hint={error.hint} onRetry={() => void loadFirstPage()} />
        </div>
      )}

      <Panel>
        <div className="flex flex-col gap-3 border-b border-mm-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearch} className="flex w-full max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Member ID, UID, name, email, or mobile..."
                className="w-full rounded-lg border border-mm-border bg-mm-bg py-2 pl-9 pr-3 text-xs text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg bg-mm-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-mm-brand-hover cursor-pointer"
            >
              Search
            </button>
            {isSearchMode && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  void loadFirstPage();
                }}
                className="whitespace-nowrap rounded-lg border border-mm-border px-3 py-2 text-xs text-mm-text-secondary hover:text-mm-text cursor-pointer"
              >
                Clear
              </button>
            )}
          </form>

          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'banned', label: 'Banned' },
            ]}
          />
        </div>

        {loading ? (
          <SkeletonRows rows={8} cols={6} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            description={
              isSearchMode
                ? 'No matching account found in Firestore. Partial name/mobile search scans the 150 most recent registrations to protect Spark read quota.'
                : 'No users exist in /users matching this filter yet.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-xs font-medium text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Member ID</th>
                  <th className="px-4 py-3">Demographics</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {users.map((u) => (
                  <tr
                    key={u.userId}
                    onClick={() => void openProfile(u)}
                    className="h-12 transition-colors hover:bg-mm-elevated/40 cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <SafeAvatar src={u.primaryPhotoUrl} name={u.displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-mm-text">
                            {u.displayName || 'Unnamed user'}
                          </p>
                          <p className="truncate text-xs text-mm-text-muted">
                            {u.maskedMobileNumber || u.email || u.userId.slice(0, 12)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <CopyableId value={u.memberId || u.userId} maxChars={14} />
                    </td>
                    <td className="px-4 py-2.5 text-xs text-mm-text-secondary">
                      {[u.gender || '—', u.age > 0 ? `${u.age}y` : null, u.city || null]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusLabel status={u.accountStatus} />
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusLabel
                        status={u.verificationStatus === 'verified' ? 'verified' : u.faceVerificationStatus}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-mm-text-muted">
                      {formatDateTime(u.lastActiveAt || u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && !loading && (
          <div className="border-t border-mm-border p-4 text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
              className="rounded-lg border border-mm-border bg-mm-elevated px-4 py-2 text-xs font-medium text-mm-text hover:bg-mm-border/60 disabled:opacity-50 cursor-pointer"
            >
              {loadingMore ? 'Loading more…' : 'Load next 25 users'}
            </button>
          </div>
        )}
      </Panel>

      {/* Complete Profile Drawer */}
      <Drawer
        open={Boolean(selected)}
        title={selected?.displayName || 'User profile'}
        subtitle={selected ? `${selected.memberId || 'No Member ID'} · ${selected.userId}` : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <SafeAvatar src={selected.primaryPhotoUrl} name={selected.displayName} size="xl" />
                <div>
                  <p className="font-display text-lg font-semibold text-mm-text">
                    {selected.displayName || 'Unnamed user'}
                  </p>
                  <p className="text-xs text-mm-text-muted">
                    {[selected.gender, selected.age > 0 ? `${selected.age}` : null, selected.city, selected.state]
                      .filter(Boolean)
                      .join(' · ') || 'No demographic details'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <StatusLabel status={selected.accountStatus} />
                    <span className="text-mm-text-muted">·</span>
                    <StatusLabel status={selected.verificationStatus} customLabel={`ID: ${selected.verificationStatus}`} />
                    <span className="text-mm-text-muted">·</span>
                    <span className="text-mm-text-muted">
                      Profile {selected.profileCompleted ? 'completed' : 'incomplete'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Photos */}
            <div>
              <h3 className="mb-2 text-xs font-semibold text-mm-text-muted">
                Profile photos ({selected.profilePhotoUrls.length})
              </h3>
              {selected.profilePhotoUrls.length === 0 ? (
                <p className="text-xs text-mm-text-muted">No photographs uploaded.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {selected.profilePhotoUrls.map((url, idx) => (
                    <a
                      key={url + idx}
                      href={url.startsWith('https://') || url.startsWith('http://') ? url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block aspect-square overflow-hidden rounded-lg border border-mm-border bg-mm-elevated"
                    >
                      <img
                        src={url}
                        alt={`Photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Key Attributes */}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-mm-border pt-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-mm-text-muted">Member ID</dt>
                <dd className="mt-0.5"><CopyableId value={selected.memberId} maxChars={20} /></dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Masked mobile</dt>
                <dd className="mt-0.5 font-mono text-mm-text">{selected.maskedMobileNumber || '—'}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Preference</dt>
                <dd className="mt-0.5 text-mm-text">{selected.datingPreference}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Allow calls from</dt>
                <dd className="mt-0.5 text-mm-text">{selected.allowCallsFrom}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Face verification</dt>
                <dd className="mt-0.5"><StatusLabel status={selected.faceVerificationStatus} /></dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">FCM tokens</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-mm-text">{selected.fcmTokens.length}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Registered</dt>
                <dd className="mt-0.5 font-mono text-mm-text-secondary">{formatDateTime(selected.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Last active</dt>
                <dd className="mt-0.5 font-mono text-mm-text-secondary">{formatDateTime(selected.lastActiveAt)}</dd>
              </div>
              <div>
                <dt className="text-mm-text-muted">Interests</dt>
                <dd className="mt-0.5 text-mm-text-secondary">{selected.interests.join(', ') || '—'}</dd>
              </div>
            </dl>

            {selected.bio && (
              <div className="border-t border-mm-border pt-4">
                <h3 className="text-xs font-semibold text-mm-text-muted">Bio</h3>
                <p className="mt-1 text-sm text-mm-text-secondary">{selected.bio}</p>
              </div>
            )}

            {/* Bcoin Wallet Snapshot */}
            <div className="border-t border-mm-border pt-4">
              <h3 className="text-xs font-semibold text-mm-text-muted">Bcoin wallet &amp; history</h3>
              {walletLoading ? (
                <p className="mt-2 text-xs text-mm-text-muted">Loading wallet…</p>
              ) : !wallet ? (
                <p className="mt-2 text-xs text-mm-text-muted">No wallet document initialized for this user yet.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                      <p className="text-mm-text-muted">Balance</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-mm-brand">{wallet.balance}</p>
                    </div>
                    <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                      <p className="text-mm-text-muted">Earned</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-mm-ok">{wallet.totalEarned}</p>
                    </div>
                    <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                      <p className="text-mm-text-muted">Spent</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-mm-text">{wallet.totalSpent}</p>
                    </div>
                  </div>

                  {txs.length > 0 && (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-mm-border">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                          <tr>
                            <th className="px-3 py-2">Reason</th>
                            <th className="px-3 py-2 text-right">Amount</th>
                            <th className="px-3 py-2 text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-mm-border">
                          {txs.map((t) => (
                            <tr key={t.id}>
                              <td className="px-3 py-2 text-mm-text-secondary">{t.reason || t.type}</td>
                              <td
                                className={`px-3 py-2 text-right font-mono tabular-nums ${
                                  t.direction === 'credit' ? 'text-mm-ok' : 'text-mm-err'
                                }`}
                              >
                                {t.direction === 'credit' ? '+' : '-'}{t.amount}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-mm-text-muted">
                                {formatDateTime(t.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Admin Actions */}
            {(canManage || canDelete) && (
              <div className="flex flex-wrap gap-2 border-t border-mm-border pt-4">
                {canManage && selected.accountStatus !== 'active' && (
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'status', status: 'active', user: selected })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-mm-ok/40 px-3 py-2 text-xs font-medium text-mm-ok hover:bg-mm-elevated cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Reactivate account
                  </button>
                )}
                {canManage && selected.accountStatus !== 'suspended' && (
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'status', status: 'suspended', user: selected })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-mm-warn/40 px-3 py-2 text-xs font-medium text-mm-warn hover:bg-mm-elevated cursor-pointer"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Suspend
                  </button>
                )}
                {canManage && selected.accountStatus !== 'banned' && (
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'status', status: 'banned', user: selected })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Ban user
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'delete', user: selected })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-mm-err/40 px-3 py-2 text-xs font-medium text-mm-err hover:bg-mm-elevated cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete profile docs
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'delete'
            ? 'Delete Firestore user profile?'
            : pendingAction?.status === 'banned'
              ? 'Ban this account?'
              : pendingAction?.status === 'suspended'
                ? 'Suspend this account?'
                : 'Reactivate this account?'
        }
        description={
          pendingAction?.type === 'delete'
            ? 'Deletes /users/{uid}, /public_profiles/{uid}, and Member ID reservations. Note: Removing the Firebase Auth login record itself requires Firebase Console or a trusted Admin SDK script.'
            : `Updates accountStatus in both /users and /public_profiles for ${pendingAction?.user.displayName || pendingAction?.user.userId} and records an immutable audit log.`
        }
        confirmLabel={
          pendingAction?.type === 'delete'
            ? 'Delete Firestore docs'
            : pendingAction?.status === 'banned'
              ? 'Ban user'
              : pendingAction?.status === 'suspended'
                ? 'Suspend user'
                : 'Reactivate'
        }
        destructive={pendingAction?.type === 'delete' || pendingAction?.status === 'banned'}
        requireReason
        requireTypedText={pendingAction?.type === 'delete' ? pendingAction.user.memberId || pendingAction.user.userId : undefined}
        busy={actionBusy}
        onCancel={() => setPendingAction(null)}
        onConfirm={(reason) => void executePendingAction(reason)}
      />
    </div>
  );
}
