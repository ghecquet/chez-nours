# M1 walking skeleton — QA plan, slice 1

Date: 2026-10-29  
Owner: QA  
Scope: `home → account login → local OTP sink → own synthetic reservation → logout`  
Authority: `requirements.md`, `prd.md`, `plan.md`, `entry-decision.md`, approved `design/high-fidelity-v3/`, and `walking-skeleton/design-plan.md`

## 1. Acceptance boundary

This plan validates only the first human-authorized, synthetic, non-production M1 slice. A pass means the bounded journey is demonstrable on one recorded revision with its local/disposable seams honestly labeled. It does not close M0, approve the self-hosted identity architecture, accept the complete M1 skeleton, authorize production implementation, or prove production security, email, recovery, content, accessibility, browser support, or readiness.

Trace: `CON-003`, `CON-008`–`CON-009`, `CON-016`–`CON-017`, `JRN-001`, `JRN-005`, `FUN-002`–`FUN-003`, `FUN-008`–`FUN-010`, `FUN-029`–`FUN-032`, `NFR-001`–`NFR-003`, `NFR-007`, `NFR-009`, `NFR-011`, `NFR-014`, `EDG-008`, `RSK-004`, `RSK-007`–`RSK-008`, `RSK-011`, `ACC-003`, `ACC-006`–`ACC-007`, `ACC-009`, `ACC-011`.

The accepted design baseline is “La maison en lumière”: bundled Cormorant Garamond/Jost, white-led canvas, restrained identity color, dominant explicitly labeled media requirement, squared editorial geometry, one opacity/transform media effect, and complete reduced-motion suppression. Fixture dates, totals, content, and neutral media must remain visibly synthetic or missing.

## 2. Environment and evidence classes

| Environment | Required evidence | Claims it cannot support |
|---|---|---|
| Deterministic unit/contract | Locale-key completeness, route/state reducers, error mapping, formatting, secret pattern checks | Browser semantics, HTTP security, layout, production behavior |
| Local HTTP integration | Actual loopback server, database/session adapter, API status/body/headers, CSRF/origin, IDOR, logout/revocation, production refusal | Secure-cookie/TLS boundary, public-preview security, production identity/email |
| Local browser at desktop and 320 px | Full visual journey, keyboard/focus, live status/error behavior, storage/network inspection, reduced motion, responsive layout | Full browser/device/AT matrix or WCAG 2.2 AA acceptance |
| Static/source inspection | Noindex, dependency/outbound-call inventory, fixture labeling, bundled assets, forbidden claims, committed-state scan | Runtime absence of leaks without execution |

Synthetic `example.com` identities and the approved non-bookable fixture are mandatory. No real guest, recipient, reservation, property secret, payment, channel connection, production credential, public deployment, or production landing-page mutation may be used.

Record revision/status, Node/browser versions, commands, test count, viewport, locale, reduced-motion setting, synthetic subject/reservation IDs, timestamps, and evidence paths. Never capture the OTP, session cookie, CSRF token, sink capability, pepper, or MFA seed in screenshots or the QA report.

## 3. Severity and stop policy

- **Critical:** cross-customer reservation exposure; reusable credential in URL/Web Storage/logs/committed fixture; test sink or bypass reachable in production mode; real recipient/provider/data access; client-only authorization; logout leaves protected reservation accessible.
- **High:** core journey unusable in any required locale or keyboard-only/320 px mode; account enumeration; unsafe request succeeds without required request-forgery checks; production refusal fails; critical locale silently falls back; misleading real-property/payment/availability claim; missing noindex/private labeling; unresolved High security or accessibility defect.
- **Medium:** material but recoverable comprehension, focus, responsive, localization, design-trace, or evidence-labeling defect outside the core path.
- **Low:** cosmetic or minor wording inconsistency with no hidden critical effect.

Any Critical/High stops slice acceptance. Medium/Low require Product Owner disposition, owner, and target date. Any live dependency, production mutation, real data/recipient, exposed credential, or unbounded expansion stops testing and is escalated immediately.

## 4. Automated acceptance matrix

| ID | Test and expected evidence | Primary trace |
|---|---|---|
| `S1-AUT-001` | Documented syntax/build/test command runs from a clean local state without undeclared setup; synthetic seed is deterministic; generated secret/state paths are ignored | `NFR-011`, `ACC-011` |
| `S1-AUT-002` | Runtime binds loopback only and rejects `NODE_ENV=production`, production auth mode, non-loopback bind, missing sink capability, and any production-enable attempt for the local sink | `CON-016`, `NFR-011`, `NFR-014` |
| `S1-AUT-003` | HTML is `noindex,nofollow`; non-production/synthetic/local-delivery labels are visible; static assets are local; runtime network inventory has no unexplained external/provider request | `FUN-003`, `FUN-010`, `NFR-011`, `ACC-009` |
| `S1-AUT-004` | Known, unknown, closed, throttled start requests have the same public accepted projection; wrong/expired/replayed/exhausted proof uses one stable generic code; sink access needs an unguessable local capability and permits only synthetic addresses | `FUN-030`, `EDG-008`, `RSK-004` |
| `S1-AUT-005` | Correct OTP creates a server session; authenticated response is `no-store`; session cookie is host-only and `HttpOnly` for explicit loopback mode; no credential appears in API JSON except the CSRF token at its intended same-origin boundary | `FUN-030`–`FUN-031`, `NFR-007`, `NFR-014` |
| `S1-AUT-006` | Unsafe routes reject absent/mismatched Origin, cross-site Fetch Metadata, and absent/wrong CSRF after authentication; safe requests do not mutate state | `NFR-007`, `RSK-004` |
| `S1-AUT-007` | Customer A receives only its relationship-scoped reservation; customer B's and absent IDs have indistinguishable status/body; direct navigation after logout returns unauthenticated and no protected representation | `FUN-032`, `ACC-003`, `RSK-004` |
| `S1-AUT-008` | Logout revokes the server session, clears the cookie, and old-cookie replay/refresh/backed API access fails on the next request | `FUN-031`, `ACC-003` |
| `S1-AUT-009` | Locale inventory proves every visible home/login/code/error/reservation/logout/status string and accessible name exists in FR/EN/ES; no raw key/undefined/empty critical value; switching locale preserves route and only safe state | `CON-003`, `FUN-008`–`FUN-009`, `RSK-011` |
| `S1-AUT-010` | Browser journey covers home → login → sink reveal → verification → own reservation → logout in each locale; negative browser checks cover wrong proof, foreign/absent reservation, direct protected route, and refresh after logout | `JRN-005`, `FUN-030`–`FUN-032`, `ACC-003` |
| `S1-AUT-011` | Source/build/log/HTTP scans find no OTP, session token, cookie, CSRF token, sink key, pepper, MFA seed, production secret, real email, or unsupported property/access fact outside explicitly intended runtime boundaries | `NFR-014`, `RSK-008`, `ACC-007` |
| `S1-AUT-012` | HTML/DOM checks cover landmark/headings/labels, unique IDs, button/link names, live status/error associations, input autocomplete, reduced-motion rule, and 320 px horizontal-overflow guard | `NFR-001`–`NFR-002`, `ACC-006` |

