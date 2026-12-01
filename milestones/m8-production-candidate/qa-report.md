# M8 staging QA report

Date: 2026-11-05

## Passed

- PostgreSQL configuration-only database created and migrated on the isolated VM.
- Runtime health reports `configurationSource: postgresql`.
- Configuration backup/restore rehearsal passed.
- Public Cloudflare Tunnel health check passed.
- Beds24 availability returned `providerState: fresh`.
- Merged Beds24 quote returned a provider amount and `STAGING_BEDS24_STRIPE_TEST`.
- Backend regression: **20/20 passed**.
- Production safeguards remain active: Stripe Test mode and disposable Beds24 property only.

## Remaining M8 gate

The legacy application services still use SQLite for transient authentication and the existing demo/webhook implementation. The PostgreSQL configuration repository is active; a later cutover slice must remove those operational SQLite dependencies before M8 can be closed as a full PostgreSQL runtime migration.

Production remains `NO-GO`.
