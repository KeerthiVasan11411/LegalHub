# Independent production integration

## Google Sheets and Apps Script

1. Create a new private spreadsheet in your own Google account. Copy its ID from the URL between `/d/` and `/edit`. Do not share the sheet publicly.
2. Create a standalone Apps Script project at https://script.google.com/. Copy each `.gs` file from `backend/` into its corresponding script file. Enable manifest display in project settings and copy `appsscript.json`. Set timezone to Asia/Kolkata.
3. Under Project Settings > Script Properties add `LH_DB_ID` (your spreadsheet ID) and `LH_EMAIL` (your office notification email). Do not edit these values into source files.
4. Run `configureDatabase`, authorize access, then run `initializeDatabase` and `verifyDatabase`. Use a new empty spreadsheet; do not run initialization on an existing database without a backup and review.
5. Run `initializeSettingsEngine`, `verifySettingsEngine`, `initializeHybridEmailEngine`, and `verifyAppointmentAutomation`. Expect five handlers: handleSettingsEdit, checkSettingsScheduled, handleAppointmentEdit, appointmentMaintenance, emailQueueWorker.
6. Review Office_Settings: slot duration, booking horizon, expiry, same-day policy, working hours and holidays. Monthly sheets are created when bookings arrive. Keep hidden metadata intact.

## Email

MailApp sends from the account authorizing the script/triggers, subject to Google quotas. LH_EMAIL is the office recipient, not a custom SMTP sender. Approval occurs in the sheet Status dropdown, not via email. Test acknowledgement, office notification and confirmation using authorized test recipients. Inspect permanent failures using `inspectFailedNotifications`. Retries are bounded and exactly-once delivery is not guaranteed.

## Cloudflare Turnstile

Create a Managed widget in your own Cloudflare account. Allow localhost for development and your exact production hostname for deployment. Set `TURNSTILE_SECRET_KEY` and `TURNSTILE_HOSTNAMES` (comma-separated hostnames, no scheme or path) in Apps Script Script Properties. Keep the secret server-side. Copy only the public site key to the frontend. The expected action is `book`. Remove development hostnames when no longer needed.

## Deploy API and configure frontend

Deploy > New deployment > Web app. Execute as the authorized owner; access Anyone (if allowed by account policy). The public API is not the spreadsheet. Keep the spreadsheet private. Copy the `/exec` URL. For later updates edit the deployment and select a new version.

Copy `.env.example` to `.env.local` inside frontend and set:

```dotenv
VITE_APP_MODE=production
VITE_APPOINTMENT_API=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
VITE_TURNSTILE_SITE_KEY=YOUR_PUBLIC_SITE_KEY
```

Restart Vite after editing. All VITE variables are public in the browser bundle. Missing production configuration does not switch the app to demo automatically.

## Verify before deployment

Run Apps Script tests `testAvailabilityEngine`, `testBookingEngine`, `testStatusEngine`, `testHybridEmailEngine`, `testSecurityEngine`, `testApiEngine`. The API test requires initialized settings. Check health and availability endpoints, submit an authorized test booking, verify sheet row and email, reject or cancel and verify slot release. Test simultaneous bookings, invalid CAPTCHA, language switching, mobile layout and production build. Never use actual client records for testing.

## Hosting

For Cloudflare Pages, use frontend as root, `npm run build` as build command and `dist` as output directory. Set the three public environment variables for production; omit them for a standalone demo. Configure Turnstile hostnames in both services. Review privacy notices, legal advertising restrictions, content accuracy, accessibility and security before real launch. The supplied noindex setting is intentional for preview and is not access control.
