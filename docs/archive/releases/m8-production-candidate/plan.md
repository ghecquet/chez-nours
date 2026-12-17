# M8 — production-candidate environment

State: `staging production-candidate boundary complete; production NO-GO`

## Scope

Prepare a production-like staging environment without enabling production booking:

- isolated KVM VM on the owner's local server;
- PostgreSQL-backed application runtime;
- public HTTPS/reverse-proxy path for `cheznours.com` staging;
- Stripe sandbox and Beds24 staging property/room;
- migration, backup/PITR, monitoring and rollback evidence.

## Current infrastructure

- Host: `cheznours` (Ubuntu 26.04, KVM available).
- VM: `chez-nours-staging`, Ubuntu 24.04 cloud image, 4 vCPU, 8 GiB RAM, 60 GiB qcow2 overlay.
- VM network: user-mode NAT; host forwards `127.0.0.1:2222` to SSH, `:8080` to HTTP and `:8443` to HTTPS.
- Database: PostgreSQL 16, database `chez_nours_staging`, role `chez_nours_app`, listening on VM loopback only.
- Application source deployed without `.env.local` or runtime secrets.

## Exit decision

The staging production-candidate boundary is complete: persistent site configuration is in PostgreSQL, operational booking data is owned by Beds24, payment state is owned by Stripe Test, public staging and recovery checks pass, and production remains `NO-GO`.

The historical SQLite application components are ephemeral transition compatibility only and are not a persistent source of truth. A future hardening milestone may remove those compatibility modules entirely.
