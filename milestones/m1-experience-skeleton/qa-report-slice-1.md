# M1 walking skeleton — QA report, slice 1

Date: 2026-10-29  
QA owner: QA  
Scope: `home → account login → local OTP sink → own synthetic reservation → logout`  
Verdict: **Pass for M1 slice 1 after browser automation; broader M1 and production gates remain open**

## 1. Decision

The current working tree demonstrates the bounded journey and risky seams successfully. The combined suite now passes 18/18, including a real Chromium test against a fresh temporary database and controllable service clock. Manual Chrome exploration also passed the explicit local-demo journey without cross-customer access, stale access after successful logout, locale loss, 320 px horizontal overflow, browser-storage credentials, or console errors.

The previous automated-browser blocker is closed for this scoped slice. Browser checks cover happy paths in all three locales, generic wrong proof, deterministic expiry, resend supersession, replay after successful use, attempt exhaustion, throttled starts, cross-customer and absent reservations, and logout. Logout-failure and redaction findings remain closed for their scoped evidence boundaries. This pass does not close the full M1, M0 identity or production gates.

## Initial focused retest addendum — 2026-10-29

The initial focused retest command passed **17/17** before browser E2E was added: six backend integration checks and eleven frontend contract/unit checks. The final run below supersedes that count.

- `S1-QA-002` is **closed for this slice**. A non-401 logout failure now preserves the authenticated account screen, reservation and CSRF state, presents explicit FR/EN/ES “sign-out not confirmed” recovery copy, and restores focus to the logout control. Only a confirmed success or authoritative 401 clears local authenticated state. The independent state diagnostic returned `screen=account`, `csrfPreserved=true`, `reservationPreserved=true`, and `LOGOUT_UNCONFIRMED`.
- `S1-QA-003` is **closed for the scoped local evidence boundary**. The added integration test generates wrong-OTP, bad-capability, bad-session, delivered-OTP, CSRF, session-token, email and demo-capability sentinels; it checks public error bodies, captured console output, observed URLs, ordinary HTML and non-delivery success bodies, while explicitly allowing credentials only in the intended local delivery, CSRF response and HttpOnly Set-Cookie boundaries. This does not become production log/secret-manager or browser-bundle acceptance.
- `S1-QA-005` is also resolved: `README.md` now documents `npm test` as canonical and labels `check:backend` as a targeted non-substitute.

At that point `S1-QA-001` remained open. The subsequent browser suite and retest below supersede that interim disposition.

This verdict does not close M0, the self-hosted identity findings, complete M1, `BEF-005`, `BEF-006`, `ACC-003`, `ACC-006`, `ACC-007`, or `ACC-009`; it does not authorize the next slice or production implementation.

## 2. Environment and executed evidence

Environment: macOS, Node 22.14.0 for the recorded suites, Chrome local loopback session, synthetic `example.com` identities and reservation only. Browser checks used ordinary `/` plus the explicit `/?local-demo=1` developer route. No real recipient, provider, payment, channel, property secret, production credential, or production deployment was used.

