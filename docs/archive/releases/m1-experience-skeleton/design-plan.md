# M1 walking skeleton — design plan

Date: 2026-10-29  
Status: implementation baseline for the first synthetic slice  
Authority: approved `design/high-fidelity-v3/` direction

## Subject and job

Chez Nours is a single premium mountain duplex in Cauterets. This slice must let a prospective guest move from the emotional promise of the home to a calm, trustworthy sign-in and an authenticated reservation view. It is an executable review artifact, not a production booking site.

## Tokens

- Snow light `#ffffff`: dominant canvas and breathing room.
- Wool `#f7f5f1`: quiet supporting surfaces.
- Hearth ink `#252321`: text and decisive controls.
- Walnut `#76513f`: identity and restrained warmth.
- Aged brass `#b78a68`: fine rules and focus details.
- Wine `#722f37`: selected or security-sensitive state.
- Display: bundled Cormorant Garamond 400, only for short hospitality statements.
- Interface: bundled Jost, 16 px base with compact, legible controls.

## Layout

The page is left aligned. Large media space carries the atmosphere; words remain short and body measures stay below 75 characters.

```text
desktop
┌ quiet navigation ─────────────────────────── account ┐
│                                                      │
│  property promise             near-viewport image    │
│  one clear action             stage / honest fixture │
│                                                      │
└ integrated stay-check strip ─────────────────────────┘

sign-in/account
┌ image/calm context ┐  ┌ OTP or reservation folio ┐
│ why sign in        │  │ one task at a time        │
└────────────────────┘  └────────────────────────────┘
```

At 320 px the media precedes supporting copy and every form becomes one column. The authenticated reservation is a folio, not a dashboard of equal cards.

## Interaction and motion

- One slow, opacity/transform-only hero media transition; no section-by-section entrance choreography.
- Motion is removed under `prefers-reduced-motion`.
- OTP states use focus movement, live status text and explicit recovery direction.
- The local-demo OTP reveal is visibly marked as synthetic and never appears as a production affordance.
- Logout and errors preserve orientation and state rather than redirecting without explanation.

## Principles

1. Luxury comes from confidence, imagery, type and space—not gold decoration or oversized sales copy.
2. Mountain warmth comes from material language (snow, wool, walnut, hearth) and future real photography—not chalet clichés.
3. Authentication feels like guest care: one calm question, one code, then the stay.
4. Operational truth is visible: synthetic dates, facts and delivery paths are labeled; unavailable production behavior is never implied.
5. FR, EN and ES have equal navigation and authentication coverage.

## Generic-pattern critique and revision

The first obvious approach would have used a cream background, a large serif slogan, rounded cards and repeated fade-ups. That would reproduce a common luxury template and the visual direction previously rejected as bland. The approved revision instead uses true white as the dominant canvas, a near-viewport media stage, short display typography, squared editorial geometry and a single motion moment. Account content is presented as one reservation folio with fine material cues, avoiding the generic SaaS card grid.
