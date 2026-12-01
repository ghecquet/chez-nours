# Chez Nours — M1 low-fidelity direction

Status: review candidate, non-production  
Authority: `requirements.md`, `prd.md`, `docs/feasibility/frontend-designer.md`  
Human decision: hierarchy, flow, trust, state clarity, and responsive structure—not final visual polish

## Direction

The exploration direction is **The mountain threshold**. The public experience moves from feeling to evidence to transaction:

`place and welcome → verified property facts → availability → total price → protected booking`

The single memorable gesture is a three-peak upper edge derived from the existing brand mark. It appears once on the public hero/media threshold. It is not repeated as decoration in cards, dividers, icons, or backgrounds.

The customer portal uses a stay-phase chronology. The owner workspace is alert-first and intentionally denser. Both share language, focus, status, and layout foundations with the public site without copying its atmospheric composition.

## Review tokens

These tokens support low-fidelity review only. They are not final brand approval.

| Token | Value | Purpose |
|---|---:|---|
| Snow paper | `#f6f4ee` | Quiet public background |
| Clean snow | `#fffdf8` | Forms and reading surfaces |
| Pine ink | `#26322f` | Text and primary controls |
| Bear chestnut | `#87583d` | Brand/action reference |
| Warm caramel | `#c69a76` | Secondary brand reference; not small text |
| Mineral blue | `#456773` | Focus, selection, place-specific counterpoint |
| Warning ochre | `#8b5b12` | Semantic warning with text/icon |
| Danger red | `#9b2f35` | Semantic danger with text/icon |
| Success pine | `#2f654e` | Semantic success with text/icon |

Final color pairings require WCAG contrast measurement. Status never depends on color alone.

Typography remains intentionally neutral in the prototype: system fonts prevent an unapproved type choice from masquerading as high fidelity. High-fidelity exploration will compare a low-contrast literary face for public narrative and a humanist interface face with complete French, English, and Spanish glyphs, self-hosting rights, tabular numerals, and acceptable performance.

## Layout rules

- Public: asymmetric 12-column structure on wide screens; content-led single column on mobile.
- Booking: decision content plus a persistent summary on wide screens; summary becomes an in-flow disclosure on mobile.
- Customer: stable reservation header plus chronological stay phases.
- Owner: alert and work queue before counts; calendar always has a list alternative.
- Text: left aligned; no justified body text; readable line lengths below roughly 75 characters.
- Breakpoints follow content failure. Required evidence includes 320px, representative mobile, narrow desktop/tablet, and standard desktop.
- Sticky regions must not hide focus, errors, or mobile keyboards.

## Voice

- Plain, calm, factual, and active.
- Actions say what happens: “Vérifier les dates”, “Continuer vers Stripe”, “Télécharger les informations disponibles”.
- Errors say what happened, what is still true, and what to do next.
- Guest copy hides provider vocabulary unless “Stripe” is necessary to explain the secure payment transition.
- Owner copy may use precise operational terms when they make resolution safer.
- Review fixtures are labeled explicitly and never written as publishable claims.

## Motion

- No non-essential motion is required for any task.
- The peak-framed hero may have one restrained load treatment in high fidelity, subject to reduced-motion support and performance evidence.
- User-triggered disclosure, verification, and status transitions may animate only to explain what changed.
- No repeated scroll reveals, parallax, ambient animation, or countdown ticking.

## Two-pass critique record

The rejected first pass used warm cream, a high-contrast serif, terracotta buttons, a floating rounded booking panel, and three equal promotional cards. That pattern was clear but generic enough to fit any boutique rental.

The revision:

- makes real photography and factual property structure primary;
- introduces mineral blue as a restrained Cauterets counterpoint to the inherited browns;
- replaces generic card grids with room evidence, factual bands, timelines, and work queues;
- limits the brand silhouette to one hero gesture;
- separates atmospheric public pages from transactional and operational density;
- removes decorative all-caps labels, gratuitous numbering, universal pills, soft shadows, and template arrows.

## Non-negotiable anti-patterns

- no stock or AI interior presented as Chez Nours;
- no fake reviews, ratings, scarcity, discounts, location, capacity, equipment, or accessibility claims;
- no blurred or preloaded sensitive access information;
- no “real-time” availability claim when freshness is uncertain;
- no payment success treatment before server confirmation;
- no card treatment applied indiscriminately to editorial, transactional, and operational content;
- no French-only layout followed by late English/Spanish retrofit;
- no decoration used to conceal missing commercial, legal, support, or property facts.

## Low-fidelity prototype conventions

- Hatched and outlined media frames are shot requirements, not images.
- Every invented date, amount, name, rate, and status carries a **review fixture** label.
- Dashed borders represent missing authoritative content or simulated integration.
- The top review banner is permanent.
- Stripe, channel, identity, document, and email states are simulations only.
- The prototype cannot create a booking, charge a payment method, send a message, or expose production data.

