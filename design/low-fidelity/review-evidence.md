# Chez Nours — low-fidelity validation evidence

Date: 2026-10-29  
Artifact state: review candidate, non-production

## Automated/static checks

- `node --check design/low-fidelity/prototype.js`: passed.
- `git diff --check -- design`: passed.
- Route/link inventory: all prototype navigation targets map to one of the 11 declared `data-view` screens.
- Payment, welcome, availability, and calendar state controls have matching named panels.
- No external script, font, analytics, provider, image, or API dependency is loaded by the prototype.
- No `app/`, `backend/`, or root production-site file was modified by this design task.

The installed command-line HTML/CSS validators were not available as immediately executable local modules, so no validator result is claimed. Headless Chrome rendering provides browser parse evidence; formal linting belongs in the selected frontend toolchain.

## Render inspection

Rendered locally with headless Google Chrome through Playwright CLI:

| Route | Viewport | Result |
|---|---:|---|
| `#home` | 1440 × 1000, full page | Hero threshold, evidence sequence, availability sill, and fixture labeling render without overlap |
| `#availability` | 320 × 812, full page | Calendar, progress, state switcher, list alternative, and quote reflow without horizontal page overflow |
| `#owner` | 1440 × 1000, full page | Alert-first hierarchy, sidebar, timeline, and source health remain distinct from public styling |
| `#account` | 390 × 844, full page | Reservation list scrolls in-flow; chronology and detail sections remain readable |
| `#payment` | 1280 × 900, full page | State selector and Stripe transition panel preserve clear verification hierarchy |
| `#welcome` | 320 × 812, full page | Locale/header, state selector, section navigation, and locked content reflow correctly |

One 320px header wrap was found and corrected by moving actions to a second row below 380px and preventing the wordmark from splitting.

## Manual design checks

- Permanent non-production and synthetic-fixture labeling is visible.
- The one-time peak gesture is confined to the public hero placeholder.
- Media placeholders describe required shots and do not imitate real interiors.
- Payment processing is visually distinct from confirmed and manual-review states.
- Locked welcome content contains no blurred, masked, or preloaded secret value.
- Owner alerts precede counts and configuration.
- Calendar source and status use text and border treatment, not color alone.
- Reduced-motion CSS removes non-essential animation.
- Focus styles, 44px control targets, a skip link, semantic headings/landmarks, and the calendar list alternative are present.

## Open validation

- Keyboard and screen-reader walkthrough after the human approves the information structure.
- Automated interaction tests after the frontend framework/toolchain is selected.
- Full French/English/Spanish copy and expansion testing after reviewed content exists.
- Real-image crop, loading, and mobile-performance evidence after representative photography exists.
- High-zoom and dated browser/device/assistive-technology matrix execution during M1 QA.

