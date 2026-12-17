# M0 external-provider readiness package

Status: credential-free validation ready; external execution still requires human account access and any applicable spend/restore authorization.

This directory makes the four open M0 provider gates immediately executable as controlled evidence exercises once the human supplies disposable test access. It does not create accounts, install tools, accept provider terms, purchase plans, deploy code, charge cards, send real-user messages, touch production data, or mutate live OTA inventory.

The package traces to `FUN-011`–`FUN-014`, `FUN-022`–`FUN-031`, `FUN-058`, `NFR-005`–`NFR-015`, `EDG-001`–`EDG-010`, `RSK-001`–`RSK-005`, `RSK-009`–`RSK-010`, and PRD `QAF-002`/`QAF-003`.

## Credential-free validation

Requires Node 22 or later and downloads nothing:

```sh
cd spikes/m0/provider-readiness
npm run check
node scripts/preflight.mjs --offline
node scripts/validate-evidence.mjs fixtures/evidence-template.json
```

Expected output:

```text
provider-readiness validation: PASS
profiles: 7; synthetic fixture: cn-m0-synthetic-001; secrets printed: 0
```

`preflight.mjs` never calls a provider. With `--offline` it prints only required environment-variable **names**. With a profile it validates environment safety and returns a redacted JSON result. Missing input or any detectable live/production condition exits `2`.

Example after environment-managed Stripe test credentials are available:

```sh
CN_EXTERNAL_EXECUTION=YES \
STRIPE_ACCOUNT_MODE=test \
STRIPE_TEST_ACCOUNT_CONFIRMED=YES \
STRIPE_RETURN_BASE_URL=http://127.0.0.1:4242 \
node scripts/preflight.mjs stripe
```

The secret variables named by the offline output must be injected by the shell/secret manager; never paste them into a command, file, screenshot, issue, or evidence artifact.

## Safety model

- Default behavior is offline validation. No script makes a network request or mutation.
- Every account-backed profile requires `CN_EXTERNAL_EXECUTION=YES` plus provider-specific confirmation flags.
- Stripe accepts only `sk_test_`/`rk_test_` credentials and loopback or reserved `.invalid` return hosts.
- Channel profiles require the documented API hostname, a provider-issued synthetic property, explicit trial/commercial authorization, and confirmation that no live OTA connection is attached.
- WorkOS requires a staging `sk_test_` key and `example.com`; Supabase permits only a publishable key, never a service-role key.
- Remote D1 requires a `chez-nours-m0-*` database and separate restore authorization. Managed PostgreSQL requires a remote database ending `_m0_spike`, TLS, billing authorization, and restore authorization.
- Evidence validation rejects credential-looking strings and credential-bearing PostgreSQL URLs.
- Provider object IDs may be recorded only as redacted/opaque references. Raw tokens, headers, emails outside `example.com`, private calendar URLs, webhook payload PII, and database URLs are prohibited.

These checks reduce accidental misuse but cannot prove an account is non-production. Before any external command, the human operator must inspect the provider dashboard, confirm the account/project/property is disposable and synthetic, and record that confirmation in the evidence checklist.

## Package map

- `fixtures/synthetic-scenario.json`: one provider-neutral property/stay/customer/payment/command fixture.
- `fixtures/evidence-template.json`: redacted evidence envelope; copy outside the fixture before filling.
- `config/profiles.json`: required environment-variable names per provider profile.
- `scripts/preflight.mjs`: fail-closed, no-network environment guard.
- `scripts/validate-evidence.mjs`: evidence schema and secret-leak guard.
- `scripts/validate.mjs`: credential-free self-test, including rejection of live Stripe keys.
- `protocols/channel.md`: Smoobu/Beds24 block → propagation → cancel → reconciliation trial.
- `protocols/stripe.md`: official test-mode Checkout/webhook/refund/reconciliation trial.
- `protocols/identity.md`: OTP/MFA/session/revocation trial for WorkOS, with Supabase comparison route.
- `protocols/datastore.md`: remote D1 and managed PostgreSQL PITR/restore/reconciliation trial.
- `evidence-checklist.md`: common capture, cleanup, and exit checklist.

## Account scopes and operator inputs

| Gate | Minimum disposable access | Inputs supplied after sign-in | Explicitly prohibited |
|---|---|---|---|
| Smoobu/Beds24 | One trial/test account and provider-issued synthetic property; API read/write for availability and blocked reservations; cancellation; reconciliation/export; webhook/event configuration if supported | API base, scoped token, synthetic property ID, exact plan/API entitlement, approved trial or spend state, optional authorized OTA test connections | Existing Chez Nours property/listing, guest scope unless separately justified, live Airbnb/Booking inventory, annual commitment |
| Stripe | Existing Stripe **test-mode** account; restricted test key where possible; test webhook endpoint/CLI secret; Checkout Session/PaymentIntent/refund read-write; event read/resend | Test keys through secret manager, loopback receiver, Stripe CLI/official SDK version, API version, enabled euro test methods | Any live key, live mode, real card, production endpoint, raw card data |
| Identity | WorkOS staging API key/client ID, or disposable Supabase EU test project with publishable client key; synthetic identities and session/MFA administration | Test/staging IDs, synthetic `example.com` identities, no-real-message confirmation, provider region/retention settings | Production tenant, real guest/owner address, provider invitation as reservation authorization, browser-stored admin secret |
| Datastore | Disposable D1 database plus scoped token, and disposable managed PostgreSQL database/restore control-plane role | Candidate region/plan, database IDs/names, isolated connection secret, retention settings, restore authorization, billing authorization | Production account/database, broad account-admin token where narrower scope exists, in-place destructive restore when clone restore exists |

## Execution order

1. Run `npm run check` and the chosen profile's offline preflight.
2. Human confirms account, plan, region, test isolation, allowed mutations, cleanup owner, and commercial authorization.
3. Inject secrets through an environment-managed mechanism and run the profile preflight. Save only its redacted JSON output.
4. Copy `fixtures/evidence-template.json` to an ignored or separately approved evidence location and follow the matching protocol.
5. Stop immediately on an ambiguous environment, unexpected real identifier/PII, production banner, missing scope, unpriced operation, or cleanup failure.
6. Validate redacted evidence, complete `evidence-checklist.md`, and reconcile all created objects before considering an exit criterion passed.

## Ready versus blocked

Ready now: deterministic fixture, safety gates, exact scope/input checklist, account-backed protocols, redacted evidence schema/validator, cleanup criteria, expected results, and a credential-free validation command.

Still requires human action: sign-in/account creation, acceptance of provider terms, API enablement, any paid plan, disposable property/channel mapping, Stripe CLI/SDK installation and test credentials, identity staging project, remote D1 database, managed PostgreSQL service, destructive restore authorization, and any vendor support contact. None is implied or performed here.
