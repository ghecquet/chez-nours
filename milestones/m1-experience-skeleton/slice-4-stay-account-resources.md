# M1 slice 4 — stay guide, arrival access, and document state

## Delivered for local experience review

- Expanded the authenticated reservation view with a trilingual general stay-guide entry, protected arrival-information state, and a specimen confirmation panel.
- The protected arrival state explains the normal 48-hour release window. No address, access code, or other sensitive arrival value exists in the fixture or is rendered.
- The expandable document specimen shows only the synthetic reservation reference, dates, and illustrative total. It is clearly marked as unissued and not an invoice.
- Kept the content within the existing authenticated reservation response boundary; the local reservation endpoint already conceals absent and other-customer reservations.

## Explicit boundaries

This is a synthetic, local-only account screen. It does not create or issue a financial document, calculate a release time, contain property-specific welcome facts, generate offline files, or send messages. The protected arrival panel demonstrates the locked state only; production release logic and real access content remain unimplemented. No real reservations, customer data, payment or external service were added.

The next slice can add a simulated release-state fixture and the remaining account journey only after the locked state and disclosure behavior are reviewed. Real booking and payment remain dependent on verified property capacity, rate/fee rules, approved terms, and the separate Stripe test-provider evidence gate.

## Validation state

`node --check walking-skeleton/public/app.js` and `git diff --check` pass. Automated/browser tests were not run, and independent QA or M1 acceptance is not claimed. Slices 2–4 remain reviewable synthetic work; the full M1 plan and M0/provider gates remain open.
