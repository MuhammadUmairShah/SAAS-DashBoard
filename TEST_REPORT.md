# Test report (24 Dec 2026)

## Executed (Node 22; package.json asks for Node 24)
- npm test, npm run lint, npm run build, npm audit: see results in the delivery message.

## Not executed
- Browser, responsive (all six viewports) and light/dark checks.
- Firestore rules against an emulator. The rules were changed: test before deploying.
- Live login, Firestore, API, Cloudinary and Vercel checks.

## Required after deployment
1. Rotate the Cloudinary API secret (it was in .env.example).
2. firebase deploy --only firestore:rules,firestore:indexes
3. Run the token backfill (see README), dry run first. Needed for partial search on old logs.

## Known limitations
- No API rate limiting. No email notifications. Timezone preference is saved but not applied to displayed times.
- Anyone can register as an analyst and read all security logs.
- Avatar size limit (5 MB) is checked in the browser only; no avatar deletion.
- Overview, Analytics, Alerts and notifications use the latest 100 records.
- Vercel Hobby is limited to non-commercial use.
