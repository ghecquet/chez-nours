# Chez Nours — high-fidelity direction 3

Status: non-production review candidate  
Working name: **La maison en lumière**

## Response to round 2

The accepted journey and state behavior are unchanged. Round 3 directly addresses the human’s four visual objections:

- Cormorant Garamond 400 now renders from a bundled local webfont rather than a system fallback;
- Jost now renders body, navigation, controls and operations from a bundled local webfont;
- multiline display text is materially smaller and key statements are shorter;
- white and off-white dominate, while Chez Nours brown, caramel and oxblood are limited to rules, selected controls and the identity seal;
- visual confidence comes from near-viewport media stages and whitespace, not oversized text;
- one restrained neutral-media crossfade/slow pan demonstrates the intended photography behavior.

## Reference translation

Verified Maison Kléber reference facts were used precisely: Cormorant Garamond 400 for short display statements and Jost for interface/body. The reference’s 98 px/88.2 px display treatment applies to a short single-line name; it was not copied onto Chez Nours’ longer interface messages.

Round 3 uses this responsive display scale:

| Use | Desktop | 320 px | Line height |
|---|---:|---:|---:|
| Home property name | up to 102 px | up to 77 px | `.90` |
| Page `h1` | up to 84 px | up to 64 px | `.96` |
| Section `h2` | up to 61 px | up to 50 px | `1.0` |
| Body/interface | 16 px base | 16 px base | `1.55` |

Actual sizes shrink fluidly below these caps. Operational owner headings remain Jost and are not luxury-themed.

The reference principles translated are: large genuine media, white breathing space, restrained editorial type, quiet navigation and integrated booking entry. Not copied: identity, exact layout, page order, animation timing, photography, code, content or proprietary assets.

## Tokens

| Token | Value | Purpose |
|---|---:|---|
| True white | `#ffffff` | Dominant canvas and surfaces |
| Quiet off-white | `#f7f5f1` | Secondary reading and review bands |
| Ink | `#252321` | Text, controls and near-black quote surface |
| Bear brown | `#76513f` | Small identity and information emphasis only |
| Caramel rule | `#b78a68` | Fine rules and warm focus detail |
| Oxblood selection | `#722f37` | Selected language/state and review truth |

Success, warning and danger retain separate semantic tokens with textual labels.

## Layout

```text
desktop home
┌──────────────── white navigation ────────────────┐
│                                                 │
│         NEAR-VIEWPORT REAL PHOTO STAGE          │
│  short property name          photo required    │
│                                                 │
└──────────── integrated white booking bar ────────┘
              generous evidence whitespace

property
short title
┌────────────── large media band ──────────────┐ facts
facts ┌────────────── large media band ──────────────┐
```

All content is left aligned; body measure stays below approximately 75 characters. At 320 px, media precedes supporting facts and booking becomes a normal in-flow block.

## Motion

Only the home media placeholder demonstrates non-user-triggered motion: a 14-second alternating crossfade/slow pan using `opacity` and `transform`. It does not move text, controls or layout and is not required for the task. Under `prefers-reduced-motion: reduce`, animation is removed, `transform` is reset and `will-change` is disabled.

The intended production implementation would crossfade two rights-cleared responsive property photographs only after performance testing. This prototype uses neutral gradients explicitly labeled as missing media.

## Two-pass critique

First plan: correct the font families but retain round 2’s large charcoal hero, large serif messages and brown customer bands. That would have changed typeface names without answering the actual feedback.

Revision:

- removed large brand-color fields from all guest screens;
- made the canvas genuinely white-led;
- shortened display statements to names or direct task headings;
- reduced multiline display size and hierarchy;
- gave more area to neutral media requirements than to typography;
- converted account status from a brown slab to a white folio with a fine warm rule;
- kept the quote near-black for transactional contrast, not brand decoration;
- left the owner workspace substantially unchanged;
- chose one media animation only and removed the temptation to add repeated section reveals.

## Boundaries

Neutral stages are shot specifications, not property images. No stock/generated interior, review, rating, capacity, equipment, access claim, location advantage or real price is presented. Real photography, verified facts, approved content and human-reviewed translations remain blockers to publishable approval (`FUN-003`–`FUN-009`, `ACC-009`).

