# API reference

Base URL: your own Apps Script `/exec` deployment. Responses are JSON; check `ok` and `code`, not only HTTP status.

| Method | Query | Purpose |
|---|---|---|
| GET | action=health | Service health |
| GET | action=availability | IST dates and slots, no client data |
| POST | action=book | Submit a pending appointment |

POST uses JSON serialized as `text/plain;charset=UTF-8` to avoid unnecessary browser preflight. Fields: name, phone, email, reason, date (YYYY-MM-DD), start (HH:mm), consent (true), website (empty honeypot), turnstileToken (fresh verification token). Success returns ok, id, status, date, start, end, expiresAt. Errors include INVALID_INPUT, INVALID_BODY, CAPTCHA_REQUIRED, SECURITY_REJECTED, SECURITY_UNAVAILABLE, BOOKING_CONFLICT and BOOKING_UNCERTAIN. Do not blindly retry an uncertain booking. No public client lookup or status mutation endpoint is supplied.
