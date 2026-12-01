# M8 data ownership target

The staging rewrite now follows ADR-003. The current PostgreSQL booking ledger is a transitional spike only and must not be enabled as the final runtime datastore.

Next implementation slices:

1. create a configuration-only PostgreSQL schema;
2. move the staging runtime configuration to that schema;
3. make Beds24 reads and writes authoritative for booking state;
4. make Stripe reconciliation provider-reference based;
5. remove operational booking/payment tables from the target schema;
6. validate deletion/export behavior and owner views without duplicating guest PII.

Production remains closed until the provider-owned booking flow and webhook recovery pass QA.
