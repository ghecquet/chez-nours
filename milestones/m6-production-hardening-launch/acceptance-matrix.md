# M6 acceptance matrix

| Area | Evidence | Status |
| --- | --- | --- |
| Beds24 identity/content | `config-audit.mjs`: identity matched; FR/EN/ES content `fresh` | Pass for trial |
| Beds24 availability/pricing | `config-audit.mjs` + local month endpoint: availability/offers/calendar `fresh`; `price1` projected as EUR minor units | Pass for trial |
| Channel integrity | Owner calendar labels direct/hold/Beds24, detects overlap and fails closed; focused tests pass | Pass locally; production OTA mapping open |
| Payments | Fresh Stripe test-account HTTP 200 read-only check; `sk_test_`/test-mode guards; Stripe exception/reconciliation tests; no live key/write | Pass for test boundary; production decision open |
| Authorization/redaction | MFA/fresh-auth, IDOR, CSRF, secret/PII redaction regression coverage | Pass locally |
| Accessibility/localization | FR/EN/ES parity, keyboard/browser journeys, responsive 320px journey | Pass for skeleton evidence; assistive-tech production evidence open |
| Performance | Refreshed Chrome 157 lab report: LCP/FCP 376 ms, CLS 0, TBT 34 ms, JS 149.15 KiB; quote 1831 ms | Pass for lab baseline; field p75 open |
| Recovery/rollback | SQLite backup/verify/restore: integrity OK, FK violations 0, schema 18; runbook added; full regression 136/136 | Pass for local mechanics; managed PITR/RTO open |
| Monitoring/alerts | `/health` HTTP 200, owner alerts and daily brief tests, monitoring/rollback runbook | Pass for local drill; named production routing open |
| Content/legal/privacy | Owner content editor and retention/privacy foundations exist | Partial; final legal/accounting/privacy approval open |
| Go/no-go | [`go-no-go.md`](./go-no-go.md) records evidence and gates | No-go until remaining external gates are approved |

## Explicit production gates still open

- final rights-cleared photography and verified property facts;
- approved legal, cancellation, privacy/GDPR and accounting rules;
- production-equivalent hosting/database/email/monitoring choices and recovery SLO evidence;
- OTA/channel mapping and provider write/reconciliation rehearsal;
- named alert escalation contacts and heightened-monitoring plan;
- explicit human authorization for production deployment.
