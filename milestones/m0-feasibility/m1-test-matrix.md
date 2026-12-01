# M1 browser, device, and assistive-technology test matrix

Snapshot date: 2026-10-29  
Owner: QA  
Trace: `QAF-004`, `NFR-001`, `NFR-002`, `NFR-003`, `ACC-006`  
Applies to: M1 experience direction and executable walking skeleton

## Matrix decision

This dated matrix freezes concrete M1 targets. It covers the current and previous major versions of Safari, Chrome, Firefox, and Edge as observed on the snapshot date, plus real mobile browser classes and explicit assistive-technology pairings. Before M1 execution and again before its release candidate, QA must compare this snapshot with current stable releases. A newly released stable major is added through recorded matrix refresh; an old row is not silently deleted.

Installed local evidence on the snapshot date is Chrome `156.0.8078.73` and Safari `26.6.2` on macOS `26.7`. Firefox, Edge, Windows, Android, and iOS physical-device rows require provisioned test machines or a documented device-cloud equivalent. Installed presence is not a pass.

## Required coverage rows

| ID | Platform / device | Browser target | Assistive technology / input | M1 scope | Evidence form | Gate |
|---|---|---|---|---|---|---|
| `M1-MAT-01` | macOS 26.x desktop, 1440×900 and 1280×720 | Safari 26.6.2 | VoiceOver bundled with macOS 26.x; keyboard only; trackpad | Full representative guest journey; OTP/account; protected welcome; owner alert/calendar; focus, zoom/reflow, reduced motion | Manual recording/checklist plus console/network capture and defect links | Blocking |
| `M1-MAT-02` | macOS 15.6 or compatible supported host | Safari 18.6 | Keyboard only; VoiceOver 18.6 pairing on at least the critical booking/OTP path | Full guest happy path plus date picker, terms, Stripe return, errors | Manual checklist; automation where available | Blocking |
| `M1-MAT-03` | Windows 11 25H2 desktop, 1366×768 | Edge 156.0.4314.50 | NVDA 2026.3; keyboard only; Windows contrast themes | Full representative guest journey and owner critical slice; errors/status announcements | Manual AT transcript/checklist plus browser evidence | Blocking |
| `M1-MAT-04` | Windows 11 25H2 desktop | Edge 155.0.4283.62 | Keyboard only | Full guest happy path, payment return/recovery, OTP, owner alert | Automated real-browser run plus focused manual regression | Blocking |
| `M1-MAT-05` | Windows 11 25H2 or macOS 26.x | Chrome 156.0.8078.x | Keyboard only; 400% zoom/reflow check | Full representative guest journey, customer/owner smoke, performance profile | Automated real-browser run, manual zoom/focus, raw performance report | Blocking |
| `M1-MAT-06` | Windows 11 25H2 or macOS 26.x | Chrome 155.0.8059.84/.85 | Keyboard only | Full guest happy path and all M1 negative-state rendering | Automated real-browser run plus focused manual check | Blocking |
| `M1-MAT-07` | Windows 11 25H2 desktop | Firefox 158.0.1 | NVDA 2026.3 on booking/OTP/document state; keyboard only elsewhere | Full guest happy path; errors, status, OTP, document specimen | Manual AT evidence plus automated real-browser run | Blocking |
| `M1-MAT-08` | Windows 11 25H2 or macOS 26.x | Firefox 157.0.1 | Keyboard only | Full guest happy path and date/terms/payment-return regression | Automated real-browser run plus focused manual check | Blocking |
| `M1-MAT-09` | iPhone 17-class physical device, iOS 26.6 | Safari 26.6 | VoiceOver bundled with iOS 26.6; touch, rotor, external keyboard where available | Full guest journey through Stripe test return, OTP, welcome locked/released, orientation and text-size checks | Physical-device screen recording/checklist; device-cloud is acceptable only if it exposes real iOS Safari and VoiceOver evidence | Blocking |
| `M1-MAT-10` | iPhone SE (3rd generation) or equivalent small physical device, iOS 18.6 | Safari 18.6 | Touch; VoiceOver critical path | 320 px-equivalent reflow, full booking/OTP path, errors and protected welcome | Physical-device/device-cloud evidence with exact model/build | Blocking |
| `M1-MAT-11` | Pixel 10-class physical device, Android 17 | Chrome 156.x | Touch; Android screen reader exploratory; system font scaling | Full guest journey through Stripe test return, OTP, welcome, rotation and 200% font scale | Physical-device or real-device-cloud recording/log | Blocking; screen-reader subcheck advisory if build unavailable |
| `M1-MAT-12` | Pixel 8-class physical device, Android 16 | Chrome 155.x | Touch; keyboard where available | Full booking happy path, error/recovery, OTP, 320–360 px reflow | Physical-device or real-device-cloud evidence | Blocking |
| `M1-MAT-13` | Windows 11 25H2 desktop | Edge 156.0.4314.50 | JAWS 2026.2609.84 | Booking, OTP, payment verification, document specimen, and owner urgent alert cross-check | Manual AT transcript/checklist | Advisory in M1 unless it reveals a standards defect also reproduced in a blocking pairing; blocking by M6 |

