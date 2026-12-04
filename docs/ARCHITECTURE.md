# Architecture and source guide

Frontend entry `main.jsx` mounts approvedMarkup.js and initializes appointments.js; styles.css defines the visual system. demoApi.js provides a local simulator. Production calls the Apps Script web app.

Backend modules: Config (constants and private configuration), Database (sheet access), Setup (sheet initialization), Settings and Validation (office rules), Availability (slot calculation), Appointments (input validation and locked booking), Status (state transitions), Email (notification queue), Triggers (scheduled processing), Security (CAPTCHA and rate limits), Utils (shared helpers), Main (API dispatch).

Office_Settings contains general settings, weekly hours and holidays. Monthly tabs expose S.No, Date, Time, Name, Phone, Email, Reason, Status; hidden columns retain appointment ID, end time, request/expiry timestamps, saved status, update timestamp and notification state. Pending holds expire at the earlier of configured expiry and appointment start. Confirmed appointments block overlapping slots. Rejected/cancelled requests release future slots. Terminal statuses are immutable. Office staff manage statuses through the spreadsheet.

Production uses script locks for shared booking state and private Script Properties for configuration and rate counters. Public availability contains only date, slot times and availability. Demo mode simulates slots without retaining submitted identity or reason in its booking store; it does not implement the full production state machine.
