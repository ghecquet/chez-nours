# Property occupancy decision — M1

Date: 2026-11-02  
Decision owner: Product Owner / property owner  
Status: verified property fact; configurable implementation

## Decision

The flat's maximum occupancy is **6 guests**. This value was supplied by the owner in the project conversation on 2026-11-02. The traveler count includes the person booking.

## Implementation

`BOOKING_MAX_GUESTS` is the single runtime setting, defaults to the verified value `6`, and accepts only integers from 1 through 99. `BookingDemoService` receives that setting; quote creation and hold creation enforce it server-side. The local demo shell exposes the configured maximum to the booking form, which shows it in the active locale and prevents an over-limit submission. A previously issued quote above a subsequently lowered capacity is rejected when a new hold is created.

Configure the value in `walking-skeleton/.env.local` or the process environment. The tracked `.env.local.example` documents the current verified value. This configuration does not make synthetic availability/rates bookable and does not supply occupancy-specific legal or safety rules.

## Verification

Developer service tests cover the inclusive six-guest maximum, rejection at seven, an alternate configured maximum, and stale-quote rejection after a lower limit. Backend and Chrome browser tests verify the HTTP rejection and the local form's configured maximum. The behavior is unchanged in current candidate `m1-fc018cdd024fa98`; developer and independent QA exact-candidate reruns passed canonical 96/96 and installed Chrome 10/10, and QA verified the 286-entry manifest with zero mismatches. Current-candidate details are in `status.md`, `traceability-m1.md`, and `qa-assessment-m1.md`.
