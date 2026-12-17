# M6 go/no-go pre-read

Current recommendation: **NO-GO for production** (correctly gated).

## Evidence already green

- M1–M5 local regression and browser journeys: 114/114 tests passing.
- Beds24 projection/channel integrity suite: 50/50 passing.
- Owner MFA, authorization, redaction, payment exception and fail-closed conflict checks are covered by the regression suite.
- Local Chrome performance evidence captured in `performance-report-chrome.json`.
- SQLite backup, integrity verification and restore rehearsal completed with schema version 16 and zero foreign-key violations.

## Open gates before a production recommendation

| Gate | Evidence required | Status |
| --- | --- | --- |
| Authoritative property/content inputs | Final facts, photography, trilingual copy, legal pages and house/cancellation rules | Partial: Beds24 property/room content projection is fresh for FR/EN/ES; real photography and approved legal/business copy remain open |
| Provider reconciliation | Production-equivalent Beds24 mapping, rates, availability and OTA state | Trial read-only inputs now reconcile: identity/content/availability/offers `fresh`, calendar `fresh`, `price1` exposed and local month endpoint verified. OTA/channel production mapping remains open. |
| Stripe readiness | Explicit production/test decision, webhook endpoint and reconciliation rehearsal | Partial: fresh test-account read-only check returned HTTP 200 with test-only configuration; local provider-gated Checkout and failure/release harness are covered, but provider-backed webhook rehearsal/public endpoint remain open and the test account is not production-enabled |
| Privacy/legal/accounting | Approved GDPR retention/deletion policy and professional invoice/receipt rules | Open |
| Monitoring | Named recipients, alert delivery test, acknowledgement and escalation runbook | Partial: current health/security-header drill is green; named recipients, delivery channel and escalation evidence remain open |
| Deployment/recovery | Production-like migration, backup/restore, rollback and heightened-observation rehearsal | Partial: current backup/verify/restore is green at schema 18 and local health drill is green; production-like hosting/PITR/RTO remains open |
| Go-live authority | Explicit human go/no-go and deployment authorization | Open |

No production credentials, provider writes, public webhooks or deployment actions are authorized by this document.
