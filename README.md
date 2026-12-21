# ReguPulse

ReguPulse is a free website review workbench for accessibility, privacy, security and general website quality. It uses deterministic DOM, response-header and source-file checks.

## Free access promise

ReguPulse has no paid plans, subscriptions, checkout, usage credits or feature paywalls. Website scans, source-file inspections, report history, PDF printing and JSON downloads are available without payment.

The product is free to use. Like any hosted service, practical availability can still depend on infrastructure capacity, hosting-provider limits and abuse-prevention safeguards.

## Product functionality

- **30 website checks** across accessibility, privacy, security and general page quality.
- Detailed reports with an overall score, four pillar scores, severity, rule references, affected page snippets, why each finding matters, a recommended change and manual verification steps.
- Report pages can be opened from the workspace, printed or saved as PDF through the browser print dialogue, and downloaded as JSON.
- **Source-file inspector** for HTML, CSS, JavaScript, TypeScript, JSON, Markdown and TXT files up to 2 MB. It reports line-level evidence, recommendations, verification steps and suggested rewrites.
- Guest workspaces; no login or sign-up is required. A private HTTP-only browser cookie identifies the workspace.
- Firebase Admin + Cloud Firestore for private report history, file-review history and monitored sites. If Firebase credentials are not configured, the website and scanner use browser-local preview mode.
- Optional weekly reviews for saved websites using Vercel Cron.

## Local development

Requirements: Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Without cloud credentials, the site uses local browser storage for report history. Cloud saving requires the Firebase setup below.

## Firebase / Firestore setup

1. Create a Firebase project and enable Cloud Firestore.
2. Create a server service-account credential in Firebase Project Settings → Service Accounts. Do not enable Firebase Authentication for this guest-workspace version.
3. Add these server-only variables to `.env.local` and Vercel: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
4. Deploy the security rules and indexes:

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes
```

The Firestore rules deny direct browser access to every collection. The Next.js server uses Firebase Admin to scope each scan and file review to the private guest workspace. Never put the service-account private key in a `NEXT_PUBLIC_` variable or commit it to Git.

Collections created by the app include `guest_workspaces`, `system`, `scans`, `file_reviews` and `monitored_sites`.

## Vercel deployment

Connect `rkaif8314-a11y/ReguPulse` as a Next.js project with the repository root as the root directory. Use `npm install` and `npm run build`. Add the Firebase Admin environment variables before enabling cloud report history. `vercel.json` configures a weekly review cron; add `CRON_SECRET` to production environment variables if scheduled monitoring is enabled.

## Important limitations

- This is a static HTML/source and response-header review, not a full browser automation or authenticated application test. Client-rendered content, post-interaction requests and some runtime behaviour may not be visible.
- A passing check is not a legal opinion, security audit, accessibility certification or guarantee of compliance.
- Suggested file rewrites are deterministic templates; they do not overwrite the uploaded source. Review and test every suggestion before deploying it.
- Guest workspaces are a launch-stage account model. Clearing browser cookies creates a new workspace. Authentication, account recovery and cross-device access can be added later.
- Free access does not mean unlimited infrastructure capacity. Hosting, database and network providers may impose operational limits; protect the service against abuse without introducing paid feature tiers or per-use credits.
