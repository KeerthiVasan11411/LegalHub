# Security and privacy

Do not commit `.env.local`, Apps Script credentials, spreadsheet IDs, deployment URLs, Turnstile secrets or client data. Public frontend variables are not secret. Use private Script Properties and restricted spreadsheet access. Audit staged files, asset metadata and Git author email before publishing. Rotate any accidentally exposed secret; deleting a commit does not erase existing copies.

Production uses server-side CAPTCHA verification, action/hostname checks, honeypot, rate limits and locking. These are not complete denial-of-service protection; Apps Script quotas and notification failures remain possible. Demo mode is not a security boundary and must not be used for real appointments. Report security issues privately to the repository owner without including client information.
