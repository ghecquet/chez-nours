# M1 protected welcome rendering

## Product boundary

The owner editor currently stores one free-form, trilingual guest-facing item. A free-form field can accidentally contain an address, keypad code, or other access instruction. For M1, treat the entire owner-edited item as protected; do not try to infer sensitivity with text-pattern checks.

Only the signed-in primary customer for the reservation may request this projection. The server determines the release state from the reservation snapshot using the `Europe/Paris` property timezone. The whole item remains absent before noon, two calendar days before check-in, and becomes unavailable after noon on check-out. At the configured synthetic release time it returns only the selected locale and current immutable content version. Every read is no-store and audited without content text.

The M1 local demo may preview the released state only when the local-demo mail capability is present and the reservation has not passed check-out. This is a time-travel presentation aid for synthetic data; it is not an authorization rule that may be copied to production. In normal use, the server clock and reservation state remain authoritative.

## Guest interface

Show a localized live status while loading, before release, after checkout, and on request failure. Keep content hidden while the response is pending, clear stale text immediately on locale change, and ignore out-of-order responses. Once released, render title/body through `textContent`, announce the state and version, and keep keyboard focus in place. Do not store an offline copy in this M1 slice.

## Deferred requirements

`QAF-006` still needs owner/business classification of real fields, exact release prerequisites, revocation/replacement propagation, post-stay retention policy, and offline-copy warnings. The synthetic M1 policy demonstrates server-side omission and time gating only; it is not production authorization or a substitute for that policy.
