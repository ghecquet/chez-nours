# High-fidelity round-3 review evidence

Date: 2026-10-29  
Scope: `design/high-fidelity-v3/` only  
Status: human review pending

## Changes from round 2

- Replaced system fallback type with locally bundled, OFL-licensed Cormorant Garamond variable display and Jost variable interface fonts from the official `google/fonts` repository.
- Subset runtime WOFF2 files to representative French/English/Spanish Latin coverage: Cormorant 99 KB, Jost 36 KB.
- Reduced display caps, shortened home/property/availability/payment/account headings and reserved the serif for hospitality statements.
- Changed guest surfaces to true white/off-white; brown, caramel and oxblood now appear as small labels, fine rules, identity detail and selected states.
- Expanded the home media stage to near viewport height and property media requirements to dominant editorial bands.
- Converted the account’s large brown status slab to a white folio with a fine warm edge.
- Preserved the high-contrast owner workspace and all approved journey/state behavior.
- Added one neutral-media crossfade/slow pan using only `opacity` and `transform`; no scroll reveals or scattered animation.

## Reference and anti-copy record

Verified reference typography—Cormorant Garamond 400 for display and Jost for body/interface—was applied with a smaller product-specific scale. The reference’s 98 px display was understood as a short single-line property name, not a general multiline heading size.

Translated principles: genuine media priority, white space, restrained serif/sans contrast, quiet navigation and integrated booking entry. Not copied: Maison Kléber identity, exact composition, page order, wording, photography, animation timing, code or proprietary assets.

## Visual inspection and iteration

Screenshots confirm the intended bundled font character rather than the round-2 fallback. The first round-3 plan would have kept the dark hero and brown customer band; it was rejected before build because it did not answer the white-led/selective-color feedback. The implemented pass moves visual weight into media while keeping transactional content precise.

Inspection found no clipped key content or fallback-looking display type at desktop or 320 px. Account phases remain wrapped at 320 px. The photo-required marker stays visible in the hero and every property media field.

## Screenshot evidence

| Capture | Viewport | Evidence |
|---|---:|---|
| `screenshots/home-desktop.png` | 1360 px | near-viewport neutral media, short property name, integrated booking bar, white evidence field |
| `screenshots/property-desktop.png` | 1360 px | large editorial photo requirements and quieter supporting type |
| `screenshots/availability-desktop.png` | 1360 px | white-led booking, calendar, changed quote, terms and disabled payment |
| `screenshots/payment-processing-desktop.png` | 1360 px | server verification stays non-terminal |
| `screenshots/payment-confirmed-desktop.png` | 1360 px | simulated confirmation remains distinct |
| `screenshots/payment-manual-desktop.png` | 1360 px | manual review cannot be mistaken for success |
| `screenshots/account-desktop.png` | 1360 px | restrained white folio, chronology and actions |
| `screenshots/welcome-released-desktop.png` | 1360 px | white-led released state with unusable secret placeholder |
| `screenshots/owner-desktop.png` | 1360 px | operational Jost workspace substantially retained |
| `screenshots/home-mobile-320.png` | 320 px | media-first order, short display, photo warning and in-flow booking |
| `screenshots/availability-mobile-320.png` | 320 px | complete calendar/quote/consent reading order |
| `screenshots/account-mobile-320.png` | 320 px | restrained display, wrapped phases and reachable actions |

## Font evidence

- Official source TTFs and OFL license texts are retained under `fonts/`.
- `pyftsubset` generated Latin/Latin-Extended WOFF2 files with variable-font tables intact.
- `ttx -l` reports `fvar`, `gvar`, `HVAR`, `GPOS` and `GSUB` tables in both runtime files.
- CSS references only the bundled WOFF2 files; the prototype makes no external font request.
- Source URLs, source SHA-256 and license filenames are recorded in `fonts/README.md`.

## Motion and reduced-motion evidence

Headless Chrome captured the home screen at 0.5 and 7.5 seconds:

- normal-motion screenshot hashes differed, proving the neutral media effect advances;
- `--force-prefers-reduced-motion` screenshot hashes were byte-identical at both times;
- CSS reduced-motion override sets `animation: none`, `transform: none`, `will-change: auto`;
- the effect uses only `opacity` and `transform`, does not move text or controls, and is not needed to complete any task.

## Accessibility and responsive intent

- visible high-contrast focus remains independent of brand color;
- form and calendar targets remain at least 44 px at 320 px;
- semantic headings, navigation, labels, inputs and buttons remain unchanged;
- color is supported by text, icon, structure and state name;
- secrets remain absent rather than blurred/preloaded;
- payment confirmation remains server-qualified and visually separated from processing/manual review;
- language switching preserves the route and the representative safe state;
- no motion is required for booking or comprehension.

This remains design evidence, not WCAG 2.2 AA or browser-matrix acceptance (`NFR-001`, `NFR-002`, `ACC-006`).

## Validation

- `node --check design/high-fidelity-v3/prototype.js` — pass;
- 16 hash links and local runtime/review assets — pass;
- WOFF2 presence, size, source licenses and variable tables — pass;
- full-page Chrome renders at desktop and 320 px — pass;
- normal and forced reduced-motion behavior — pass;
- `git diff --check -- design/high-fidelity-v3` — pass;
- external runtime dependencies — none.

## Risks and blockers

- Production typography still requires final glyph coverage, browser rendering, licensing record and performance acceptance; retained source TTFs are provenance files, not runtime payloads.
- Real photography will change crop, contrast and perceived motion and must receive desktop/mobile art direction and performance testing.
- FR is the controlled source; EN/ES strings are representative only (`FUN-008`, `FUN-009`).
- All dates, prices, reservations, references and events are review fixtures.
- Availability, hold, Stripe, OTP, documents, timed release, channel and owner actions remain simulated.
- Real property facts, policies, commercial/legal/accounting content, support promises, operational content and reviewed translations remain missing.

Final publishable approval remains blocked by `ACC-009`.

## Requested decision

Use the fourteen questions in `README.md` and record **approved**, **approved with named revisions**, or **revise and re-review**. Approval selects this visual direction for the walking skeleton without removing the real-content/media gate.

