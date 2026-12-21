# ReguPulse

**ReguPulse is free and open source.** It is a website and codebase review workbench for accessibility, privacy, security and general software quality.

- **Website review:** inspect a public URL for accessibility, privacy, security and page-quality signals.
- **Whole-project inspection:** select a ZIP archive, a project folder or individual source files. Review source patterns, project configuration, dependency manifests and GitHub Actions workflows.
- **Private source review:** ZIP and folder inspection runs in the user's browser. Source files are not sent to ReguPulse servers.
- **Actionable reports:** line-level evidence, severity, impact, recommended changes, verification steps, Markdown and JSON exports.
- **No commercial gates:** no pricing page, paid tiers, subscriptions, credits, checkout, API keys or feature paywalls.

ReguPulse is released under the MIT License.

## Free forever means

All product features are available without payment. Hosted availability still depends on real infrastructure capacity, network/provider policies and reasonable abuse-prevention safeguards. We will not add paid feature tiers or per-scan credits.

## Project inspection

The browser-based inspector supports HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, Java, Go, Rust, PHP, Ruby, shell, SQL, XML, SVG, YAML, TOML, INI, GraphQL and common project configuration files.

- ZIP upload: standard ZIP archives, up to 30 MB of uncompressed supported text files.
- Folder or individual-file selection: up to 500 files.
- Per-file limit: 2 MB.
- Excluded generated/vendor folders: `node_modules`, `.git`, `.next`, `.vercel`, `dist`, `build`, `coverage`, `vendor` and common caches.
- The ZIP reader rejects encrypted archives, path traversal entries and unsupported compression methods.
- Source code is read and inspected locally in the browser; it is not uploaded, saved to Firebase or sent to an AI provider.
- The checks are deterministic static heuristics. They do not execute submitted code, install dependencies, resolve live vulnerability databases or prove the absence of issues.

## Local development

Requirements: Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Optional Firebase report storage

Firebase is used only for optional website-scan history, monitored website records and guest workspace scoping. It is not required for local project inspection. If Firebase is not configured, website reports use local browser storage.

1. Create a Firebase project and enable Cloud Firestore.
2. Create a server service-account credential.
3. Add `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` to `.env.local` and the hosting environment.
4. Deploy `firestore.rules` and `firestore.indexes.json` with Firebase CLI.

Never put a service-account private key in a `NEXT_PUBLIC_` variable or commit it to Git.

## Vercel deployment

Connect this repository as a Next.js project. Use `npm install` and `npm run build`. Firebase environment variables are optional and only needed for cloud report history and monitored-site storage. Configure `CRON_SECRET` only if scheduled monitoring is enabled.

## Review boundaries

- A website scan reviews one public page snapshot and response headers. It does not crawl every route, authenticate, simulate all interactions or perform a penetration test.
- A codebase scan is static analysis. It does not compile or run the submitted project, install packages, inspect runtime behaviour or query a live CVE database.
- Findings are potential issues and must be confirmed in context. A clean report is not proof of security, accessibility, legal compliance or production readiness.
- ReguPulse is not legal advice, a formal accessibility certification or a substitute for manual testing and professional security review.
