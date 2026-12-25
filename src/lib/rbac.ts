import type { User } from 'firebase/auth';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import type { AdminIdentity, AdminRole, NavSection } from '../types/models';
import { PRIMARY_ADMIN_EMAIL } from './firebaseConfig';

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  moderator: 'Moderator',
  analyst: 'Read-only Analyst',
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  super_admin: 'Full platform control including remote config, ad policies, wallet adjustments, user deletion, and broadcasts.',
  admin: 'User management, Bcoin ledger adjustments, moderation, diagnostics, broadcasts, and authorized exports.',
  moderator: 'Review reports, inspect flagged profiles and verification reviews, suspend or ban accounts.',
  analyst: 'Read-only access to live metrics, tables, system health, and non-PII aggregate exports.',
};

export type PermissionKey =
  | 'view_dashboard'
  | 'view_users'
  | 'manage_users'
  | 'delete_users'
  | 'view_moderation'
  | 'decide_moderation'
  | 'view_bcoin'
  | 'adjust_bcoin'
  | 'view_matching'
  | 'view_chat_diagnostics'
  | 'view_calls'
  | 'view_ads'
  | 'edit_ads'
  | 'view_notifications'
  | 'send_notifications'
  | 'view_settings'
  | 'edit_settings'
  | 'view_health'
  | 'export_data'
  | 'export_pii'
  | 'view_audit'
  | 'view_access_docs';

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<PermissionKey>> = {
  super_admin: new Set<PermissionKey>([
    'view_dashboard', 'view_users', 'manage_users', 'delete_users',
    'view_moderation', 'decide_moderation', 'view_bcoin', 'adjust_bcoin',
    'view_matching', 'view_chat_diagnostics', 'view_calls', 'view_ads',
    'edit_ads', 'view_notifications', 'send_notifications', 'view_settings',
    'edit_settings', 'view_health', 'export_data', 'export_pii',
    'view_audit', 'view_access_docs',
  ]),
  admin: new Set<PermissionKey>([
    'view_dashboard', 'view_users', 'manage_users',
    'view_moderation', 'decide_moderation', 'view_bcoin', 'adjust_bcoin',
    'view_matching', 'view_chat_diagnostics', 'view_calls', 'view_ads',
    'edit_ads', 'view_notifications', 'send_notifications', 'view_settings',
    'view_health', 'export_data', 'export_pii',
    'view_audit', 'view_access_docs',
  ]),
  moderator: new Set<PermissionKey>([
    'view_dashboard', 'view_users', 'manage_users',
    'view_moderation', 'decide_moderation', 'view_matching',
    'view_chat_diagnostics', 'view_calls', 'view_health',
    'view_audit', 'view_access_docs',
  ]),
  analyst: new Set<PermissionKey>([
    'view_dashboard', 'view_users', 'view_bcoin', 'view_matching',
    'view_calls', 'view_ads', 'view_health', 'export_data',
    'view_audit', 'view_access_docs',
  ]),
};

export function hasPermission(role: AdminRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export const NAV_REQUIRED_PERMISSION: Record<NavSection, PermissionKey> = {
  overview: 'view_dashboard',
  users: 'view_users',
  moderation: 'view_moderation',
  bcoin: 'view_bcoin',
  matching: 'view_matching',
  chat: 'view_chat_diagnostics',
  calls: 'view_calls',
  ads: 'view_ads',
  notifications: 'view_notifications',
  settings: 'view_settings',
  health: 'view_health',
  reports: 'export_data',
  audit: 'view_audit',
  access: 'view_access_docs',
};

function normalizeRoleClaim(value: unknown): AdminRole | null {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  if (key === 'super_admin' || key === 'superadmin') return 'super_admin';
  if (key === 'admin') return 'admin';
  if (key === 'moderator') return 'moderator';
  if (key === 'analyst' || key === 'viewer') return 'analyst';
  return null;
}

/**
 * Resolves administrator identity strictly from trusted Firebase sources:
 * 1. Firebase Auth ID token custom claims (role / admin)
 * 2. Verified primary admin email (matching existing firestore.rules)
 * 3. Server-managed /admins/{uid} document (only works if rules permit owner-read)
 *
 * NEVER reads /users/{uid}.role or trusts client-side flags.
 */
export async function resolveVerifiedAdmin(
  user: User,
  db: Firestore
): Promise<{ identity: AdminIdentity | null; reason?: string }> {
  try {
    const tokenResult = await user.getIdTokenResult(true);
    const claims = tokenResult.claims;

    const claimedRole = normalizeRoleClaim(claims.role);
    if (claimedRole) {
      return {
        identity: {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Administrator',
          photoURL: user.photoURL || '',
          emailVerified: user.emailVerified,
          role: claimedRole,
          source: 'custom_claim',
        },
      };
    }

    if (claims.admin === true) {
      return {
        identity: {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Administrator',
          photoURL: user.photoURL || '',
          emailVerified: user.emailVerified,
          role: user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() ? 'super_admin' : 'admin',
          source: 'custom_claim',
        },
      };
    }

    if (
      user.emailVerified &&
      user.email &&
      user.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
    ) {
      return {
        identity: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || 'Primary Admin',
          photoURL: user.photoURL || '',
          emailVerified: true,
          role: 'super_admin',
          source: 'primary_email',
        },
      };
    }

    // Attempt owner-read on /admins/{uid}. Under the repo's default rules this is
    // denied (`allow read, write: if false;`), which safely fails closed.
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        const data = adminSnap.data() as Record<string, unknown>;
        if (data.active === true) {
          const docRole = normalizeRoleClaim(data.role) || 'admin';
          return {
            identity: {
              uid: user.uid,
              email: user.email || String(data.email || ''),
              displayName: user.displayName || user.email?.split('@')[0] || 'Administrator',
              photoURL: user.photoURL || '',
              emailVerified: user.emailVerified,
              role: docRole,
              source: 'admins_collection',
            },
          };
        }
      }
    } catch {
      // Expected fail-closed behavior under current firestore.rules
    }

    return {
      identity: null,
      reason:
        'Your Firebase account does not have administrator claims, is not on the readable /admins allowlist, and does not match the verified primary admin email configured in firestore.rules.',
    };
  } catch (err) {
    return {
      identity: null,
      reason: err instanceof Error ? err.message : 'Unable to verify administrator credentials.',
    };
  }
}
