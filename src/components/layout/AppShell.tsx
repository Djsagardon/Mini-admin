import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Coins,
  FileDown,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquareLock,
  MonitorPlay,
  PhoneCall,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import logoDark from '../../assets/branding/img_mini_match_logo_dark.png';
import logoLight from '../../assets/branding/img_mini_match_logo_light.png';
import { NAV_REQUIRED_PERMISSION, ROLE_LABELS, hasPermission } from '../../lib/rbac';
import type { AdminIdentity, NavSection } from '../../types/models';
import { SafeAvatar, ThemeToggle } from '../ui/Primitives';

interface NavGroup {
  label: string;
  items: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'moderation', label: 'Moderation', icon: ShieldCheck },
      { id: 'bcoin', label: 'Bcoin Ledger', icon: Coins },
    ],
  },
  {
    label: 'Activity',
    items: [
      { id: 'matching', label: 'Matching', icon: HeartHandshake },
      { id: 'chat', label: 'Chat Diagnostics', icon: MessageSquareLock },
      { id: 'calls', label: 'Calls & WebRTC', icon: PhoneCall },
    ],
  },
  {
    label: 'Growth & Control',
    items: [
      { id: 'ads', label: 'AdMob Policy', icon: MonitorPlay },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'settings', label: 'App Settings', icon: Settings },
    ],
  },
  {
    label: 'Governance',
    items: [
      { id: 'health', label: 'System Health', icon: Activity },
      { id: 'reports', label: 'Exports', icon: FileDown },
      { id: 'audit', label: 'Audit Logs', icon: ScrollText },
      { id: 'access', label: 'Access & Spark', icon: Lock },
    ],
  },
];

export const NAV_LABELS: Record<NavSection, string> = NAV_GROUPS.flatMap((g) => g.items).reduce(
  (acc, item) => ({ ...acc, [item.id]: item.label }),
  {} as Record<NavSection, string>
);

export function AppShell({
  active,
  admin,
  projectId,
  dark,
  onToggleTheme,
  onNavigate,
  onSignOut,
  children,
}: {
  active: NavSection;
  admin: AdminIdentity;
  projectId: string;
  dark: boolean;
  onToggleTheme: () => void;
  onNavigate: (next: NavSection) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-mm-border px-5">
        <img
          src={dark ? logoDark : logoLight}
          alt="Mini Match Admin"
          className="h-8 w-auto object-contain"
        />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-mm-text-muted hover:text-mm-text lg:hidden cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            hasPermission(admin.role, NAV_REQUIRED_PERMISSION[item.id])
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[11px] font-medium text-mm-text-muted">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = active === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-mm-brand-soft font-semibold text-mm-brand'
                          : 'font-medium text-mm-text-secondary hover:bg-mm-elevated hover:text-mm-text'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-mm-border p-4">
        <div className="flex items-center gap-2.5">
          <SafeAvatar src={admin.photoURL} name={admin.displayName || admin.email} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-mm-text">
              {admin.displayName}
            </p>
            <p className="truncate text-[11px] text-mm-text-muted">
              {ROLE_LABELS[admin.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-mm-text-muted hover:bg-mm-elevated hover:text-mm-err transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-mm-bg text-mm-text">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-mm-border bg-mm-surface lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[80vw] flex-col border-r border-mm-border bg-mm-surface shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-mm-border bg-mm-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-mm-border text-mm-text-secondary hover:text-mm-text lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-mm-text-muted sm:inline">Mini Match</span>
              <span className="hidden text-mm-text-muted sm:inline" aria-hidden="true">/</span>
              <span className="truncate font-medium text-mm-text">{NAV_LABELS[active]}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden font-mono text-xs text-mm-text-muted md:inline">
              {projectId}
            </span>
            <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
