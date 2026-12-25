# Mini Match Admin

Standalone administration console for the **Mini Match** Android application (`com.dating.bondly.app`, Firebase project `dating-buddy-b3581`), built directly against the schema, security rules, and policies inspected from `https://github.com/Djsagardon/Deting-.git`.

## Architecture & Repository Audit Findings

- **Target Firebase Project**: `dating-buddy-b3581` (discovered from `.firebaserc`, `.github/workflows/deploy-firebase.yml`, and `firestore.rules`).
- **Android Version**: `v1.2.0` (`versionCode = 3` from `version.properties`).
- **Primary Admin Email (in existing `firestore.rules`)**: `ckdbengalhoney@gmail.com`.
- **Media Hosting**: Android uploads profile photos to **ImgBB** (`ImageUploadRepository.kt`), not Firebase Storage. No `storage.rules` exists in the Android repo.
- **Remote Config**: The current Android APK does **not** yet read `/app_config/global` or `/ad_config/global`. Saving them here stores the configuration in Firestore; add the recommended rules patch and an APK listener to enable zero-update remote switching.
- **FCM Push Delivery**: Cloud Functions (`sendAdminBroadcast`, `onAdminBroadcastCreated`) exist in the Android repo (`functions/index.js`) and require Blaze billing to deploy. On the Spark Free Plan, this Admin Panel saves broadcasts honestly as `published` (`pushSuccessCount: 0`) without pretending push delivery occurred.

## Implemented Modules & Firestore Collections

| Module | Collections Used | Spark Status |
|---|---|---|
| Overview Dashboard | `users`, `matches`, `match_requests`, `calls`, `reports`, `blocks`, `bcoin_wallets`, `user_sessions`, `messages` (count only) | Fully functional |
| User Management | `users`, `public_profiles`, `member_ids`, `public_user_index`, `bcoin_wallets`, `admin_audit_logs` | Fully functional (Auth record deletion requires Admin SDK/Console) |
| Moderation & Verification | `reports`, `users`, `public_profiles`, `admin_audit_logs` | Fully functional (no per-photo approval flag exists in Android yet) |
| Bcoin Ledger | `bcoin_wallets`, `bcoin_wallets/{uid}/transactions`, `admin_audit_logs` | Fully functional (atomic tx, idempotency key, 1–1,000 int rule limit) |
| Matching | `matches`, `match_requests` | Fully functional |
| Chat Diagnostics | `matches` (metadata only — private message bodies intentionally never read) | Fully functional |
| Calls & WebRTC | `calls`, `calls/{id}/callerCandidates`, `calls/{id}/receiverCandidates` (counts only) | Fully functional |
| AdMob Policy | `ad_config/global` (new optional doc), `bcoin_wallets/*/transactions` | Requires rules patch + APK sync; AdMob revenue API not connected |
| Notifications | `broadcasts`, `users/{uid}/notifications`, `users` (`fcmTokens` stats) | Broadcasts save to Firestore; background FCM push requires Blaze/server |
| App Settings | `app_config/global` (new optional doc), `admin_audit_logs` | Requires rules patch + APK listener |
| System Health | Live probes on Auth, Firestore, `admin_audit_logs`, `bcoin_wallets`, `calls`, `app_config` | Fully functional |
| Exports & Audit Logs | `admin_audit_logs` + formula-safe CSV exports with role-based PII masking | Fully functional |

## Recommended Composite Indexes

Some collection-group views (`bcoin_wallets/*/transactions` ordered by `createdAt`, and `messages` count) may prompt Firebase Console for a single-field collection-group index on first query. Click the generated Console link if needed.

## Secure Admin Setup (No Hardcoded Passwords)

1. Add this Admin Panel's hosting domain under **Firebase Console &rarr; Authentication &rarr; Settings &rarr; Authorized domains**.
2. Create a Web App in **Project Settings &rarr; General &rarr; Your apps** for `dating-buddy-b3581` and copy its public `firebaseConfig` into `.env` (`VITE_FIREBASE_*`) or the first-run setup screen.
3. Sign in with `ckdbengalhoney@gmail.com` (verified) or assign custom claims (`role`: `'super_admin' | 'admin' | 'moderator' | 'analyst'`, `admin: true`) from your trusted local machine via Firebase Admin SDK.
4. Never commit service-account JSON keys or paste private server secrets into browser code.

## Automatic GitHub Pages Deployment

This repository includes `.github/workflows/deploy-pages.yml` to automatically type-check, build, and deploy to GitHub Pages on every push to `main`.

### Built-in White Blank Page Protections
- **Subpath-safe Vite base**: `vite.config.ts` defaults to `base: './'` for local/portable builds, and the workflow automatically sets `VITE_BASE_PATH` to `/<repo-name>/` (or `/` for `<owner>.github.io` user sites).
- **SPA fallback & Jekyll bypass**: Every build writes `dist/404.html` (copy of `dist/index.html`) and `dist/.nojekyll` so GitHub Pages serves JavaScript/CSS assets cleanly.
- **Boot & error recovery**: `index.html` renders a visible loading shell and `<noscript>` notice, `src/main.tsx` catches startup script/module errors with a readable card, and `src/App.tsx` wraps Firebase initialization in a recovery screen.

### One-Time GitHub Repository Setup
1. Push/sync this Admin Panel project to your separate GitHub repository (`main` branch).
2. In your GitHub repo go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. *(Optional, recommended so visitors go straight to Admin Login instead of the setup form)* Under **Settings → Secrets and variables → Actions → Variables**, add your public Firebase Web SDK config values from `dating-buddy-b3581`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN` (e.g. `dating-buddy-b3581.firebaseapp.com`)
   - `VITE_FIREBASE_PROJECT_ID` (`dating-buddy-b3581`)
   - `VITE_FIREBASE_STORAGE_BUCKET` (e.g. `dating-buddy-b3581.firebasestorage.app`)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Add your GitHub Pages domain (`<username>.github.io`) to **Firebase Console → Authentication → Settings → Authorized domains**.
5. Once enabled, every push to `main` automatically deploys to `https://<username>.github.io/<repo-name>/`.

### Local Production Build
```bash
npm install
npm run build
```