“Class” permits a successor with equivalent or smaller viewport/performance only when the exact replacement is recorded before execution. Emulation may support layout debugging but cannot close `M1-MAT-09` through `M1-MAT-12`.

## Journey and state coverage

Every blocking full-journey row exercises the applicable coherent path:

`discovery → availability → itemized quote → terms → hold → Stripe test transition/return → verification → confirmed reservation → OTP → reservation detail → document specimen → welcome state`

Across the matrix, evidence must additionally cover:

- allocation conflict and invalidated quote;
- stale channel fail-closed state;
- browser return before webhook, processing, declined/abandoned, duplicate/replayed/out-of-order event, and manual review;
- expired/replayed OTP, rate-limit message, cross-customer denial, session revoke;
- welcome locked, released, revoked/replaced, and no unreleased field in payload/cache;
- owner active/expired hold, source freshness, conflict/manual-review alert;
- French, English, and Spanish text expansion, dates, euro amounts, plurals, errors, and route/state preservation;
- loading, empty, partial, disabled, offline/dependency error, retry, and success states.

At least one complete end-to-end run is required in each locale. Secondary states may use pairwise distribution only when every state has at least one blocking-browser result and locale-specific meaning has been human reviewed.

## Accessibility procedure

For blocking manual pairings, capture:

- landmarks, heading structure, accessible names/descriptions, status announcements, error association and summary;
- logical keyboard/touch order, visible focus, no keyboard trap, skip navigation, modal/popover restoration;
- date-range selection with an equivalent understandable path and unavailable-date reasons not conveyed by color alone;
- OTP paste/autofill/resend/expiry behavior without forced timing precision;
- 200% text resize and 400% zoom/reflow without loss of content/action; 320 px minimum width without horizontal page scrolling except legitimate two-dimensional content;
- reduced-motion behavior and no essential decorative animation;
- VoiceOver/NVDA/JAWS reading order and state changes for quote, hold, payment verification, errors, document label, locked welcome content, and owner alerts;
- accessible HTML as the primary financial-document representation; specimen PDF is checked separately and cannot replace HTML.

Automated accessibility tooling is required on every representative page/state but cannot close the manual rows.

## Performance execution

Run the `QAF-001` lab profile on Chrome 156 for public discovery and every booking step: mid-tier mobile emulation, 4× CPU slowdown, 9 Mbps down / 1.5 Mbps up, 85 ms RTT, cold cache. Preserve raw reports, build/asset hashes, JavaScript transfer totals, and the tested URL/state fixture. Safari/iOS and Android rows receive at least navigation responsiveness and layout-stability observation on real devices.

No release candidate may exceed a binding budget. A tracked-metric regression greater than 10% requires review even if still within the absolute ceiling.

## Environment and data rules

- Use synthetic people, email inboxes, reservations, address/access values, and provider fixtures only.
- Stripe uses official test mode once available; until then any local provider boundary is labeled simulation and cannot close provider rows.
- Channel states remain controlled fixtures until account-backed trial evidence exists and are labeled accordingly.
- Customer and owner sessions use the selected provider staging environment once available; local identity harnesses remain simulations.
- Record browser/OS/AT exact build, device model, environment/build commit, locale, viewport, network profile, test data IDs, date/time, operator, and evidence links.
- Clear state between scenarios where required, but also exercise upgrade/preserved-session behavior deliberately.

## Acceptance and severity

- Any Critical or High defect blocks M1 acceptance and the human walking-skeleton gate.
- Medium/Low defects require Product Owner disposition, owner, target date, and aggregate-risk review.
- Missing evidence on a blocking row is a failed gate, not “not applicable,” unless Product Owner and Lead Developer approve a requirement change with QA impact recorded.
- QA controls evidence sufficiency; Lead Developer records technical readiness; Product Owner separately accepts usability; the human separately authorizes or rejects production implementation.

## Version sources and refresh rule

Version snapshot sources accessed 2026-10-29:

- Google Chrome Releases: Chrome 156 stable and Chrome 155 stable — <https://chromereleases.googleblog.com/2026/10/>.
- Mozilla Firefox release notes: 158.0.1 and 157.0.1 — <https://www.firefox.com/en-US/releases/>.
- Microsoft Edge Stable release notes: 156.0.4314.50 and 155.0.4283.62 — <https://learn.microsoft.com/en-us/deployedge/microsoft-edge-relnote-stable-channel>.
- Apple Safari release notes: Safari 26.6 and 18.6 — <https://developer.apple.com/documentation/safari-release-notes>.
- NV Access: NVDA 2026.3 — <https://www.nvaccess.org/download/>.
- Freedom Scientific: JAWS 2026.2609.84 — <https://support.freedomscientific.com/Downloads/jaws>.

QA refreshes the snapshot at M1 start and release-candidate creation. If a new stable major appears, add it to a critical smoke/compatibility row immediately and schedule full current-major coverage; retain the previous approved rows until the Product Owner accepts any matrix change.
