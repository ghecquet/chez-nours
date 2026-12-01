# High-fidelity round-2 review evidence

Date: 2026-10-29  
Scope: `design/high-fidelity-v2/` only  
Status: human review pending

## Outcome

Round 2 preserves the accepted discovery, availability, quote, payment, customer, welcome and owner journeys. It changes the visual language to **L’âtre et la neige**: image-led editorial confidence for public hospitality, precise transactional framing for booking, a private-house folio for the customer stay, and a sans-dominant alert-first owner workspace.

The supplied Maison Kléber reference influenced scale, whitespace, photography priority, serif/sans contrast, quiet material color and the integration of booking entry into the hero. `direction.md` records the translation and anti-copy boundary. No external reference asset, code, wording, identity or page composition is included.

## Self-critique and iteration

The first round-2 plan risked becoming a familiar greige/serif/bronze boutique-hotel skin. Before implementation it was revised around one product-specific bold move: a dark property-proof threshold awaiting an actual Chez Nours image, with the existing bear mark acting as a house seal.

The rendered pass produced two additional revisions:

- owner headlines initially inherited the hospitality serif and became too themed; they were returned to the humanist sans so the workspace remains operational;
- the home media figcaption collided with the identity note at 320 px; it was removed at that breakpoint while the prominent photo-required label remains.

No chalet shorthand—antlers, repeated tartan, fake snow, scenic silhouettes or wood-grain simulation—was introduced.

## Screenshot evidence

Rendered locally in Chrome through Playwright, with no external runtime dependencies:

| Capture | Viewport | Inspection result |
|---|---:|---|
| `screenshots/home-desktop.png` | 1360 px | full-bleed proof threshold, integrated booking bar, house-seal identity and honest media label |
| `screenshots/property-desktop.png` | 1360 px | large uninterrupted shot requirements, editorial alternation and unknown facts |
| `screenshots/availability-desktop.png` | 1360 px | calendar, quote change, unchecked terms and disabled Stripe action remain precise |
| `screenshots/payment-processing-desktop.png` | 1360 px | browser return remains visibly non-terminal |
| `screenshots/payment-confirmed-desktop.png` | 1360 px | simulated server confirmation remains distinct |
| `screenshots/payment-manual-desktop.png` | 1360 px | manual review cannot be mistaken for success |
| `screenshots/account-desktop.png` | 1360 px | private-stay folio retains stable summary, chronology and actions |
| `screenshots/welcome-released-desktop.png` | 1360 px | released state is warm but the secret remains an unusable placeholder |
| `screenshots/owner-desktop.png` | 1360 px | revised sans-dominant operations view remains alert-first and source-labeled |
| `screenshots/home-mobile-320.png` | 320 px | hero, photo warning, identity, booking entry and evidence reflow cleanly |
| `screenshots/availability-mobile-320.png` | 320 px | calendar, changed quote, consent and disabled action preserve reading order |
| `screenshots/account-mobile-320.png` | 320 px | phase navigation wraps without clipping; actions remain reachable |

Visual inspection found no cropped primary content, false property image, hidden fixture warning or lost payment-state distinction in the captured set.

## Accessibility and state intent

- keyboard focus remains a high-contrast outline independent of the warm palette;
- controls retain 44 px minimum targets at 320 px;
- headings, navigation, buttons, inputs, labels and structured content remain semantic;
- statuses use names, explanatory text and structure in addition to color;
- the processing animation stops under `prefers-reduced-motion`;
- the screen menu collapses behind an explicit labeled control on narrow screens;
- phase navigation wraps rather than requiring clipped horizontal reading;
- unavailable dates use hatching plus disabled behavior; owner sources remain text-labeled;
- all real secrets are absent rather than blurred or visually hidden.

This is design intent, not WCAG 2.2 AA conformance evidence. Manual assistive-technology and browser/device testing remain implementation obligations (`NFR-001`, `NFR-002`, `ACC-006`).

## Requirement trace

- public/property truth and brand direction: `FUN-001`–`FUN-010`;
- quote, changed terms and payment transition: `FUN-017`, `FUN-019`–`FUN-026`, `EDG-003`, `EDG-005`, `EDG-007`;
- account and reservation actions: `FUN-029`–`FUN-036`;
- financial wording boundary: `FUN-038`, `FUN-041`, `EDG-013`;
- welcome release and offline behavior: `FUN-042`–`FUN-045`, `EDG-011`;
- alert-first owner and source health: `FUN-051`–`FUN-055`, `EDG-006`;
- responsive, graceful and accessible intent: `NFR-001`–`NFR-004`, `ACC-001`–`ACC-006`.

## Validation

- `node --check design/high-fidelity-v2/prototype.js` — pass;
- hash routes and local runtime assets — pass;
- full-page Chrome renders for decisive desktop and 320 px guest views — pass;
- visual inspection and responsive iteration — pass;
- `git diff --check -- design/high-fidelity-v2` — pass;
- external runtime dependencies — none.

## Risks and missing inputs

- System old-style serif and humanist sans stacks are review approximations; production font selection needs trilingual glyph, licensing, performance and rendering review.
- FR is the controlled source voice. EN/ES strings are representative expansion checks, not approved translations (`FUN-008`, `FUN-009`).
- Real property photography could materially change contrast, crop and hero composition; it must be tested at desktop and mobile with art direction and rights evidence.
- All dates, guests, prices, reservations, references and operational events are labeled review fixtures.
- Availability, hold, Stripe, OTP, documents, timed release, channel health and owner actions remain simulated.
- Real property facts, restrictions, policies, support promises, legal/accounting wording, operational content and human translations remain missing.

Final publishable visual approval remains blocked by `ACC-009`.

## Requested decision

Use the twelve exact questions in `README.md` and record one outcome: **approved**, **approved with named revisions**, or **revise and re-review**. Approval selects this visual direction for the walking skeleton; it does not remove the real-content/media gate.

