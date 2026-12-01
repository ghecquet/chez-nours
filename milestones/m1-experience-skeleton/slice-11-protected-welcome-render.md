# Slice 11 — Protected welcome rendering

## Delivered

- Added an authenticated, primary-reservation-scoped guest projection for the latest published trilingual owner content.
- Treated the entire free-form owner-edited content item as protected. The server returns no content, version, or hash before the release time; it returns the localized current version only after release and removes it after checkout. Release timing uses noon in `Europe/Paris`, two calendar days before check-in through noon on checkout day.
- Added a local-demo-only release preview, guarded by the existing randomized demo capability and limited to synthetic fixtures.
- Added localized live status announcements. The interface clears prior-locale content before fetching and ignores stale/out-of-order requests. Guest text is rendered with `textContent`.
- Repaired two integration-fixture issues: resolve ephemeral origins when requests arrive and exercise owner endpoints through the dedicated owner host. The regression run also exposed and repaired the missing owner-host allowlist entry for the fresh-auth-protected high-impact route.

## QA response

Initial QA review confirmed a High leakage defect in the first draft: arbitrary owner text was exposed with an unconditional “no sensitive fields” claim. The implementation was changed to use a server-side release gate and to omit the protected fields entirely before release and after checkout. A shape resembling a synthetic access code is now published in a focused service fixture and proven absent from the locked projection. The bounded retest is recorded below.

QA retest closed the High leakage finding for the bounded synthetic slice and the locale-switch staleness finding for the implemented flow. Real-field classification, revocation, cache/log/offline leakage, and full accessibility remain separate M1 gates.

## Validation so far

- `node --check` passed for `public/app.js`, `server/app.mjs`, and the identity service.
- Focused service and HTTP integration suites: 25/25 pass, including locked omission, release boundary, post-checkout removal, ownership concealment, no-store, locale, and demo-capability protection.
- Focused Chromium welcome and locale journey passes, including locked API shape, local release preview, FR/EN/ES content switching, and stale-response protection by request sequencing. The full exact-candidate Chrome suite is recorded separately as 10/10.
- Full M1 QA, full regression, browser/device/AT matrix, and overall acceptance remain separate milestone gates; the bounded Slice 11 QA disposition is complete.

## Evidence

- Design decision: `../../design/m1-protected-welcome-render.md`
- Requirements: `FUN-042`–`FUN-045`, `FUN-050`, `BEF-005`; `QAF-006` remains open for real-field classification and release/revocation policy.
- No real address, access code, guest, or property content is included.
