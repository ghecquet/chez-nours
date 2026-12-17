# M1 slice 5 — protected welcome-state preview

## Delivered for local experience review

- Added a local-demo-only control to preview locked, available, and offline-copy welcome states inside the authenticated reservation.
- The locked state remains the default each time the account is opened.
- State changes are presentation-only. The available panel does not fetch or expose an address, access code, or other protected value; the offline state does not create a file.
- Kept the controls hidden unless the loopback local-demo capability is present. Copy is localized in French, English, and Spanish, and the selected state is announced accessibly.

## Explicit boundaries

This is not a release-time implementation or a security test. The local switch simulates UI states only and cannot change server authorization. No sensitive content exists in the fixture. Release scheduling, audit/revocation behavior, real offline copies, and reviewed welcome content remain unimplemented. M0 recovery, privacy, localization-governance, Stripe and other provider gates remain open.

## Validation state

`node --check walking-skeleton/public/app.js` and `git diff --check` pass. Automated/browser tests were not run, and independent QA or M1 acceptance is not claimed. This increment remains part of the synthetic, non-production walking skeleton.