| Evidence | Result | Notes |
|---|---|---|
| `cd walking-skeleton && npm run check:backend` | Pass: 6/6 | Syntax plus real ephemeral-loopback HTTP integration |
| `cd walking-skeleton && npm test` | Pass: 18/18 | Six backend integration, eleven frontend contract/unit, one Chromium E2E journey |
| `cd walking-skeleton && npm run test:browser` | Pass: 1 browser journey | Fresh temporary SQLite, controllable service clock, Chromium |
| Frontend contract/unit tests | Pass: 11/11 within combined suite | Static semantics, visual assets, locale parity/strict lookup, state, logout failure, format, client and fixture contracts |
| Production refusal | Pass | `NODE_ENV=production node server/main.mjs` exits before binding; non-loopback refusal is automated |
| Ordinary/demo capability separation | Pass after repair | Ordinary `/` contains no capability and keeps demo tools unavailable; only explicit `/?local-demo=1` injects the runtime-random local capability |
| Chrome happy path | Pass for local slice | Home → account → generic OTP start → visibly local reveal → verify → owned reservation → logout |
| Successful logout/back behavior | Pass | Server logout cleared/revoked the session; browser Back resolved to sign-in and did not redisplay protected reservation |
| FR/EN/ES | Pass for current executable catalog | 68 non-empty keys per locale with exact parity; strict lookup; locale switching preserved authenticated route and reformatted dates/EUR; repaired titles and brand accessible names were independently retested |
| Keyboard/focus spot checks | Pass for tested path | Skip link focused first and moved focus to main; account entry focused email; OTP transition/reveal focused OTP; wrong proof retained focus with `aria-invalid`; account/logout route changes focused main |
| 320 px reflow | Pass for tested Chrome path | FR/EN/ES account and OTP-error states had `scrollWidth === innerWidth === 320`; Spanish home/auth/account visual inspection showed no clipping or unreachable core control |
| Browser storage/log inspection | Pass for sampled run | Local Storage and Session Storage empty; no browser warning/error captured; credentials were absent from URL. HttpOnly session remained unreadable to script |
| Static outbound/secret inspection | Pass with limitation | Local fonts/assets only, CSP `connect-src 'self'`, no external URL or Web Storage use in client source, ignored runtime secrets mode `0600` inside mode `0700` directory |

The browser OTP itself was viewed only through the intended explicit local tool and was not copied into this report or a screenshot.

## 3. Passed slice behavior

- The approved “La maison en lumière” direction is traceable: bundled Cormorant Garamond/Jost, white-led layout, restrained identity accents, dominant neutral media requirement, one opacity/transform animation, reduced-motion CSS, and honest synthetic/missing-media labels (`FUN-002`–`FUN-003`, `ACC-009`).
- Public copy does not claim live availability, payment, real message delivery, legal invoices, access instructions, or actual property photography. Reservation dates, amount, identity, and boundary are visibly synthetic/local.
- OTP start is generic for tested known/unknown inputs; the correct proof creates a server session; a wrong proof renders the same accessible generic error without account disclosure (`FUN-030`, `EDG-008`).
- Relationship-scoped SQL returned the owned fixture while foreign and absent reservations had the same 404 projection. Direct access with the revoked cookie after successful logout returned 401 (`FUN-032`, `RSK-004`).
- Unsafe calls reject missing/wrong Origin, cross-site Fetch Metadata, and absent CSRF after authentication. Authenticated/API/HTML shell responses are `no-store`; the local cookie is `HttpOnly` and is explicitly labeled as a loopback-only HTTP exception (`NFR-007`, `NFR-014`).
- Runtime rejects production and non-loopback operation; ordinary navigation receives no sink capability; explicit demo mode remains synthetic and local (`NFR-011`).
- FR/EN/ES current-slice copy, visible labels, accessible names, document titles, errors, reservation formatting, and logout state are complete in the executable catalog. Missing-key lookup fails rather than silently falling back (`CON-003`, `FUN-008`–`FUN-009`, `RSK-011`).
- The sampled Chrome path supports skip navigation, explicit labels/descriptions, single-field OTP paste/autofill semantics, visible focus CSS, polite status/error regions, one-column 320 px forms, and no page-level overflow (`NFR-001`–`NFR-002`).

## 4. Blocking and retested findings

### `S1-QA-001` — Closed — automated browser journey and OTP negative suite

Trace: `FUN-030`–`FUN-032`, `NFR-001`–`NFR-002`, `NFR-007`, `EDG-008`, `RSK-004`, `ACC-003`, slice gate `S1-AUT-010`.

`npm test` now launches Chromium against isolated temporary databases and a controllable service clock. It covers FR/EN/ES happy paths, wrong proof, deterministic expiry, resend supersession, replay denial, attempt exhaustion, generic throttling, cross-customer/absent reservation concealment, and logout.

Retest: `npm test` passes 18/18, including the Chromium suite. `npm run test:browser` runs the browser portion by itself. The test records no OTP in logs or artifacts.

### `S1-QA-002` — Closed in focused retest (was High)

Trace: `FUN-031`, `NFR-007`, `RSK-004`, `ACC-003`, entry decision logout/stop gates.

