# Managed identity protocol — OTP, MFA, sessions, and revocation

WorkOS AuthKit staging is the first functional trial. Run the Supabase profile only if EU regional residence is binding or the Product Owner requests the comparator. The provider authenticates; the application still owns customer/reservation links, owner allowlist, traveler grants, field/object authorization, and audit.

## Access and synthetic identities

WorkOS minimum scope: one isolated staging environment, server API key/client ID, Magic Auth/email verification, session list/revoke, TOTP/passkey enrollment where available, email change, events/webhooks, user list/export/delete, and dashboard read access. Do not enable production or add billing details.

Supabase minimum scope: one disposable EU-region project, publishable client key for browser flow, separately protected server/admin access only when needed for synthetic user cleanup, Auth/session/audit configuration read, and project deletion ownership. The readiness preflight intentionally rejects service-role keys because they must never be passed into the browser or routine test command.

Use only `@example.com` identities from the fixture family. WorkOS API-created Magic Auth may expose a staging code without sending mail; if any flow would send email, confirm the provider's reserved-domain suppression or use a team-controlled synthetic inbox. Never send a sign-in, invite, or recovery message to a real person.

```sh
node scripts/preflight.mjs identity-workos --offline
node scripts/preflight.mjs identity-supabase --offline

# After secret-manager injection and dashboard inspection:
node scripts/preflight.mjs identity-workos
# or
node scripts/preflight.mjs identity-supabase
```

Expected preflight output is `ready: true` with no key, client ID, project URL, or email value.

## Customer OTP and enumeration

1. Create/identify one synthetic eligible customer, one closed synthetic customer, and one address with no account. Record only opaque subject IDs.
2. Through the application boundary, start OTP for known, unknown, closed, malformed, and throttled addresses. Capture status/body length and timing distribution without saving codes or addresses.
3. Exercise correct code, wrong attempts to the documented limit, expiry, replay, resend/supersession, per-address and per-IP throttling, duplicate callback, and provider outage.
4. Confirm the application start response does not disclose account state. Provider-specific differences remain server telemetry only.
5. Confirm no verified customer/reservation link is created from an unverified email alone.

Expected result: short-lived single-use proof, generic public failure, bounded abuse, one session after success, and no raw OTP in logs/audit/evidence.

## Browser session and customer isolation

1. Inspect the real `Set-Cookie` headers: host-only `Secure`, `HttpOnly`, `Path=/`, intended `SameSite`, bounded lifetime, rotation after sign-in/privilege change, and no bearer token in localStorage/sessionStorage/IndexedDB/URL.
2. Exercise CSRF Origin/Fetch-Metadata/token controls for unsafe methods and `Cache-Control: no-store` on authenticated/sensitive pages.
3. Create two sessions for customer A and one for customer B. Customer A lists only their minimized device/session metadata and revokes one session.
4. Measure revocation rejection on normal and sensitive endpoints; test expiry/browser restart/sign-out-everywhere.
5. Attempt cross-customer reservation, document, request, welcome, and download references. Return the common concealed not-found result and record a redacted security event.
6. Use only the app-owned exact-subject traveler grant fixture. Provider organization/application invitations must not grant reservation access.

## Owner MFA and fresh authentication

1. Bind the sole synthetic owner subject through an explicit allowlist; prove a customer cannot self-promote.
2. Enroll TOTP and passkey where available. Never record QR/TOTP secret or backup code. Record factor type/status only.
3. Test owner session with no MFA, stale MFA, stolen/replayed session, and fresh MFA. High-impact actions require the server-observed MFA assurance plus `auth_time` no older than five minutes.
4. Exercise factor loss/recovery and email change. Email remains unchanged until verified; collision is generic; apply the approved session-review/revocation policy.
5. Verify reauthentication/session/user events, duplicates/order/retry, provider audit retention, user export, user deletion, and data-location/transfer evidence.

Expected result: no high-impact action from customer, `aal1`, or stale `aal2`; a fresh owner proof succeeds once and creates a correlated local audit record without secrets.

## Cleanup

Revoke every synthetic session, remove MFA/passkeys through the documented recovery path, delete synthetic users and webhook/event endpoints, export the test subject inventory, and revoke/rotate API keys. For Supabase, delete the disposable project only after export/evidence and only when the human confirms no other workload exists. Record provider retention/deletion lag rather than claiming immediate erasure.

Cleanup failure means all synthetic subjects/sessions are disabled, the application remains fail-closed, and provider support/remediation is assigned. Production tenant/user migration is never part of this protocol.
