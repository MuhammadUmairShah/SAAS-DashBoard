# SentinelOps Secure SaaS Dashboard

A React/Vite security dashboard using Firebase Authentication and Cloud Firestore, with Node.js API routes hosted on Vercel. Security log search and avatar signing no longer depend on Firebase Cloud Functions. No demo security logs are shipped.

## Architecture

- The browser uses Firebase Authentication and the existing Firestore rules for the application's existing reads and writes.
- Protected Vercel routes verify Firebase ID tokens with the Firebase Admin SDK, then look up the caller's `users/{uid}` role in Firestore. Client-supplied roles are never trusted.
- `/api/security-logs` performs validated, bounded filtering, token search, and cursor pagination.
- `/api/avatar-signature` signs an avatar upload scoped to the verified user's UID. Cloudinary credentials stay on the server.
- `/api/user-role` performs the existing administrator-only role update.
- `/api/security-logs/ingest` is the administrator-only indexed write path for new or updated security logs.
- `/api/security-logs/backfill` is an administrator-only, bounded, explicitly confirmed tool for historical search-token indexing. It is not run automatically.

The API uses exact-origin CORS allowlisting, JSON-only requests, bounded request sizes, bounded search reads, and no client-side Admin credentials. Vercel plan limits and pricing still apply; this architecture avoids requiring Firebase Blaze for Functions, but does not guarantee that Vercel hosting is free for every usage level.

## Requirements and local setup

Use Node.js 24 and npm. Set the Firebase web app's public configuration and server secrets in a local `.env.local` file (never commit it):

```powershell
npm install
Copy-Item .env.example .env.local
```

Replace every placeholder in `.env.local`. Set the six `VITE_FIREBASE_*` values from the Firebase web app. Set `FIREBASE_PROJECT_ID` to the same project ID, and configure the Admin credential variables as described below. `APP_ORIGINS` must contain exact origins only, comma-separated; for local development include `http://localhost:3000`. Add the production site's exact HTTPS origin after its domain is known.

Install/use the Vercel CLI and run Vite plus the API routes locally:

```powershell
npx vercel@latest login
npx vercel@latest link
npx vercel@latest dev
```

Open the local URL reported by Vercel. Do not use `npm run dev` alone to exercise API routes; that starts only Vite. `.env.example` contains placeholders, not credentials.

## Vercel environment configuration

Configure these values for the desired Vercel environments (Production, and Preview/Development only if needed):

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web app configuration |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web app configuration |
| `VITE_FIREBASE_PROJECT_ID` | Firebase web app configuration |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase web app configuration |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase web app configuration |
| `VITE_FIREBASE_APP_ID` | Firebase web app configuration |
| `FIREBASE_PROJECT_ID` | Project ID for the server Admin SDK; must match the web project |
| `FIREBASE_CLIENT_EMAIL` | Dedicated Firebase service account client email |
| `FIREBASE_PRIVATE_KEY` | Dedicated service account private key; store as a Vercel secret |
| `APP_ORIGINS` | Comma-separated exact allowed origins; no `*` or URL paths |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret; store as a Vercel secret |

Use a dedicated service account and grant only the Firebase Auth user-lookup and Firestore access required by these routes (Firestore reads/writes on `users` and `security_logs`; authentication token revocation checks). Do not use a downloaded project-owner key. Keep private values out of all `VITE_` variables. The Firebase Admin SDK bypasses Firestore Security Rules, so the API's server-side token and role checks are mandatory; existing rules must remain secure and unchanged.

## Deploy

1. Create/link the Vercel project and set its environment variables.
2. Deploy using the Vercel Git integration or:

   ```powershell
   npx vercel@latest --prod
   ```

3. Configure `APP_ORIGINS` to the final production origin and redeploy if it changes.
4. Review and deploy the checked-in Firestore rules/indexes when needed:

   ```powershell
   npx firebase-tools deploy --only firestore:rules,firestore:indexes
   ```

   Select the intended Firebase project explicitly before deployment. This command does not deploy Cloud Functions. Compound indexes can take time to finish building. No Firebase/Vercel production deployment is performed by this project setup.

## Security-log indexing and historical records

There is no longer a Firestore trigger. The supported application path for creating/updating logs is the protected `/api/security-logs/ingest` route, which validates supported fields and writes normalized `searchTokens` with the log. No current browser code writes to `security_logs`. Any external trusted writer that bypasses this route must also maintain `searchTokens` using the canonical normalization in `server/securityLogIndex.js`; otherwise token search will not find those documents. Do not expose a server credential to that writer.

Historical records may not have `searchTokens`. Backfill is manual and admin-only, in batches of at most 100 records. First obtain a Firebase ID token for an authorized admin and call the endpoint with a dry run:

```http
POST /api/security-logs/backfill
Authorization: Bearer <admin-firebase-id-token>
Content-Type: application/json

{"dryRun":true,"limit":100}
```

Review the counts and `nextCursor`. Only when explicitly approved, submit each batch with `"dryRun":false`, `"confirmation":"RUN_SECURITY_LOG_TOKEN_BACKFILL"`, and the returned cursor. This writes only `searchTokens` and `updatedAt`; there is no automatic backfill.

## Checks

```powershell
npm run lint
npm run build
npm test
```

Tests use local fixtures and do not call production Firebase or Cloudinary services. Live authentication, Firestore indexes/permissions, Vercel routing, and Cloudinary upload behavior require configured credentials and a deployed or local Vercel runtime.

## Firebase collections and roles

The application uses `users`, `security_logs`, `alerts`, `system_metrics`, and `user_settings`. Users must have an active `admin` or `analyst` role for the protected search/avatar APIs; role changes and log ingestion/backfill are admin-only. Existing Firestore rules are retained. The first admin must be provisioned from a trusted administrative environment, never promoted from the browser.


## Local API

`npm run dev` also serves the `api/` routes. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to `.env` (Firebase console > Project settings > Service accounts > Generate new private key), then restart the dev server.
