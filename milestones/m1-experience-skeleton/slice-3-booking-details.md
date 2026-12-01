# M1 slice 3 — booking details and terms review

## Delivered for local experience review

- Added a booking-details screen reached from an available sample quote.
- Added required first name, last name, and email fields for the booker; phone remains optional.
- Added traveller count and booker nationality, with France and Spain prioritized in the selector. Other options use two-letter ISO country/area codes and display localized names in French, English, or Spanish. A French booker is not asked for traveller names; a Spanish or other non-French booker must provide one name per traveller.
- Added a booking summary with the chosen dates and illustrative total.
- Made cancellation terms and house rules easy to find at this step.
- Updated the product requirements and API contract: availability/quote use dates only; traveller names are collected during booking validation.

## Explicit boundaries

At this slice, form entries remained in the browser tab and were not submitted, logged, or persisted. Slice 6 later adds a local checkout simulator that sends only dates and traveller count to an ephemeral in-memory fixture; names, nationality, email, and phone still stay in the page and are not logged or persisted. Users are told to use fictional details. The actual occupancy limit, verified cancellation policy, and house rules still need owner approval. Real payment remains disabled; no inventory allocation, Stripe session, booking, account, or document is created.

The copy and UI do not ask for traveller details during availability search, and do not introduce a separate eligibility questionnaire. The local form only demonstrates the French/non-French name rule. **Historical note:** at the time this slice was written, the exact capacity was unknown. The owner later confirmed a six-guest maximum, including the booker; `BOOKING_MAX_GUESTS` now defaults to six and configures the enforced quote/hold limit. See `capacity-decision-m1.md` for the current decision and verification.

The dropdown uses ISO country/area identifiers as a standardized input list; country/area labels are not a legal definition of nationality. The United Nations Statistics Division's M49 reference publishes country/area names with ISO alpha-2 codes: https://unstats.un.org/unsd/methodology/m49/overview.

## Validation state

JavaScript syntax and `git diff --check` pass. The Chromium browser suite has not been run for slices 2 and 3 after the most recent UI and contract changes. No QA or Product Owner acceptance is claimed.
