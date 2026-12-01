# M1 owner content editor — design note

## Purpose

Show one safe example of the M1 trilingual-content workflow required by `FUN-055` and the M1 skeleton plan: edit a local draft, check all locales, preview, publish a numbered demo version, and restore a prior version. This is an interface fixture, not a real publishing system.

## Visual direction

- Keep the approved Cormorant Garamond / Jost pairing, white-led canvas, off-white work surface, and restrained caramel accent.
- Keep the owner interface French-only. The guest-facing site remains trilingual; the editor still lets the owner review the content's French, English, and Spanish versions.
- Place the editor below the owner’s operational alert and channel summary; its visual weight stays secondary to today’s operational state.
- Use a compact version line and three clearly marked language fieldsets. Place the languages side by side on wide screens and stack them on narrow screens.
- Use thin rules and clear form labels rather than a grid of generic cards. Keep focus outlines visible and avoid nonessential animation.
- Give the preview a distinct, quiet surface and label it as a synthetic local preview. Use text-only rendering for editor values.

## Content and behavior

- The single sample welcome item uses explicit placeholder content in French, English, and Spanish and makes no claims about the property.
- A version may be published only when the title and body are complete in all three locales.
- Publishing adds a new numbered immutable fixture version. Restoring an older version creates a new version containing that older content; it does not rewrite history.
- Draft, preview, history, publish, and restore exist in browser memory only and reset when the page reloads. Labels must not imply that public or guest content changes.

## States and accessibility

Support pristine draft, edited draft, incomplete-locale validation, preview open/closed, published version, restored version, and no-previous-version states. Use fieldset/legend per language, associated labels, keyboard-accessible actions, and an announced validation/result message. Owner controls and messages are in French; locale names and content fields remain French, English, and Spanish.
