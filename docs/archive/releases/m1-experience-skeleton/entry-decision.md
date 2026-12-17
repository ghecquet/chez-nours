# M1 bounded entry decision

Date: 2026-10-29
Decision: **Human authorized START of the bounded executable walking skeleton**
State effect: M1 moves from `proposed` to `active-bounded`
Owners: Product Owner / Lead Developer
Authority: latest human decision, `requirements.md`, `prd.md`, approved `design/high-fidelity-v3/`, and the architecture decision set

## Decision

The human authorized the team to begin the executable M1 walking skeleton before the remaining M0 provider/control-plane evidence is complete. This is an explicit sequencing exception to `plan.md`'s normal “starts only after M0 exit” dependency. It authorizes only synthetic, non-production skeleton work within the boundaries below.

It does **not**:

- mark M0 or any open M0 spike complete;
- accept the local identity spike findings or waive ADR-004/change-record criteria;
- approve a production architecture, provider, subscription, contract or material spend;
- permit production implementation, deployment, credentials or data;
- permit real payments, messages, guest identities, access instructions or live channel mutations;
- approve the full M1 skeleton, usability, QA evidence or production implementation after M1.

The existing temporary production landing page remains untouched. The later M1 `awaiting-human-feedback` gate and explicit human approval before production implementation remain mandatory under `CON-016` and `DEP-008`.

## Entry rationale

The human has already approved the customer journey and the round-3 “La maison en lumière” visual baseline. The approved high-fidelity prototype is honest about missing photography/content and clearly non-productive. A narrow executable slice can now validate browser routing, visual integration, local identity seams and authorization without waiting for unrelated Stripe, channel-manager or managed recovery evidence.

This overlap is useful only if gaps remain explicit. The local identity implementation currently has a Lead Developer verdict of **not ready for M0 identity acceptance**. Its provider-neutral contract and narrow OTP/session/authorization behavior may seed the skeleton, but the code must remain visibly disposable and must not be promoted wholesale as production authentication.

## First demonstrable slice

Build one browser journey using synthetic data only:

```text
home → account login → local OTP sink → authenticated reservation → logout
```

### Required behavior

1. **Home:** render the approved v3 visual language—locally bundled Cormorant Garamond/Jost, white-led canvas, restrained Chez Nours identity color, dominant labeled media requirement and reduced-motion behavior. Use no invented property claim or real guest/property data.
2. **Account entry:** a clear “Mon compte / My account / Mi cuenta” route presents a passwordless email-code flow. The form uses stable server codes and complete French, English and Spanish UI copy; no account-existence signal appears.
3. **Local OTP sink:** start OTP through the self-hosted adapter and deliver only to a local, non-delivering, synthetic `example.com` sink. The sink is visibly marked developer-only, capability-protected, excluded from ordinary customer navigation, and impossible to enable in production mode. No OTP enters logs, analytics, URLs, screenshots or committed fixtures.
4. **Verification:** correct code creates a server-validated local session; wrong, expired, replayed and throttled codes return generic accessible states. The slice preserves the accepted adapter boundary even where the implementation remains disposable.
5. **Authenticated reservation:** the synthetic customer sees only the linked synthetic reservation. A foreign and absent reservation produce the same safe not-found projection. Do not include a legal invoice, real welcome secret, real modification/refund, or unsupported traveler capability.
6. **Logout:** logout is CSRF-protected, revokes the server session, clears the cookie and makes the reservation inaccessible on the next request and browser back/refresh path.
7. **Environment labeling:** every screen shows that this is a private M1 skeleton with synthetic data and local email delivery. Authenticated responses are `no-store`; the preview is `noindex` and cannot access production providers/secrets.

### Synthetic fixture

Use a single clearly synthetic customer such as `camille.chez-nours@example.com` and a future-dated, non-bookable reservation fixture. Dates, party size and totals are review fixtures, not availability, price or contractual claims. Keep the immutable internal customer ID independent of email.

## Explicit gaps after the first slice

Completion of this slice will **not** prove:

- verified email change, customer recovery or historical reservation claim;
- owner TOTP enrollment/recovery/factor replacement or high-impact owner operations;
- traveler grants, invitations, welcome release/revocation or document authorization;
- sealed durable email outbox, Internet SMTP, bounce/complaint handling or authenticated domains;
- production HTTPS/proxy/secret management, key rotation, distributed abuse controls or global revocation;
- channel freshness/propagation, production-candidate recovery, Stripe Checkout/webhooks/refunds, jobs runtime or provider SLAs;
- real content, photography, reviewed translations, legal/accounting rules or production privacy/retention acceptance;
- full M1 performance, browser/device/assistive-technology, `BEF-005`, `BEF-006` or end-to-end booking evidence.

These gaps stay visible in UI labels, test reports and handoff. No “complete account,” “secure production login,” “live reservation,” or similar claim is permitted.

## Technical boundaries

- Use the normative `/api/v1` intent and provider-neutral authentication adapter from `docs/architecture/domain-contract-outline.md` and ADR-004; do not extend the obsolete traveler-token contract.
- Keep one deployable modular skeleton. Do not create an identity microservice.
- The browser depends on stable response/error codes, never localized server prose or a client-only identity state.
- Authorization remains server-side relationship-scoped. UI hiding does not authorize.
- Any reuse from `spikes/m0/identity-local/` must be selective and traceable. Reuse state-machine tests, immutable UUIDs, relationship-scoped query semantics and negative cases; do not copy the custom TOTP/crypto, insecure local cookie exception or process-local sink into a production path.
- Local HTTP may be used only for an explicitly labeled loopback developer run. Any shared/private preview must use HTTPS and the real `__Host-cn_session` boundary. No preview may silently downgrade to `cn_session`.
- No external provider call belongs in a database transaction. No test sink or bypass may be reachable when production mode/configuration is selected.
- The approved high-fidelity prototype remains a design reference, not the application codebase or a source of approved facts/translations.