The repaired branch distinguishes authoritative 401 from an indeterminate non-401 failure (`public/app.js:287-313`). A non-401 result uses `LOGOUT_FAILED`, preserves the account/reservation/CSRF state, shows the trilingual unconfirmed-sign-out recovery message, and returns focus to the logout button. Success still clears state, and 401 safely moves to sign-in.

Retest evidence: canonical 18/18 suite plus the Chromium happy/logout paths passed. The unconfirmed network-failure path remains covered by state/source diagnostics rather than browser network injection.

### `S1-QA-003` — Closed for local slice evidence (was High evidence gap)

Trace: `NFR-007`, `NFR-014`, `RSK-008`, `ACC-007`, slice gate `S1-AUT-011`.

The new backend integration check uses generated sentinels across public failures and authenticated success. It captures console output, URLs, ordinary HTML, error bodies and non-delivery success bodies, and it verifies credentials occur only at the explicitly intended local delivery, CSRF response and HttpOnly Set-Cookie boundaries.

Retest evidence: the sentinel test passed inside the canonical 17/17 run, and source inspection confirmed failure messages expose only shortened sentinel prefixes if an assertion fails. Database/audit breadth, centralized production logs, browser bundles and secret-manager behavior remain later security gates, not claims of this closure.

## 5. Non-blocking findings requiring disposition

### `S1-QA-004` — Medium — API paths do not follow the required `/api/v1` intent

Trace: entry decision technical boundary, architecture contract governance.

The browser/server use `/auth/*`, `/reservations/*`, `/account/*`, and `/__test/*` rather than the normative `/api/v1` boundary (`public/app.js:1-7`, `server/app.mjs:10-11`). This does not break the local journey, but it creates avoidable contract drift before subsequent slices.

Required action: Lead Developer either align this disposable skeleton now or record an explicit replacement/mapping decision with tests before admitting another slice.

### `S1-QA-005` — Closed in focused retest (was Medium)

Trace: entry decision build/deterministic-run and evidence-labeling gates.

`README.md` now documents `npm test` as the canonical combined command and explicitly states that `npm run check:backend` is a targeted non-substitute. The recorded canonical result is 17/17.

The real-browser command is now part of the canonical test suite under `S1-QA-001`.

### `S1-QA-006` — Low — 320 px locale targets are narrower than the intended 44 px target

Trace: `NFR-001`–`NFR-002`, approved responsive intent.

At the mobile breakpoint, locale buttons override their minimum width to 40 px (`public/styles.css:165-170`), although their height remains at least 44 px and they were usable in the sampled run. Restore a 44-by-44 minimum target or record accessibility rationale and verify spacing/target size.

## 6. Missing and deferred evidence

No additional High finding remains for slice 1. The cross-browser and assistive-technology matrix remains part of the full M1 gate.

Legitimately deferred beyond this slice:

- full current/previous Safari, Chrome, Firefox, Edge, iOS Safari, and Android Chrome matrix;
- the dated full assistive-technology matrix and WCAG 2.2 AA acceptance; this report contains keyboard/semantic spot evidence, not a screen-reader conformance result;
- production-like HTTPS and `__Host-` cookie proof, real SMTP/durable sealed outbox, distributed abuse/revocation, production secrets, monitoring, privacy/security review, recovery, and operational rehearsal;
- real rights-cleared photography/facts and named human-reviewed French/English/Spanish publication content;
- complete M1 discovery/availability/quote/hold/Stripe/payment/document/welcome/owner/channel path, performance budgets, `BEF-005`, and `BEF-006`.

Static reduced-motion rules passed, but no independent forced-reduced-motion runtime capture was retained for this executable build. Ordinary-4G/performance acceptance remains part of the complete M1 evidence, not proven here.

## 7. Handoff and next action

Slice 1 passes the scoped QA gate. The API prefix drift (`S1-QA-004`) should be aligned to `/api/v1` before the next API increment; the mobile target finding (`S1-QA-006`) was corrected to 44 × 44 px.

This pass accepts only slice 1. M0 identity findings, complete M1 gates, `BEF-005`, `BEF-006`, privacy/security review and production readiness remain open.
