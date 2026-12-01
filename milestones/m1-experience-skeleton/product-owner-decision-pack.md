# M1 Product Owner decision pack

Date: 2026-11-02  
Scope: decisions that can close M1 acceptance gates without production deployment

This pack separates recorded decisions from evidence that still requires engineering, QA, provider, or device validation. A decision closes a gate only when the owner records the decision and QA updates the traceability matrix.

## Already recorded

| Topic | Recorded decision | M1 effect |
|---|---|---|
| Guest capacity | The flat accommodates six guests, including the person booking. The setting remains configurable. | Closed for the verified local capacity path (`QA-BOOK-003`). |
| Payment provider | Stripe test mode is the required payment path. | Local Stripe integration is in scope; production provider readiness remains separate. |
| Guest identity | Use basic local authentication for this phase. | Local OTP demo is in scope; production identity and recovery remain open. |
| Owner access | Owner access uses a dedicated subdomain, password and TOTP; the owner area is French-only. | Local owner boundary is implemented; production identity and operations remain open. |
| Guest languages | Guest experience is French, English and Spanish. | Automated parity exists; human language review is still required. |
| Photography | Rights-cleared property photography is deferred for this phase. | Local demo can use labeled placeholder media; publishable visual acceptance remains conditional. |

## Decisions that can close gates

Record one decision for each row. The implementation and QA evidence already available are listed so the decision can be made against a reviewable artifact.

| Gate | Decision needed | Current evidence | Owner decision |
|---|---|---|---|
| Product usability | Accept the guest and owner journeys as the M1 local-demo baseline, with synthetic data and no production authorization. | Local demo; developer and independent QA suites 96/96; Chrome 10/10. | **Accepted with one deferred calendar refinement:** the journey is approved; future-date opening, past-date greying, and per-day calendar pricing are carried into M2/Beds24 integration. |
| Language governance | Name FR/EN/ES reviewers, approve the glossary, and approve no silent fallback. | Automated locale parity and browser coverage. | **No glossary required; explicit missing-translation message approved.** All customer-facing copy must be editable from the admin interface; this is a follow-up implementation item for M2/M3, beyond the current welcome editor. |
| Arrival information | Classify sensitive fields, choose release timing, and define revocation after replacement, cancellation or checkout. | Synthetic server-side release and omission tests. | **Access codes and sensitive arrival information are secrets; release time must be configurable before arrival and access is revoked on cancellation.** |
| Foreign-guest police form | Confirm who must complete the form and when it is required. | No production legal workflow in M1. | **All foreign guests of the furnished tourist rental must complete/sign the individual police form. It is not a booking/payment prerequisite, but access information must not be released until the form is completed and validated online before arrival. The legal workflow must still ensure completion at the latest on arrival/check-in. The form is retained six months and disclosed only to police/gendarmerie on lawful request.** |
| Privacy | Approve identity data purpose, retention period, deletion/export behavior, and processor boundary. | Synthetic data and redaction tests only. | **Purpose approved:** contact/CRM relationship; nationality supports police-record obligations. For now, retain customer information with a client opt-out/deletion path targeted to M2; a compliant retention schedule and restricted archive remain M3/privacy work, and indefinite retention is not certified as compliant. |
| Stripe exceptions | Define owner handling for decline, 3DS, late payment, refund, dispute, unmatched event and inventory conflict. | Local state-machine and owner manual-review projections. | **Any payment exception cancels the reservation.** Availability conflicts must be clearly flagged; first confirmed reservation wins, later reservation is refunded with an apology message. |
| Operations | Assign alert owner, severity policy, acknowledgement target, backup owner and recovery runbook owner. | Local queue, retry, dead-letter and restore checks. | **Every alert is sent by e-mail to the owner for now.** Severity, acknowledgement targets and backup/runbook ownership are deferred to M3. |
| Inventory/channel scope | Confirm that live channel synchronization is deferred beyond M1 and identify the future source of truth. | Synthetic availability only; no live connector. | **Live Beds24/Airbnb/Booking.com synchronization is M2. Beds24 is the planned source of truth for availability, pricing, restrictions and external reservations once M2 is accepted.** |

## Evidence gates that decisions cannot close

- Field performance and Core Web Vitals p75.
- Physical iOS/Android, other-browser, screen-reader, manual-zoom and ordinary-4G validation.
- Real Stripe negative/reconciliation/refund/dispute rehearsal.
- Managed backup, PITR, isolation, scheduled workers and operational recovery.
- Rights-cleared photography and verified property facts when publishable content is accepted.

The current local demo and exact-candidate evidence are documented in [`status.md`](status.md), [`qa-assessment-m1.md`](qa-assessment-m1.md), and [`traceability-m1.md`](traceability-m1.md). This pack does not change the M1 state; it is a decision record awaiting owner input.
