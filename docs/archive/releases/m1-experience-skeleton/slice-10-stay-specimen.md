# Slice 10 — Stay confirmation specimen

## Scope

Added a guest-account action for creating a synthetic stay-confirmation specimen for the linked synthetic reservation. The action follows the active French, English, or Spanish locale. The server renders from the stored reservation snapshot and persists one immutable artifact per reservation and locale, with a sequence, creation timestamp, and SHA-256 digest. Repeated creation in the same locale returns the stored artifact.

The guest can download the standalone HTML file or open it in an isolated browser tab for reading and printing. The document is semantic, keyboard/screen-reader friendly, self-contained, and uses print styling without scripts or external resources. Its scope is limited to synthetic reservation reference, stay dates, illustrative amount, and specimen metadata.

The page and artifact repeatedly identify it as a non-issued specimen. It is not an invoice, receipt, proof of a real booking, or proof of payment. No guest personal data is rendered. Creation and download require the signed-in primary customer to own the linked reservation; foreign and missing records are concealed with the same not-found response. Database triggers reject artifact updates and deletion.

## Evidence

- Design: `../../design/m1-stay-confirmation-specimen.md`
- Implementation: `../../walking-skeleton/server/app.mjs`, `../../walking-skeleton/public/app.js`, `../../walking-skeleton/public/index.html`, `../../walking-skeleton/public/styles.css`, `../../spikes/m0/identity-local/src/service.mjs`, and migration `../../spikes/m0/identity-local/migrations/004_stay_confirmation_specimens.sql`.
- Guest API contract and local boundaries: `../../walking-skeleton/README.md`.
- `node --check` passed for the guest app, server app, server entrypoint, and identity service. `git diff --check` passed.
- Automated and browser test suites were not run. Independent QA acceptance and M1 product acceptance remain open.

## Exit boundary

This slice creates only a local synthetic artifact. Stripe, live availability, real booking confirmation, and legal invoicing remain out of scope and gated by their respective evidence and approvals.
