import { PRIMARY_ADMIN_EMAIL, EXPECTED_PROJECT_ID } from '../lib/firebaseConfig';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/rbac';
import type { AdminIdentity, AdminRole } from '../types/models';
import { PageHeader, Panel } from '../components/ui/Primitives';

const ROLES: AdminRole[] = ['super_admin', 'admin', 'moderator', 'analyst'];

const SPARK_MATRIX = [
  { capability: 'Dashboard live aggregates & charts', spark: 'Fully functional', note: 'Uses Firestore getCountFromServer & bounded reads.' },
  { capability: 'User management (search, suspend, ban)', spark: 'Fully functional', note: 'Updates /users & /public_profiles with audit logs.' },
  { capability: 'Face verification review & report moderation', spark: 'Fully functional', note: 'Writes decisions & notes to /reports and /users.' },
  { capability: 'Atomic Bcoin manual credit/debit', spark: 'Fully functional', note: 'Firestore transaction respecting 1–1,000 rule limit.' },
  { capability: 'Match & call WebRTC diagnostics', spark: 'Fully functional', note: 'Safe SDP/ICE counts without exposing media streams.' },
  { capability: 'Immutable audit trail & CSV exports', spark: 'Fully functional', note: 'Append-only /admin_audit_logs with formula-safe CSV.' },
  { capability: 'Remote app & AdMob config storage', spark: 'Needs rules + APK update', note: 'Save /app_config & /ad_config rules; add listener in APK.' },
  { capability: 'Delete Firebase Auth user login record', spark: 'Needs trusted backend', note: 'Client deletes Firestore docs only; Auth deletion uses Console/Admin SDK.' },
  { capability: 'Background FCM push notifications', spark: 'Needs Blaze / server', note: 'Requires sendAdminBroadcast Cloud Function or external trusted server.' },
  { capability: 'Server-verified AdMob SSV rewards', spark: 'Needs Blaze / server', note: 'Cannot securely verify ad callbacks from a browser or APK alone.' },
  { capability: 'Live AdMob revenue & eCPM reporting', spark: 'Not connected', note: 'Requires AdMob Reporting API OAuth on a trusted server.' },
];

export function AccessDocsPage({ admin }: { admin: AdminIdentity }) {
  return (
    <div>
      <PageHeader
        title="Access & Spark Plan"
        description={`Active session: ${admin.email || admin.uid} (${ROLE_LABELS[admin.role]} via ${admin.source}). Security rules and backend boundaries for ${EXPECTED_PROJECT_ID}.`}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="font-display text-base font-semibold text-mm-text">Role-based access matrix</h2>
          <div className="mt-3 divide-y divide-mm-border text-xs">
            {ROLES.map((r) => (
              <div key={r} className="py-3">
                <p className="font-semibold text-mm-text">
                  {ROLE_LABELS[r]}
                  {admin.role === r && <span className="ml-2 text-mm-brand">· Current role</span>}
                </p>
                <p className="mt-0.5 text-mm-text-muted">{ROLE_DESCRIPTIONS[r]}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-base font-semibold text-mm-text">
            Provisioning administrators securely
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-mm-text-secondary">
            Never use hardcoded passwords or client-writable <span className="font-mono">/users/&#123;uid&#125;.role</span> flags.
            Currently <span className="font-mono">firestore.rules</span> grants admin access via:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-mm-text-secondary">
            <li>Verified primary admin email: <span className="font-mono text-mm-text">{PRIMARY_ADMIN_EMAIL}</span></li>
            <li>Firebase Auth custom claims (<span className="font-mono">role</span> / <span className="font-mono">admin: true</span>)</li>
            <li>Server-managed <span className="font-mono">/admins/&#123;uid&#125;</span> allowlist document</li>
          </ul>

          <p className="mt-4 text-xs font-semibold text-mm-text">
            Run on your local trusted machine to assign RBAC custom claims (never inside the browser):
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg border border-mm-border bg-mm-bg p-3 font-mono text-[11px] leading-relaxed text-mm-text-secondary">
{`// set-admin-claim.mjs (run locally with Node + Admin SDK)
import admin from 'firebase-admin';
admin.initializeApp(); // uses GOOGLE_APPLICATION_CREDENTIALS
await admin.auth().setCustomUserClaims('TARGET_UID', {
  admin: true,
  role: 'super_admin' // or 'admin' | 'moderator' | 'analyst'
});`}
          </pre>
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="border-b border-mm-border px-5 py-3">
          <h2 className="font-display text-base font-semibold text-mm-text">
            Firebase Spark Free Plan capability matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-mm-border bg-mm-elevated/50 text-mm-text-muted">
              <tr>
                <th className="px-5 py-3">Feature</th>
                <th className="px-5 py-3">Spark status</th>
                <th className="px-5 py-3">Technical note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mm-border">
              {SPARK_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="px-5 py-2.5 font-medium text-mm-text">{row.capability}</td>
                  <td className={`whitespace-nowrap px-5 py-2.5 font-medium ${
                    row.spark === 'Fully functional'
                      ? 'text-mm-ok'
                      : row.spark === 'Not connected'
                        ? 'text-mm-text-muted'
                        : 'text-mm-warn'
                  }`}>
                    {row.spark}
                  </td>
                  <td className="px-5 py-2.5 text-mm-text-secondary">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
