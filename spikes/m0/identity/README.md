# M0-SPK-04 — managed identity/session feasibility

Status: **local contract proven; managed-provider exit evidence incomplete**

Evidence date: 2026-10-29

Scope: disposable feasibility evidence only; no production code, account creation, deployment, real messages, or live personal data.

## Decision summary

Shortlist **WorkOS AuthKit** for the first managed-provider sandbox and retain **Supabase Auth** as the EU-region/control alternative. Do not select either until the sandbox script below passes. Clerk remains a credible UX alternative, but its US-only hosting and JavaScript-readable one-minute application session token are material disadvantages for this project. The application—not the identity provider—must own reservation links, traveler grants, owner role, object/action authorization, welcome release, and the durable domain audit trail (`FUN-029`–`FUN-035`, `FUN-053`, `FUN-058`, `NFR-007`–`NFR-009`, `NFR-014`–`NFR-015`, `EDG-008`–`EDG-010`, `RSK-004`, `RSK-008`).

WorkOS is the leading functional candidate because its primary documentation currently covers six-digit single-use email codes with a ten-minute lifetime, TOTP MFA and passkeys, `auth_time`/`max_age` reauthentication, active-session listing/revocation, sealed or secure-cookie sessions, verified email changes, authentication events, staging isolation, and public pricing. Its public material does **not** establish selectable EU data residency, and its invitation acceptance rules are too broad for reservation-scoped traveler authorization. Those two boundaries remain application/contract concerns and vendor questions.

M0-SPK-04 is **not closed**. No WorkOS, Supabase, or Clerk account or credential was available, so there is no sandbox evidence of non-enumeration, actual OTP replay/expiry, owner enrollment/recovery, cookie flags, revocation latency, webhook delivery, export/deletion, or provider failure behavior. Documentation is not execution evidence.

## Evidence boundary

### Proven locally

`src/identity-contract.mjs` is an executable, provider-neutral policy model. It is deliberately in-memory and exposes fixture hooks; it is not a reusable auth service. The tests prove the intended adapter/application contract:

- OTP start responses are indistinguishable for known, unknown, and locally rate-limited addresses;
- codes are short-lived, attempt-limited, and single-use; replay and expiry fail generically;
- opaque sessions are server-validated, listable, individually revocable, and expiry is fail-closed;
- reservation lookup conceals cross-customer object existence;
- a traveler sees only itinerary and released welcome content, never billing or mutation controls, and grant revocation takes effect on the next authorization check;
- high-impact owner actions require owner role, `aal2`, and authentication no older than five minutes;
- email is unchanged until a fresh-session verification code is confirmed;
- owner-assisted historical reservation claims require fresh `aal2`, unexpired subject-bound proof, an allowlisted reason code, a currently unlinked reservation, and indistinguishable accepted output;
- audit events have correlation IDs and exclude raw email, OTP, and session token values.

### Not proven locally

The harness does not prove provider cryptography, hosted UI accessibility, cookie implementation, provider throttling, bot protection, email delivery, dashboard controls, MFA recovery, event signatures/order, deletion, data location, support, SLA, or production price. It also does not replace application database constraints or endpoint-level IDOR tests.

### Local capability and credential check

Presence-only inspection found Node and npm installed; `supabase`, `workos`, and `clerk` CLIs absent. No workspace `.env` file and no environment-variable names beginning `WORKOS_`, `CLERK_`, `SUPABASE_`, `AUTH0_`, `STYTCH_`, `COGNITO_`, or `AWS_` were found. Values were never read or printed. Provider sandbox execution is therefore blocked by missing accounts/credentials, not recorded as a pass.

## Provider comparison

“Documented” means a current primary source was found; “sandbox” means execution is still required.

