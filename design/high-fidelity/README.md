# Chez Nours — M1 high-fidelity review

Status: review candidate, non-production. This package is a static design artifact; it does not query inventory, create a hold, contact Stripe, authenticate a user, reveal access instructions, or change owner data.

## Review it

Open `index.html` directly, or from the repository root run:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000/design/high-fidelity/#home`.

The **Écrans** menu links the seven decisive views:

- `#home` — public promise, property-media threshold, date entry and factual evidence;
- `#property` — property proof without invented photography or claims;
- `#availability` — availability, revised quote, terms and disabled Stripe handoff;
- `#payment` — Stripe transition, verification, confirmed and manual-review states;
- `#account` — reservation summary, stay phases, documents and requests;
- `#welcome` — protected, released and offline welcome states;
- `#owner` — alert-first operations, source health and calendar/list.

The payment and welcome state tabs are interactive. Deterministic review links are also available: `?payment=processing#payment`, `?payment=confirmed#payment`, `?payment=manual#payment` and `?welcome=released#welcome`. The availability terms checkbox demonstrates the disabled-to-enabled payment action. FR/EN/ES controls provide representative expansion checks; they are not approved translations or complete localization.

## What this review decides

This gate decides whether the visual system, hierarchy, decisive states and 320 px behavior are suitable to carry into the walking skeleton. It does **not** approve property facts, photography, prices, dates, policies, legal/accounting terminology, translations, provider behavior or production code.

Exact questions for the human review:

1. Does the mineral, threshold-led direction feel specific to Chez Nours and Cauterets, rather than like a generic luxury rental?
2. Is the single three-peak threshold distinctive but restrained enough to remain a signature rather than a theme?
3. Do the media frames make the required real photographic evidence clear without being mistaken for property images?
4. Does the shift from public warmth to booking precision feel coherent and trustworthy?
5. Are Stripe transition, server verification, confirmed and manual-review states unmistakably different, with no false confirmation?
6. Does the phase-based customer area feel calm, useful and appropriately premium before, during and after a stay?
7. Are protected, released and offline welcome states understandable without exposing sensitive information?
8. Does the owner workspace put exceptions and daily work ahead of vanity metrics?
9. At 320 px, are hierarchy, controls and reading order comfortable enough to proceed?
10. Do the representative English and Spanish strings expose any unacceptable density or navigation risk?
11. What must change before high-fidelity acceptance and walking-skeleton implementation?

## Required inputs before final high-fidelity approval

Final approval remains blocked by the real, rights-cleared property photography and factual/copy inventory listed in `../content-media-checklist.md`. In particular, no publishable capacity, sleeping layout, access fact, rule, price, review, rating, location advantage or service promise is asserted here (`FUN-003`–`FUN-007`, `ACC-009`).

## Requirement trace

The set explores `FUN-001`–`FUN-009`, `FUN-017`, `FUN-019`–`FUN-026`, `FUN-029`–`FUN-036`, `FUN-038`, `FUN-041`–`FUN-045`, and `FUN-051`–`FUN-055`; it makes `EDG-003`, `EDG-005`–`EDG-007`, `EDG-011`, `EDG-013`, and `EDG-017` visible. Accessibility and responsive intent correspond to `NFR-001`–`NFR-004` and `ACC-001`–`ACC-006`; static screens are design evidence, not acceptance evidence for functional, security or server behavior.

