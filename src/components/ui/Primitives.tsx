import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Loader2, Moon, Sun, X } from 'lucide-react';

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-mm-border bg-mm-surface ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-mm-text text-balance">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm text-mm-text-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  sublabel,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: 'default' | 'ok' | 'warn' | 'err' | 'brand';
}) {
  const valueTone =
    tone === 'ok'
      ? 'text-mm-ok'
      : tone === 'warn'
        ? 'text-mm-warn'
        : tone === 'err'
          ? 'text-mm-err'
          : tone === 'brand'
            ? 'text-mm-brand'
            : 'text-mm-text';

  return (
    <div className="rounded-xl border border-mm-border bg-mm-surface p-4">
      <p className="text-xs font-medium text-mm-text-muted">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${valueTone}`}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {sublabel && <p className="mt-1 text-xs text-mm-text-muted">{sublabel}</p>}
    </div>
  );
}

export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-mm-elevated p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-mm-surface text-mm-text shadow-xs'
                : 'text-mm-text-muted hover:text-mm-text'
            }`}
          >
            {opt.label}
            {typeof opt.count === 'number' && (
              <span className="ml-1.5 font-mono tabular-nums text-mm-text-muted">
                {opt.count.toLocaleString()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function StatusLabel({
  status,
  customLabel,
}: {
  status: string;
  customLabel?: string;
}) {
  const s = (status || '').toLowerCase();
  const label = customLabel || status || 'unknown';
  let cls = 'text-mm-text-secondary';
  if (
    ['active', 'healthy', 'verified', 'accepted', 'resolved', 'ended', 'completed', 'credit', 'sent', 'published'].includes(s)
  ) {
    cls = 'text-mm-ok';
  } else if (['pending', 'under_review', 'suspended', 'warning', 'ringing', 'manual_review_requested', 'sending', 'timeout'].includes(s)) {
    cls = 'text-mm-warn';
  } else if (['banned', 'error', 'failed', 'rejected', 'missed', 'busy', 'debit', 'dismissed'].includes(s)) {
    cls = 'text-mm-err';
  }
  return <span className={`text-xs font-medium capitalize ${cls}`}>{label.replace(/_/g, ' ')}</span>;
}

export function CopyableId({ value, maxChars = 16 }: { value: string; maxChars?: number }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-xs text-mm-text-muted">—</span>;
  const display = value.length > maxChars ? `${value.slice(0, maxChars)}…` : value;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${value}`}
      className="inline-flex items-center gap-1 font-mono text-xs text-mm-text-secondary hover:text-mm-brand transition-colors cursor-pointer"
    >
      <span className="tabular-nums">{display}</span>
      {copied ? <Check className="h-3 w-3 text-mm-ok" /> : <Copy className="h-3 w-3 opacity-60" />}
    </button>
  );
}

export function SafeAvatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const dim =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : size === 'xl'
          ? 'h-20 w-20 text-lg'
          : 'h-9 w-9 text-xs';

  const initials = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';

  const isSafeUrl = Boolean(src && (src.startsWith('https://') || src.startsWith('http://')));

  if (isSafeUrl && !failed) {
    return (
      <img
        src={src}
        alt={name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dim} shrink-0 rounded-full border border-mm-border object-cover`}
      />
    );
  }

  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center rounded-full border border-mm-border bg-mm-elevated font-display font-semibold text-mm-text-secondary`}
      aria-label={name || 'User avatar'}
    >
      {initials}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <p className="font-display text-base font-semibold text-mm-text">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-mm-text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorNotice({
  message,
  hint,
  onRetry,
}: {
  message: string;
  hint?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-mm-err/30 bg-mm-surface p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-mm-err" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-mm-text">{message}</p>
          {hint && <p className="mt-0.5 text-xs text-mm-text-muted">{hint}</p>}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 whitespace-nowrap rounded-lg border border-mm-border bg-mm-elevated px-3 py-1.5 text-xs font-medium text-mm-text hover:bg-mm-border/50 transition-colors cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-mm-border">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          {Array.from({ length: cols }).map((__, j) => (
            <div
              key={j}
              className="h-3.5 flex-1 rounded bg-mm-elevated animate-pulse"
              style={{ maxWidth: j === 0 ? '200px' : '120px' }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-mm-border bg-mm-surface shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-mm-border px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-semibold text-mm-text">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-mm-text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-mm-border text-mm-text-muted hover:text-mm-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  requireReason = false,
  reasonLabel = 'Reason for this action',
  requireTypedText,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  requireTypedText?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');

  if (!open) return null;

  const canSubmit =
    !busy &&
    (!requireReason || reason.trim().length >= 3) &&
    (!requireTypedText || typed.trim() === requireTypedText);

  const handleConfirm = () => {
    if (!canSubmit) return;
    onConfirm(reason.trim());
    setReason('');
    setTyped('');
  };

  const handleCancel = () => {
    setReason('');
    setTyped('');
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold text-mm-text">{title}</h3>
        <p className="mt-2 text-sm text-mm-text-secondary">{description}</p>

        {requireReason && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-mm-text-muted">
              {reasonLabel}
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Recorded permanently in the admin audit log..."
              className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-text placeholder:text-mm-text-muted focus:border-mm-brand focus:outline-none"
            />
          </div>
        )}

        {requireTypedText && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-mm-text-muted">
              Type <span className="font-mono font-semibold text-mm-text">{requireTypedText}</span> to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full rounded-lg border border-mm-border bg-mm-bg px-3 py-2 font-mono text-sm text-mm-text focus:border-mm-brand focus:outline-none"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleCancel}
            className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2 text-xs font-medium text-mm-text hover:bg-mm-elevated disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleConfirm}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-40 cursor-pointer ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-mm-brand hover:bg-mm-brand-hover'
            }`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ThemeToggle({
  dark,
  onToggle,
}: {
  dark: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-mm-border bg-mm-surface text-mm-text-secondary hover:bg-mm-elevated hover:text-mm-text transition-colors cursor-pointer"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function formatDateTime(ts: unknown): string {
  if (!ts) return '—';
  let ms: number | null = null;
  if (typeof ts === 'number') ms = ts;
  else if (ts instanceof Date) ms = ts.getTime();
  else if (typeof ts === 'string') {
    const p = Date.parse(ts);
    ms = Number.isFinite(p) ? p : null;
  } else if (typeof ts === 'object' && ts !== null) {
    if ('toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
      ms = (ts as { toMillis: () => number }).toMillis();
    } else if ('seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
      ms = (ts as { seconds: number }).seconds * 1000;
    }
  }
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}