Developer-owned checks are necessary but not sufficient. QA independently reruns the documented commands and inspects their exclusions, assertions, fixtures, and result counts.

## 5. Manual browser acceptance

### `S1-MAN-001` — happy path and honest design trace

At desktop width, complete the full French journey, then sample English and Spanish. Confirm approved fonts/tokens/media hierarchy, clear account entry, developer-only sink labeling, explicit synthetic reservation label, no unsupported factual/availability/payment claim, and preserved orientation after errors/logout. Verify reload and browser Back after logout cannot redisplay usable protected content.

### `S1-MAN-002` — keyboard and focus

With keyboard only:

1. use the skip link and verify focus lands on main content;
2. reach account entry, locale controls, email submit, OTP input, resend/reveal, reservation, and logout in a logical order without trap;
3. confirm every focused control has a visible indicator not dependent on color alone;
4. submit empty/invalid email and wrong OTP and confirm focus or programmatic context moves to the error/control predictably;
5. after OTP start, confirm focus moves to the OTP input; after successful login/logout/route change, confirm focus moves to the new screen heading or main region;
6. paste six digits into the single OTP control and verify `autocomplete="one-time-code"`, numeric input semantics, and no forced per-digit interaction.

### `S1-MAN-003` — status/error semantics

Using DOM/accessibility inspection and, if available in the approved matrix, one screen-reader spot check, confirm busy, code-sent, code-revealed, generic error, reservation-loaded, and logout states are announced once with useful text. Errors must be associated with their fields and must not reveal account existence or precise expiry/throttle state.

### `S1-MAN-004` — 320 px and zoom/reflow

At a 320 CSS-pixel viewport, run FR/EN/ES home → login → OTP → reservation → logout. Confirm no page-level horizontal scrolling, clipping, overlap, unreachable control, truncated warning, tiny target, or text hidden by fixed UI. Media precedes supporting copy; forms are one column; reservation reads as a folio. Spot-check 200% zoom at desktop width. Capture screenshots without credentials.

### `S1-MAN-005` — reduced motion and browser storage/network

With `prefers-reduced-motion: reduce`, confirm the hero media animation stops and no task depends on motion. Inspect Local Storage, Session Storage, IndexedDB, cookies, URL, referrer policy, console, and network payloads: session must be HttpOnly (therefore unreadable to script); OTP/sink key/CSRF/session credentials must not enter Web Storage, URLs, referrers, console, analytics, screenshots, or asset bundles. The intended local sink response and same-origin CSRF response are treated as sensitive and must remain `no-store`.

## 6. Design, localization, and content review

- Verify local Cormorant Garamond/Jost resources load, the white/off-white canvas and restrained Walnut/Aged Brass/Wine accents match the approved baseline, and only one opacity/transform hero effect exists.
- All missing real photography/facts remain visibly labeled; neutral media is not described as the duplex. Dates, totals, reservation ID, and customer are labeled synthetic/local and non-bookable.
- French is the controlled source. For this slice, EN/ES must be complete and human-review status must remain honest. There is no silent fallback, runtime machine translation, or route reset on switching locale.
- Compare expansion at 320 px, especially Spanish headings/actions, and verify dates/currency use the active locale while stay dates retain `Europe/Paris` semantics.
- Named reviewers/glossary remain a full-M1/publishable-content gate; complete executable strings do not by themselves close `QAF-008` or `ACC-009`.

## 7. Required handoff evidence and verdicts

Frontend and Backend handoffs must provide exact commands/counts, implemented route/API contract, fixture inventory, locale inventory, browser-test output, environment guards, outbound dependencies, known gaps, and explicit mock/disposable labels. QA will record code revision/status and issue one of:

- **Pass for M1 slice 1:** every slice gate passes; later M0/M1/production gates remain explicit.
- **Conditional / blocked:** useful evidence exists, but a required slice gate is missing or failed.
- **Reject:** the slice violates its authorization boundary or needs material redesign.

The QA report must separately list passed evidence, failed/missing slice evidence, and legitimately deferred complete-M1/production work. Passing slice 1 does not authorize the next increment; Lead Developer and Product Owner must review it first.
