# M0 local authentication evidence

Disposable, loopback-only evidence for the self-hosted direction in ADR-004. It is not production code and is deliberately isolated from `app/` and `backend/`. It uses Node 22 built-ins, including `node:sqlite`, and has no package, network, email, or external-account dependency.

## What this proves

The executable covers the local control surface for `FUN-029`–`FUN-031`, the reservation authorization slice of `FUN-034`–`FUN-035`, owner step-up from `FUN-058`, and security risks/tests in `NFR-007`, `NFR-014`, `EDG-008`, and `RSK-004`:

- normalized email OTP start always returns the same generic response; only active synthetic users receive a code in the capability-protected local sink;
- six-digit codes use OS randomness and are stored only as a peppered HMAC bound to a challenge; they expire, are single-use, are superseded by a newer code, have bounded attempts, and have persistent per-email/per-IP request throttles;
- wrong-code accounting is serialized in a database transaction, caps durably at `max_attempts`, and makes the maximum wrong attempt terminal; a synchronized two-connection worker test exercises the ceiling;
- an injected local mail-adapter exception is contained behind the same generic HTTP 202/body used for active, unknown, and closed addresses, while a redacted `otp.delivery_failed` audit event gives local operator evidence without email, code, or exception text;
- customer identity is a random immutable UUID, independent of email; reservation queries are customer-scoped and foreign/missing IDs have the same 404 projection;
- opaque random session and CSRF credentials are stored only as SHA-256 digests, rotate on request and MFA elevation, have idle/absolute expiry, and can be listed, revoked, or logged out;
- unsafe cookie-authenticated requests require exact Origin, safe Fetch Metadata, and a CSRF token; all responses are `no-store`;
- the production cookie serializer emits host-only `__Host-cn_session; Secure; HttpOnly; SameSite=Lax; Path=/`. This HTTP-only spike uses the explicit local exception `cn_session` without `Secure` because loopback has no TLS;
- the sole owner is independently allowlisted, needs first-factor OTP plus encrypted-at-rest TOTP, cannot replay a TOTP step, and needs AAL2 proof no older than five minutes for high-impact actions;
- security events are redacted and database triggers make audit rows append-only; cleanup removes expired evidence.

## Run and inspect

Requirements: Node `>=22.14`. The `node:sqlite` experimental warning in Node 22 is expected.

```sh
cd booking/services/identity
npm run check
npm run check:self-hosted
npm run demo
```

`npm run demo` starts a loopback server, uses only `example.com` fixtures, completes OTP login, reads an authorized reservation, logs out, and prints no OTP/session/CSRF/secret. State and randomly generated local secrets live under ignored `.tmp/` with restrictive file modes.

`npm run check:self-hosted` is an honest alias for this **partial scoped suite**. Its banner explicitly says that M0 identity closure and production readiness remain open; it does not implement or claim the broader M0 exit contract.

For manual exploration:

```sh
npm start
npm run mail -- camille.chez-nours@example.com
npm run owner-code
```

The last two commands intentionally reveal a synthetic local OTP or owner test code to the invoking terminal. Use them only for this disposable environment; they never send a message. Every unsafe HTTP request must include `Origin: http://127.0.0.1:4387`; authenticated unsafe requests also need the CSRF token returned by verification. The server rejects production mode and any non-loopback bind.

## Layout

- `migrations/001_initial.sql`: persistent identity, challenge, rate, session, reservation fixture, allowlist, and immutable audit schema.
- `src/service.mjs`: authentication and authorization policy.
- `src/server.mjs`: local HTTP/BFF boundary.
- `src/mail-sink.mjs`: process-local non-delivering sink.
- `fixtures/seed.json`: synthetic `example.com` identities and reservations.
- `test/`: deterministic service and real loopback HTTP tests.
- `THREAT-MODEL.md`: trust boundaries, mitigations, and explicit production gaps.

## Current result

`npm run check` and the partial `npm run check:self-hosted` pass 17/17 test-runner items on Node 22.14.0. Five tests exercise a real loopback HTTP listener; a restricted runner must permit binding `127.0.0.1`. The regression includes injected delivery failure for active/unknown/closed addresses and a synchronized two-connection wrong-attempt ceiling test.

This repair closes the reproduced `IDL-QA-001` adapter-exception oracle in the present HTTP boundary and the capped-attempt defect from `IDL-QA-005`. It does **not** close either finding's wider M0 evidence demands: observable timing distributions, global/verification abuse controls, cooldowns, durable sealed outbox/retry/restart behavior, and multi-process/distributed operation remain absent.

This evidence does **not** close M0 or production identity readiness. It proves a narrow local implementation can enforce the selected contracts. It does not prove Internet delivery, horizontally consistent throttling/revocation, recovery, operational resilience, privacy compliance, or qualified security review.
