import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  adjustUserBcoinAtomic,
  fetchAllWalletsSample,
  fetchRecentBcoinTransactions,
  fetchUserWalletAndTransactions,
  searchUsers,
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

export function BcoinPage({ admin }: { admin: AdminIdentity }) {
  const [wallets, setWallets] = useState<BcoinWallet[]>([]);
  const [transactions, setTransactions] = useState<BcoinTransaction[]>([]);
  const [txTypeFilter, setTxTypeFilter] = useState<string>('all');
  const [txSearch, setTxSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [txNote, setTxNote] = useState<string | null>(null);

  // Lookup & adjustment
  const [memberQuery, setMemberQuery] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [targetWallet, setTargetWallet] = useState<BcoinWallet | null>(null);
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('10');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [adjustFeedback, setAdjustFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const canAdjust = hasPermission(admin.role, 'adjust_bcoin');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setTxNote(null);
    try {
      const wList = await fetchAllWalletsSample(200);
      setWallets(wList);
      try {
        const tList = await fetchRecentBcoinTransactions(150);
        setTransactions(tList);
      } catch (txErr) {
        const parsed = parseFirestoreError(txErr, 'Recent ledger scan');
        setTxNote(parsed.message + (parsed.hint ? ` ${parsed.hint}` : ''));
        setTransactions([]);
      }
    } catch (err) {
      setError(parseFirestoreError(err, 'Failed to load Bcoin wallets'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    let circulation = 0;
    let earned = 0;
    let spent = 0;
    for (const w of wallets) {
      circulation += w.balance;
      earned += w.totalEarned;
      spent += w.totalSpent;
    }
    return { circulation, earned, spent };
  }, [wallets]);

  const suspiciousIds = useMemo(() => {
    const seen = new Map<string, number>();
    const dupes = new Set<string>();
    for (const t of transactions) {
      if (t.referenceId) {
        const key = `${t.userId}:${t.referenceId}`;
        const count = (seen.get(key) ?? 0) + 1;
        seen.set(key, count);
        if (count > 1) dupes.add(t.id);
      }
    }
    return dupes;
  }, [transactions]);

  const filteredTxs = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      if (q) {
        return (
          t.id.toLowerCase().includes(q) ||
          t.userId.toLowerCase().includes(q) ||
          t.reason.toLowerCase().includes(q) ||
          t.referenceId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, txSearch, txTypeFilter]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberQuery.trim()) return;
    setLookupBusy(true);
    setAdjustFeedback(null);
    setTargetUser(null);
    setTargetWallet(null);
    try {
      const results = await searchUsers(memberQuery.trim());
      if (results.length === 0) {
        setAdjustFeedback({ tone: 'err', text: 'No user found matching that Member ID or UID.' });
        return;
      }
      const user = results[0];
      setTargetUser(user);
      const data = await fetchUserWalletAndTransactions(user.userId, 50);
      setTargetWallet(data.wallet);
      if (transactions.length === 0 && data.transactions.length > 0) {
        setTransactions(data.transactions);
      }
    } catch (err) {
      setAdjustFeedback({ tone: 'err', text: parseFirestoreError(err).message });
    } finally {
      setLookupBusy(false);
    }
  };

  const handleConfirmAdjustment = async (reason: string) => {
    if (!targetUser) return;
    setAdjustBusy(true);
    setAdjustFeedback(null);
    try {
      const parsedAmount = Number(amount);
      const nonce = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await adjustUserBcoinAtomic({
        admin,
        targetUserId: targetUser.userId,
        targetMemberId: targetUser.memberId,
        direction,
        amount: parsedAmount,
        reason,
        idempotencyKey: nonce,
      });
      setAdjustFeedback({
        tone: 'ok',
        text: `Processed ${direction} of ${Math.round(parsedAmount)} Bcoin. New balance: ${res.newBalance}. Ledger tx: ${res.txId}`,
      });
      setConfirmOpen(false);
      const fresh = await fetchUserWalletAndTransactions(targetUser.userId, 50);
      setTargetWallet(fresh.wallet);
      await load();
    } catch (err) {
      setAdjustFeedback({ tone: 'err', text: err instanceof Error ? err.message : 'Adjustment failed.' });
      setConfirmOpen(false);
    } finally {
      setAdjustBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bcoin Ledger"
        description="Inspect live wallets and immutable transaction history. Manual credits/debits execute atomically inside Firestore transactions with required reasons and audit records."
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
        <StatTile label="Circulation (loaded wallets)" value={totals.circulation} sublabel={`From ${wallets.length} wallets`} tone="brand" />
        <StatTile label="Total earned" value={totals.earned} tone="ok" />
        <StatTile label="Total spent" value={totals.spent} />
        <StatTile
          label="Duplicate flags"
          value={suspiciousIds.size}
          sublabel="Repeated user + referenceId"
          tone={suspiciousIds.size > 0 ? 'warn' : 'default'}
        />
      </div>

      {/* Lookup + Atomic Manual Adjustment */}
      <Panel className="mt-6 p-5">
        <h2 className="font-display text-base font-semibold text-mm-text">
          Wallet lookup &amp; manual adjustment
        </h2>
        <p className="mt-0.5 text-xs text-mm-text-muted">
          Current firestore.rules limit single ledger entries to integers 1–1,000 using type <span className="font-mono">future_reward</span> to stay compatible without rule changes.
        </p>

        <form onSubmit={handleLookup} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
            <input
              type="text"
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="Search Member ID (e.g. BD123456) or UID..."
              className="w-full rounded-lg border border-mm-border bg-mm-bg py-2 pl-9 pr-3 text-xs text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={lookupBusy}
            className="whitespace-nowrap rounded-lg border border-mm-border bg-mm-elevated px-4 py-2 text-xs font-medium text-mm-text hover:bg-mm-border/60 cursor-pointer"
          >
            {lookupBusy ? 'Searching…' : 'Load wallet'}
          </button>
        </form>

        {targetUser && (
          <div className="mt-5 grid gap-5 border-t border-mm-border pt-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-sm font-semibold text-mm-text">{targetUser.displayName || 'Unnamed user'}</p>
              <p className="mt-0.5 font-mono text-xs text-mm-text-muted">
                {targetUser.memberId || 'No Member ID'} · {targetUser.userId}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">Balance</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-mm-brand">
                    {targetWallet ? targetWallet.balance : 0}
                  </p>
                </div>
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">Earned</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-mm-ok">
                    {targetWallet ? targetWallet.totalEarned : 0}
                  </p>
                </div>
                <div className="rounded-lg border border-mm-border bg-mm-bg p-3">
                  <p className="text-mm-text-muted">Spent</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-mm-text">
                    {targetWallet ? targetWallet.totalSpent : 0}
                  </p>
                </div>
              </div>
            </div>

            {canAdjust && (
              <div className="flex flex-col gap-3 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-3">
                  <FilterTabs
                    value={direction}
                    onChange={setDirection}
                    options={[
                      { value: 'credit', label: 'Add Bcoin (Credit)' },
                      { value: 'debit', label: 'Deduct Bcoin (Debit)' },
                    ]}
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-28 rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 font-mono text-sm tabular-nums text-mm-text focus:border-mm-brand focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="whitespace-nowrap rounded-lg bg-mm-brand px-4 py-2 text-xs font-semibold text-white hover:bg-mm-brand-hover cursor-pointer"
                  >
                    Review &amp; apply
                  </button>
                </div>
                <p className="text-xs text-mm-text-muted">
                  Next step asks for confirmation and a mandatory reason before creating the atomic transaction and audit log entry.
                </p>
              </div>
            )}
          </div>
        )}

        {adjustFeedback && (
          <p
            role="status"
            className={`mt-4 text-xs font-medium ${
              adjustFeedback.tone === 'ok' ? 'text-mm-ok' : 'text-mm-err'
            }`}
          >
            {adjustFeedback.text}
          </p>
        )}
      </Panel>

      {/* Transactions Table */}
      <Panel className="mt-6">
        <div className="flex flex-col gap-3 border-b border-mm-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-2 font-display text-base font-semibold text-mm-text">
              Recent transactions
            </h2>
            <FilterTabs
              value={txTypeFilter}
              onChange={setTxTypeFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'welcome_bonus', label: 'Welcome' },
                { value: 'future_reward', label: 'Rewards / Admin' },
                { value: 'match_request', label: 'Match' },
                { value: 'message_sent', label: 'Chat' },
                { value: 'audio_call', label: 'Audio' },
                { value: 'video_call', label: 'Video' },
              ]}
            />
          </div>
          <input
            type="text"
            value={txSearch}
            onChange={(e) => setTxSearch(e.target.value)}
            placeholder="Filter by tx ID, UID, or reason..."
            className="w-full max-w-xs rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-xs text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
          />
        </div>

        {txNote && (
          <div className="border-b border-mm-border bg-mm-elevated/40 px-4 py-2.5 text-xs text-mm-warn">
            {txNote}
          </div>
        )}

        {loading ? (
          <SkeletonRows rows={6} cols={6} />
        ) : filteredTxs.length === 0 ? (
          <EmptyState
            title="No transactions displayed"
            description="Search for a specific Member ID above to load their individual ledger, or add the collection-group index for transactions.createdAt."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
                <tr>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">User UID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Balance after</th>
                  <th className="px-4 py-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mm-border">
                {filteredTxs.map((t) => (
                  <tr key={`${t.userId}_${t.id}`} className="h-11 hover:bg-mm-elevated/40">
                    <td className="px-4 py-2">
                      <CopyableId value={t.id} maxChars={16} />
                      {suspiciousIds.has(t.id) && (
                        <span className="ml-2 text-[11px] font-semibold text-mm-warn">Duplicate ref</span>
                      )}
                    </td>
                    <td className="px-4 py-2"><CopyableId value={t.userId} maxChars={12} /></td>
                    <td className="px-4 py-2"><StatusLabel status={t.type} /></td>
                    <td className="max-w-xs truncate px-4 py-2 text-mm-text-secondary">{t.reason || '—'}</td>
                    <td
                      className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${
                        t.direction === 'credit' ? 'text-mm-ok' : 'text-mm-err'
                      }`}
                    >
                      {t.direction === 'credit' ? '+' : '-'}{t.amount}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text">
                      {t.balanceAfter}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-mm-text-muted">
                      {formatDateTime(t.createdAt)}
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
        title={direction === 'credit' ? 'Confirm Bcoin credit' : 'Confirm Bcoin debit'}
        description={`${direction === 'credit' ? 'Add' : 'Deduct'} ${amount} Bcoin ${direction === 'credit' ? 'to' : 'from'} ${targetUser?.displayName || targetUser?.userId} (${targetUser?.memberId || 'no Member ID'}). Creates an immutable transaction and admin audit record.`}
        confirmLabel={direction === 'credit' ? 'Add Bcoin' : 'Deduct Bcoin'}
        destructive={direction === 'debit'}
        requireReason
        busy={adjustBusy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={(reason) => void handleConfirmAdjustment(reason)}
      />
    </div>
  );
}
