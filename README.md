# LegalHub — Appointment Management System

A bilingual legal-office appointment website and serverless booking backend. This portfolio edition is a fictional demonstration, not an operating law office or legal advice service.

## Quick start

Install Node.js 22.12+ (or a newer supported LTS version) and npm.

```sh
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. Use fictional details only. Demo mode is the default; no Google or Cloudflare credentials are needed. Bookings reserve slots temporarily in memory, reset on reload, and never send emails or write to Google Sheets. The simulation does not reproduce multi-user concurrency or office approval.

## Features and architecture

- React/Vite frontend with English/Tamil content, responsive calendar and progressive booking form.
- Google Apps Script REST-style API with validation, script locking, duplicate detection and pending holds.
- Private Google Sheets storage with month-wise appointment tabs and configurable office hours.
- Manual status changes, expiry automation and queued email notifications.
- Cloudflare Turnstile server-side verification, honeypot and rate limits in production.

```mermaid
flowchart TD
  UI[React website] --> MODE{App mode}
  MODE -->|demo| LOCAL[In-memory demo API]
  MODE -->|production| GAS[Apps Script web app]
  GAS --> SHEET[Private Google Sheets]
  GAS --> MAIL[MailApp notifications]
  GAS --> CAPTCHA[Turnstile Siteverify]
```

## Developer setup

See [integration guide](docs/INTEGRATION.md), [API reference](docs/API.md) and [architecture](docs/ARCHITECTURE.md). Copy `frontend/.env.example` to `frontend/.env.local` only for your own configuration. Production requires `VITE_APP_MODE=production`, your deployed Apps Script URL and your public Turnstile site key. Never put the secret key in Vite variables.

## Tests

From the repository root:

```sh
node frontend/test-demo.mjs
node test_security.cjs
node test_failure_recovery.cjs
node test_final_security.cjs
cd frontend
npm ci
npm run build
```

The four Node scripts contain 68 assertions covering demo behavior and mocked security/failure recovery. They do not certify live service integration. See the integration guide for manual checks.

## Privacy and reuse

No live credentials or appointment database are intended to be included. Keep private configuration and real client data outside version control. Replace fictional office content with authorized content before production use. External fonts may be requested by the browser. See [SECURITY.md](SECURITY.md). No open-source license has been selected; obtain the owner's permission before reuse or redistribution. Asset publication rights must be confirmed separately.
