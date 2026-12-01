# High-fidelity review evidence

Date: 2026-10-29  
Scope: `design/high-fidelity/` only  
Status: review candidate; human decision pending

## Artifact and decisions

The package is a dependency-free HTML/CSS/JavaScript review artifact with seven hash-routed screens and explicit state controls. The visual decision is documented in `direction.md`: a sans-led, evidence-first mountain threshold using snow, pine and mineral blue. Public, transactional/customer and owner contexts share tokens but use different information density.

The real brand image is used only as a small identity seal. All property-image areas are colored shot briefs labeled **Photographie réelle requise** or **Photo requise**. Fixture dates, prices, references and reservations are labeled as review examples. No stock or generated interior is present.

## Two-pass critique and revision

Pass one identified the likely hospitality default: warm cream, editorial serif, terracotta accents, floating rounded booking card and repeated lifestyle tiles. That combination was rejected because it could fit almost any premium rental and would overstate the evidence available.

Pass two made these revisions:

- replaced the serif-led mood with a direct architectural sans hierarchy;
- confined warmth to the inherited bear artwork and one secondary chestnut token;
- made mineral blue the functional bridge between mountain identity and trusted states;
- used one three-peak threshold on the home media frame, not repeated decorative mountain motifs;
- removed pill-heavy and card-grid composition in favor of rules, bands, ledgers and evidence tables;
- gave booking states sharper semantic separation and the owner view a dark, alert-first operating surface;
- kept unknown facts visibly unknown instead of filling the design with plausible marketing copy.

The 320 px account inspection initially exposed clipped stay-phase labels. The phase navigation was revised to a two-column wrapping grid and re-rendered; all five phases are now visible without horizontal clipping.

## Rendered evidence

All captures were rendered locally in desktop Chrome through Playwright with no network dependency.

| Capture | Viewport | Evidence checked |
|---|---:|---|
| `screenshots/home-desktop.png` | 1360 px | signature threshold, honest media frame, date entry, factual unknowns |
| `screenshots/property-desktop.png` | 1360 px | shot briefs and evidence-first property narrative |
| `screenshots/availability-desktop.png` | 1360 px | calendar, textual closure reason, quote delta, unchecked terms, disabled payment |
| `screenshots/payment-transition-desktop.png` | 1360 px | Stripe handoff is not presented as confirmation |
| `screenshots/payment-processing-desktop.png` | 1360 px | browser return waits for verified server state |
| `screenshots/payment-confirmed-desktop.png` | 1360 px | confirmation is visually terminal and server-qualified |
| `screenshots/payment-manual-desktop.png` | 1360 px | safe non-success/manual-review treatment |
| `screenshots/account-desktop.png` | 1360 px | stable summary, stay phases, documents and requests |
| `screenshots/welcome-released-desktop.png` | 1360 px | released-state hierarchy with unusable secret placeholder |
| `screenshots/owner-desktop.png` | 1360 px | alerts, daily moves, source freshness and labeled calendar/list |
| `screenshots/home-mobile-320.png` | 320 px | guest discovery, date dock and evidence table at minimum width |
| `screenshots/availability-mobile-320.png` | 320 px | calendar and full quote/consent sequence |
| `screenshots/account-mobile-320.png` | 320 px | reservation phases and actions after responsive revision |

Visual inspection found no remaining cropped primary content or false-property imagery in the captured set. The screenshots are review evidence, not browser-matrix, assistive-technology or production acceptance evidence.

## Accessibility intent checked

- semantic headings, navigation, buttons, labels and structured lists where appropriate; dynamic live-region behavior remains an implementation obligation;
- keyboard-visible focus using a high-contrast blue outline;
- controls target at least 44 px, including calendar dates in the compact 320 px treatment;
- information is not encoded by color alone: state names, labels, icons and textual reasons accompany color;
- reduced-motion media query suppresses the processing animation and smooth scrolling;
- screen navigation collapses behind an explicit button at narrow widths;
- payment never announces success before the distinct simulated server-confirmed state;
- owner source and exception labels remain textual.

WCAG 2.2 AA conformance remains a later implementation and manual-testing obligation (`NFR-001`, `ACC-006`).

## Static validation

- `node --check design/high-fidelity/prototype.js` — pass;
- browser parse, interaction and full-page render across all seven routes — pass;
- desktop and 320 px decisive-screen inspection — pass after the account phase revision;
- `git diff --check -- design/high-fidelity` — pass;
- external runtime dependencies — none.

## Assumptions and open risks

- Avenir Next/Segoe UI/system sans is a prototype approximation, not production font licensing or rendering approval.
- French is the source voice; English and Spanish are representative expansion strings only (`FUN-008`, `FUN-009`).
- Payment, OTP, inventory, quote, account, document, access-release and owner actions are simulated. They provide state semantics only, not proof of providers or authorization.
- The fixture total, dates and guest count are deliberately non-publishable examples.
- The owner calendar is a decisive operations sample, not a complete dense configuration design.
- Long real Spanish strings, legal text, accessible document output and production error copy require content and localization review.
- Final high-fidelity approval is blocked by rights-cleared property media, verified facts, approved policies, real operational content and human-quality translations (`ACC-009`).

## Requested next action

Run the human review using the eleven questions in `README.md`. Record an explicit **approved**, **approved with named revisions**, or **revise and re-review** decision. If approved, the Product Owner can authorize the walking-skeleton implementation while retaining `ACC-009` content/media inputs as a blocking dependency for publishable design and launch.