| Concern | WorkOS AuthKit | Supabase Auth | Clerk | Disposition |
|---|---|---|---|---|
| Customer email OTP | Six-digit, one-time code, 10-minute expiry; hosted or API UI ([Magic Auth](https://workos.com/docs/authkit/magic-auth)) | Email OTP/magic link; configurable 6–10 digits and expiry; prevent implicit signup with `shouldCreateUser: false` ([passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless), [CLI config](https://supabase.com/docs/guides/local-development/cli/config)) | Six-digit email code, 10-minute expiry, 30-second resend cooldown ([sign-in options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options)) | All documented; sandbox non-enumeration and replay. |
| Abuse/non-enumeration | Per-email, IP, and challenge limits are public ([rate limits](https://workos.com/docs/reference/rate-limits)); response equivalence not established | IP/user token buckets and CAPTCHA documented ([rate limits](https://supabase.com/docs/guides/auth/rate-limits), [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha)); response equivalence not established | Brute-force/basic protections included; advanced rate rules Business ([pricing](https://clerk.com/pricing)); response equivalence not established | Adapter must normalize application response and telemetry; sandbox required. |
| Owner MFA | Hosted TOTP can be required; passkey counts as both factors when user verification is present ([MFA](https://workos.com/docs/authkit/mfa), [passkeys](https://workos.com/docs/authkit/passkeys/passkey-configuration/multi-factor-auth)) | TOTP/phone produce `aal2`; enforcement remains app/RLS work ([MFA](https://supabase.com/docs/guides/auth/auth-mfa)) | TOTP/SMS/backup-code MFA and passkeys on Pro; reverification can silently downgrade if a second factor is unavailable ([pricing](https://clerk.com/pricing), [reverification](https://clerk.com/docs/guides/secure/reverification)) | WorkOS lead. Provision exactly one owner; assert enrolled MFA before role activation. Never trust UI gating. |
| Fresh authentication | `auth_time` is not advanced by refresh; `max_age` forces an active challenge ([reauthentication](https://workos.com/docs/authkit/reauthentication)) | `aal` establishes MFA but current docs reviewed here do not provide an equivalent first-class `max_age` contract | 1–10 minute reverification window and app-specific checks; downgrade caveat | WorkOS strongest documented fit; sandbox owner step-up and returned claims. |
| Secure browser session | Access token in secure cookie; refresh token in secure HttpOnly cookie/backend; sealed-session helpers available ([sessions](https://workos.com/docs/authkit/sessions), [session helpers](https://workos.com/docs/reference/authkit/session-helpers)) | JWT/rotating refresh-token model; SSR integration must construct a per-request server client; app must choose cookie pattern ([sessions](https://supabase.com/docs/guides/auth/sessions)) | Source `__client` is HttpOnly, but app-domain `__session` is intentionally JavaScript-readable and lasts 60 seconds ([architecture](https://clerk.com/docs/guides/how-clerk-works/overview)) | Prefer BFF and `__Host-` HttpOnly cookie; no bearer credential in Web Storage. WorkOS lead. |
| Session list/revoke | Active-session list/revoke API and dashboard documented ([API](https://workos.com/docs/reference/authkit/session), [sessions](https://workos.com/docs/authkit/sessions)) | Sessions exist in `auth.sessions`; sign-out/revocation can lag until JWT expiry unless sensitive requests check `session_id` against the session row ([sessions](https://supabase.com/docs/guides/auth/sessions)) | Backend list/revoke plus device tracking documented ([API](https://clerk.com/docs/reference/backend-api), [pricing](https://clerk.com/pricing)) | Sandbox exact revocation latency and customer-safe metadata. |
| Email change/recovery | New email is code-verified; existing sessions remain active and must be explicitly reviewed/revoked ([email changes](https://workos.com/docs/authkit/email-changes)) | Update/recovery primitives exist, but a project-specific verified email-change and passwordless recovery sequence still needs proof | Sensitive profile actions support reverification | WorkOS lead, with app-triggered session review/revoke. Owner-assisted old-booking claim stays application-owned. |
| Traveler invitation | Provider invitations are unsuitable: app-wide invitations may be accepted by any email, and organization invitations for corporate domains may be accepted by another address on that domain ([invitations](https://workos.com/docs/authkit/invitations)) | No reservation authorization primitive assessed | Organization invitations are not a reservation capability | Use an app-owned, hashed, expiring, single-use reservation grant bound to the exact verified subject/email; provider only authenticates. |
| Audit/events | Authentication and session events via Events API/webhooks; separate Audit Logs product is organization-scoped and priced separately ([events](https://workos.com/docs/events), [pricing](https://workos.com/pricing)) | Auth audit logs are marked beta in current configuration docs ([configuration](https://supabase.com/docs/guides/auth/general-configuration)); platform logs have plan retention | Application logs retain 1/7/30 days on Hobby/Pro/Business; Admin Logs start on Business ([pricing](https://clerk.com/pricing)) | Persist normalized security/domain audit locally; provider events are supporting evidence, not sole audit record. |
| Testability | Free staging, isolated from production; `example.com` mail is not delivered; no staging-to-production promotion ([environments](https://workos.com/docs/authkit/environments)) | Full local Auth + Mailpit; hosted test mail is highly limited ([test flows](https://supabase.com/docs/guides/auth/testing-auth-flows)) | Test addresses never send and use code `424242`; full paid features available in development ([test mode](https://clerk.com/docs/guides/development/testing/test-emails-and-phones), [pricing](https://clerk.com/pricing)) | Supabase strongest local determinism; WorkOS/Clerk easiest hosted test fixtures. |
| EU/data handling | DPA and SCCs cover transfers, but no selectable EU AuthKit residency was found in reviewed public docs ([DPA](https://workos.com/legal/data-processing-addendum)) | Exact EU regions including Paris/Frankfurt; core DB/Auth/Storage and backups stay selected region, with documented limited cross-region processing ([regions](https://supabase.com/docs/guides/platform/regions), [residency FAQ](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq)) | Explicitly US-hosted; no regional residency ([security](https://clerk.com/security)) | Supabase lead if EU residence becomes binding. Obtain WorkOS written data-flow/retention answer before selection. |
| Portability | Users pageable by API; migration tooling supports standard fields and external IDs ([users API](https://workos.com/docs/reference/authkit/user/list), [migration](https://workos.com/docs/migrate/other-services)); outbound factor/session export is not proven | Auth tables can be exported as CSV and product is open source ([user export](https://supabase.com/docs/guides/auth/managing-user-data)) | Dashboard CSV/API export, including documented hashed-password export ([migration](https://clerk.com/docs/guides/development/migrating/overview)) | Keep internal immutable customer UUID and provider-subject mapping. Prove exit export before architecture approval. |
| Public entry price | AuthKit free through 1M MAU; custom domain $99/month; production requires billing details; separate audit-log storage/stream charges ([pricing](https://workos.com/pricing), [environments](https://workos.com/docs/authkit/environments)) | Pro from $25/month incl. 100k MAU; custom SMTP/email provider and optional log drain extra ([pricing](https://supabase.com/pricing)) | Pro $20/month annual ($25 monthly), 50k retained users, MFA, 7-day app logs; Business $250/month annual for 30-day app/admin logs ([pricing](https://clerk.com/pricing)) | WorkOS has lowest identity fee at expected scale but likely $99 custom-domain cost; total cost needs email, logs, support, and operations. |

Auth0 was not advanced to the shortlist because its current Session Management API is advertised as Enterprise-only ([announcement](https://auth0.com/blog/introducing-session-management-api/)), conflicting with a core customer requirement and transparent small-property cost control. Revisit only if a written package removes that constraint.

## Normative adapter and application boundary

The eventual identity adapter must be versioned and expose only stable claims:

```text
startCustomerOtp(normalizedEmail, requestContext)
  -> generic accepted result (never account existence)
completeCustomerOtp(challenge, code, requestContext)
  -> verified provider subject + session, or one generic failure
authenticate(serverRequest)
  -> subject, sessionId, verifiedEmail, authTime, assurance, methods
listOwnSessions(subject) / revokeOwnSession(subject, sessionId)
beginVerifiedEmailChange(subject, newEmail) / confirmVerifiedEmailChange(...)
beginOwnerReauthentication(returnState, maxAge) / authenticateOwner(serverRequest)
consumeProviderEvent(providerEventId, signature, payload)
  -> idempotent normalized security event
```

Provider identity is not authorization. A local table maps an immutable internal customer ID to `(provider, provider_subject)`; confirmed bookings link only after verified-email proof and an idempotent reconciliation rule. Email is a mutable verified attribute, never the reservation foreign key. The one owner subject is configured explicitly and cannot be self-promoted. Every server endpoint loads the current domain relationship and applies actor/object/action/field policy.

Browser contract:

- same-origin BFF; `__Host-cn_session` cookie with `Secure`, `HttpOnly`, `Path=/`, no `Domain`, and `SameSite=Lax` (use `Strict` only after Stripe/auth return testing);
- opaque local session ID or provider-sealed session in the cookie; no access/refresh token in `localStorage`, `sessionStorage`, IndexedDB, URL, analytics, or logs;
- rotate at authentication/privilege change, bounded absolute and idle lifetime, `Cache-Control: no-store` on authenticated/sensitive responses;
- Origin/Fetch-Metadata checks and a CSRF token for unsafe cookie-authenticated methods; authorization on every request, including server rendering and downloads;
- session revocation checked server-side for high-impact/customer-sensitive requests; short access-token life alone is not sufficient evidence.

## Threat model and required controls

| Threat | Required control and observable result |
|---|---|
| Email/account enumeration | Identical status/body/timing envelope for known, unknown, closed, and throttled customer OTP starts; detailed reason only in rate-limited security telemetry. |
| OTP brute force, replay, delayed email | Short TTL, bounded attempts, per-address + per-IP limits, single consumption, later challenges supersede earlier ones, generic error, security event with no secret. |
| Session theft/fixation/CSRF | Host-only HttpOnly secure cookie, rotation, no Web Storage, CSRF defenses, server validation, explicit revoke, device list with minimized metadata. |
| IDOR between customers | Query by authorized relationship, not only supplied reservation ID; return a common not-found result; negative tests for reservations, documents, requests, welcome data, and downloads. |
| Forwarded traveler invitation | Random token stored only as hash, exact intended verified address/subject, reservation-scoped grant, expiry, single redemption, revoke, no billing/profile/payment/cancel/change permissions. |
| Welcome/access leakage | Separate release policy evaluated at request time; no secret in provider metadata/token, invite email, cache, analytics, or audit payload. |
| Owner session compromise | Explicit owner allowlist, mandatory enrolled TOTP/passkey, `aal2` plus server-checked `auth_time <= 5m` for high-impact actions, recovery runbook, alert and audit. |
| Mistyped/changed email or old booking claim | Never auto-link by unverified email; verify new/claimed address; fresh proof; owner assistance is non-enumerating, dual-evidence, reasoned, and audited. |
| Provider event loss/replay/order | Verify signature, persist provider event ID before effects, idempotent normalization, reconciliation polling, dead-letter/manual review, correlation to domain audit. |
| Provider outage/lock-in | Existing sessions follow an explicit fail policy; no unsafe local auth bypass; internal IDs and authorization remain local; scheduled export and tested migration runbook. |

## Reproducible commands and results

From this directory:

```sh
npm test
```

Result on 2026-10-29 with Node 22.14.0: **11 passed, 0 failed**. No packages were downloaded; the harness uses Node built-ins only.

Presence-only check used (prints names/presence, never values):

```sh
for tool in node npm supabase workos clerk; do
  if command -v "$tool" >/dev/null 2>&1; then echo "$tool: present"; else echo "$tool: absent"; fi
done
for prefix in WORKOS_ CLERK_ SUPABASE_ AUTH0_ STYTCH_ COGNITO_ AWS_; do
  if env | cut -d= -f1 | rg -q "^${prefix}"; then echo "$prefix credential-name: present"; else echo "$prefix credential-name: absent"; fi
done
```

## Required provider sandbox before decision

Run first against WorkOS staging using only reserved `example.com` identities and synthetic reservations; repeat decisive failures against Supabase local/hosted if EU residency is a hard constraint:

1. Capture exact HTTP status/body/timing for existing, unknown, closed, and throttled OTP starts; verify fixed-code/test delivery cannot exist in production.
2. Demonstrate correct code, wrong attempts, expiry, replay, resend/supersession, per-IP/per-email throttling, and duplicate callback behavior.
3. Inspect the real `Set-Cookie` headers, CSRF behavior, rotation, absolute/idle expiry, browser restart, and absence from Web Storage/URLs/logs.
4. Create two customer sessions; list only own minimized device metadata, revoke one and measure when every normal and sensitive endpoint rejects it.
5. Enroll the sole synthetic owner with TOTP and passkey where supported; prove `aal1`, stale `aal2`, stolen session, recovery, and fresh five-minute step-up boundaries.
6. Verify email change requires proof, does not auto-merge, handles collision generically, and triggers the chosen session-revocation policy.
7. Verify provider invitations are **not** used as reservation grants; exercise exact-subject local grant expiry/revoke/forwarding and released/locked welcome projections.
8. Verify event signatures, duplicates, reordering, retry, dashboard/API audit visibility, retention/export, user deletion, and a complete user/subject export.
9. Record EU data flow, subprocessors, retention/deletion, DPA, incident/SLA terms, production domain and email requirements, and a priced low/expected/high usage model in writing.
10. Run keyboard, screen-reader, autofill/paste, resend countdown, localized error, and recovery UX checks in French, English, and Spanish.

## Exit assessment and requested decision

| M0-SPK-04 exit item | Status |
|---|---|
| Non-enumerating OTP | Local policy passes; managed provider not executed. |
| Session visibility/revocation | Local policy passes; WorkOS/Clerk documented; provider latency/UI not executed. |
| Recovery/email change | Verified local email-change boundary passes; provider flow and owner recovery not executed. |
| Invite isolation | Local reservation projection/revoke passes; provider invitations explicitly rejected for this purpose. |
| Owner MFA/fresh auth | Local `aal2` + five-minute rule passes; WorkOS documented; enrollment/recovery not executed. |
| Audit hooks | Local redaction/correlation passes; provider signature/delivery/retention not executed. |
| Secure cookie/session | Normative contract recorded; real browser headers and CSRF not executed. |
| Provider/cost comparison | Current primary-source matrix complete enough to shortlist, not to purchase/select. |

**Exit criteria are not met.** Product Owner next action: approve a no-cost WorkOS staging sandbox (no production environment or billing) and confirm whether EU regional residency is a binding requirement. If it is binding, prioritize a disposable Supabase local + EU-hosted comparison instead. Any production billing details, custom domain, vendor contract, or recurring spend remains a separate human decision.