## First-slice validation gate

The first slice is demonstrable only when all rows pass on one recorded revision:

| Gate | Required evidence | Stop result |
|---|---|---|
| Build and deterministic run | Documented install/start/test commands; clean local state; reproducible synthetic seed | Stop on undeclared manual setup, nondeterminism or committed generated secrets/state |
| Environment isolation | Loopback or access-controlled HTTPS preview; noindex; production mode/test-sink fail closed; outbound network inventory shows no real provider | Stop on production access, public indexing, uncontrolled recipient or unexplained network call |
| Happy path | Browser home → account → OTP sink → verify → own reservation → logout; refresh after logout denied | Stop on client-only session, non-revoked logout or fabricated live claim |
| OTP negative path | Unknown/closed start has identical public response; wrong/expired/replayed/throttled code is generic; OTP absent from logs/URL/storage | Stop on enumeration, credential leakage or reusable code |
| Authorization | Foreign and missing reservation are indistinguishable; direct object navigation after logout denied | Stop on any cross-customer or stale-session access; Critical under `QAF-012` |
| Cookie/CSRF/cache | Server session; HttpOnly cookie; shared preview uses `Secure` `__Host-`; unsafe requests require Origin/Fetch-Metadata/CSRF; authenticated responses `no-store` | Stop on Web Storage token, unsafe request success or cached protected response |
| Trilingual experience | Complete FR/EN/ES strings and preserved route/safe state for home/login/code/error/reservation/logout | Stop on silent critical fallback or runtime machine translation |
| Accessibility/responsive | Keyboard path, visible focus, labels/errors/status announcement, OTP paste/autofill, reduced motion and 320 px reflow | Stop on unusable core path or critical/high accessibility defect |
| Design trace | Approved v3 typography/color/media hierarchy used without inventing photography/facts | Stop on misleading property content or an unrecorded design-direction change |
| Automated checks | Unit/domain, contract, HTTP integration, browser happy/negative, IDOR, CSRF, locale completeness and secret/log scan | Stop on failing check or excluded required negative case |
| Evidence labeling | README/report lists simulated/local seams and every open gate above | Stop on any production-readiness implication |

The known identity technical-review findings remain open unless directly repaired and re-reviewed. A passing first-slice demo does not convert those findings into passes.

## Stop gates during implementation

Stop the branch and return to the Lead Developer/Product Owner if any of the following occurs:

- work requires a purchase, vendor contract, production credential/data, deployment, real email, real payment or live channel mutation;
- the temporary production landing page or production DNS/hosting would change;
- the slice cannot remain synthetic, private/noindex and isolated from real recipients/providers;
- a Critical/High security, privacy, authorization, accessibility or data-integrity defect has no bounded repair;
- a test-only bypass, OTP sink or local cookie could be enabled in production configuration;
- a request expands into Stripe, channel, owner MFA, welcome secrets, legal invoices or other broader M1 scope before this slice is stable;
- a material requirement/design/architecture change is needed rather than an implementation choice;
- secrets or personal data are exposed in repository, logs, screenshots, browser storage or evidence.

Stopping does not revoke the M1 authorization; it requires explicit disposition before continuing the affected work.

## Relation to remaining M0 work

M0 channel, datastore/recovery, Stripe and revised local identity acceptance work continue in parallel under their existing authority. This entry decision does not reorder their acceptance or lower `QAF-002`, `QAF-003`, `QAF-007`, `QAF-009`, `QAF-010`, security or recovery targets.

The first slice intentionally avoids dependencies on channel propagation, a production-candidate recovery control plane and Stripe. Later skeleton increments may use contract-faithful simulators only when visibly labeled and when the M1 plan permits them. Provider-backed seams remain required before their affected acceptance gates.

## Handoff and sequencing

1. **Lead Developer:** freeze the first-slice contract, fixtures, mock/register and replacement gates; assign bounded frontend/backend ownership; review integration and admit only passing work to QA.
2. **Frontend Developer:** implement the approved v3 home/account/reservation/logout browser surface with complete FR/EN/ES and accessible states.
3. **Backend Developer:** expose the local auth/session/reservation boundary using synthetic persistence, preserve server authorization, environment guards and redaction, and avoid copying rejected spike shortcuts.
4. **QA:** approve the first-slice test cases before implementation completes; execute the gate table, severity-classify findings and retain evidence by environment class.
5. **Product Owner:** review the executable slice for journey clarity and honesty; acceptance of this slice does not expand scope.
6. After the first-slice review, Lead Developer proposes the next bounded slice from the full M1 plan. Do not silently jump to the complete booking/Stripe/channel path.

## M1 exit remains unchanged

M1 may enter `awaiting-human-feedback` only after the complete skeleton, negative cases, performance/browser/AT evidence, `BEF-005`, `BEF-006`, QA traceability, Lead technical readiness and Product Owner usability acceptance satisfy `plan.md`. The human must then separately authorize or reject production implementation.

Current authorization is to **start and demonstrate the bounded skeleton**, not to finish M1 by assertion and not to build production.
