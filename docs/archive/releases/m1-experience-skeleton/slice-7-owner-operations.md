# M1 slice 7 — owner operations overview

This increment adds a local, read-only operations view for the allowlisted owner. Owner access uses the dedicated `owner.chez-nours.localhost` host; sign-in uses a separate password step followed by a TOTP elevation. The guest host rejects owner-only routes, and guest email OTP cannot be used as an owner fallback. The page shows a synthetic confirmed reservation, active and expired holds, a stale-channel state, and an exception alert. It intentionally includes no guest identity/contact details, financial data, or mutation controls.

The new `GET /api/v1/owner/operations` projection checks the owner allowlist, owner role, and AAL2 assurance on the server. Unauthorized access is concealed as not found. The page itself is not treated as an authorization boundary. A local-only helper generates the disposable TOTP code from the ignored runtime secret file; it does not reveal the seed or create an MFA bypass.

The local demo opens at `http://owner.chez-nours.localhost:4392/?local-demo=1`. Use `owner.chez-nours@example.com`. Run `npm run demo:owner-password` and `npm run demo:owner-totp` in a second terminal from `walking-skeleton/` to read the disposable local credentials, then submit them in sequence. Passwords are stored in the fixture database as salted scrypt hashes. No production identity, monitoring, channel, booking, or payment service is connected.

Syntax checks and `git diff --check` pass. Automated/browser tests and independent QA were not run for this increment; no slice acceptance or M1 acceptance is claimed. Production password lifecycle, reviewed MFA controls, real operational projections, and all M0/production gates remain open.
