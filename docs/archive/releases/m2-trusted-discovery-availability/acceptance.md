# M2 acceptance record — trusted discovery and Beds24 trial

Updated: 2026-11-04

## Scope

This record accepts the bounded M2 implementation objective: read-only account-backed Beds24 discovery, indicative pricing, allowlisted property content, reservation import/cancellation reconciliation, independent QA, and a reviewable local demo. It does not select Beds24 for production, enable OTA writes, or authorize deployment.

## Evidence matrix

| Requirement | Evidence | Result |
|---|---|---|
| Availability | Fresh Beds24 availability is consumed by the guest route; unknown/stale/partial observations fail closed; the calendar distinguishes confirmed open, closed and unknown dates | Pass |
| Pricing | Fresh, context-matched Beds24 calculated offers render as explicitly indicative/non-payable totals; checkout remains disabled | Pass |
| Property content | Live allowlisted property/room projection is fresh with FR/EN/ES text, check-in/out configuration and capacity; sensitive fields are excluded | Pass |
| Reservation read/import | Bounded redacted `GET /bookings` read returned a configured-property/room record and was normalized into a durable local sync event | Pass |
| Cancellation/reuse | The controlled test stay was cancelled in Beds24; a later bounded read returned `cancelled` with a later modification time; local planner and worker tests cover reuse after cancellation | Pass |
| Reconciliation safety | Local confirmed reservations and active holds retain authority; overlap conflicts persist with zero applied decisions; replay and rollback are covered | Pass |
| Owner workflow | AAL2 owner status, bounded manual sync, redacted health/cursor/conflict panel, local navigation and manual sync feedback are available | Pass |
| Independent QA | Current-worktree QA found no unresolved High or Medium findings; worker overlap, calendar, owner auth/redaction and responsive journeys pass | Pass |
| Local demo/handoff | Guest and owner loopback URLs are live; `handoff.md`, `status.md` and this record document evidence and non-claims | Pass |

## Verification totals

- Combined M2/M1 suite: **146/146**
- Beds24-focused suite: **47/47**
- Identity/migration suite: **32/32**
- Frontend contract suite: **12/12**
- Syntax and `git diff --check`: pass

## Deliberate non-claims

- No Beds24 write endpoint, OTA mutation or live listing change was performed.
- No production deployment or public webhook was created.
- Guest quotes are not payable and do not create holds or reservations in the Beds24 branch.
- The polling worker is opt-in and disabled in the review demo; its cadence is configurable via `BEDS24_SYNC_INTERVAL_MS`.

## Follow-on decisions

Worker activation cadence, owner response/escalation policy, commercial/privacy review and production provider selection remain post-M2 decisions. They do not alter the bounded M2 evidence above.
