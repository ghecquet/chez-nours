# M1 slice 2 — availability and quote review

## Delivered

- Added a trilingual, month-based clickable date picker with previous/next navigation at `#availability`.
- Selecting arrival and departure updates the date range, checks the sample nights, and automatically reveals the quote when the range is open.
- Placed the quote summary beside the calendar on desktop and below it on mobile, with selected dates, accommodation, fees, and total.
- Removed traveller count from date search and quote; the traveller roster will be collected during booking validation.
- Added versioned same-origin endpoints: `GET /api/v1/availability` and `POST /api/v1/quotes`.
- Preserved the approved `/api/v1` route contract for the local account journey.
- Added backend contract and real-browser coverage for the date search, quote and locale changes.

## Review data and limits

The calendar is a deterministic `SYNTHETIC_REVIEW_FIXTURE`; it does not query Smoobu, Beds24, a channel manager or a live property calendar. Quote values are a UI fixture (680 EUR accommodation + 60 EUR fees = 740 EUR), not Chez Nours prices or a commercial offer. Responses are always `bookable: false` and `validForPayment: false`; no hold, checkout or payment action is exposed. Invalid date ranges are rejected. Traveller count and names are deferred to booking validation.

The owner still needs to provide verified rates, fees, occupancy rules, restrictions and cancellation terms before the page can show a real quote or accept a booking. The requested next feedback point is the flow and presentation of the date calendar and price breakdown.

## Validation

The first review iteration passed `cd walking-skeleton && npm test` — 20 tests, including Chromium journeys in French, English and Spanish. The current calendar-selection feedback adjustment has not yet had that suite rerun.

This is implementation evidence for the bounded local review slice; it is not independent QA acceptance, M1 completion or production readiness.
