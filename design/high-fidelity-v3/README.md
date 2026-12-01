# Chez Nours — high-fidelity review, round 3

This dependency-conscious static prototype preserves the approved journey and state behavior. Round 3 changes only the visual language: locally bundled Cormorant Garamond and Jost, smaller/shorter display statements, a predominantly white canvas, restrained identity color, large neutral media requirements and one reduced-motion-safe media effect.

It cannot query inventory, create holds, charge Stripe, authenticate, issue documents, reveal access information, send messages or change owner data.

## Open the review

From the repository root:

```sh
python3 -m http.server 8000
```

Visit `http://localhost:8000/design/high-fidelity-v3/#home`.

Use **Écrans** for home, property evidence, availability/quote, payment, account, welcome and owner operations. Payment and welcome state selectors remain interactive. Deterministic review links include:

- `?payment=processing#payment`
- `?payment=confirmed#payment`
- `?payment=manual#payment`
- `?welcome=released#welcome`

FR/EN/ES controls demonstrate representative expansion only. They are not approved translations or complete localization.

## Font and motion notes

The prototype makes no font network request. Runtime WOFF2 subsets and OFL licenses are in `fonts/`; provenance and hashes are in `fonts/README.md`.

The home media frame demonstrates one 14-second opacity/transform-only crossfade/slow pan. It is an abstract, labeled photo requirement—not a Chez Nours interior. `prefers-reduced-motion: reduce` stops the animation and removes its transform and `will-change` hint.

## Human review questions

1. Does Cormorant Garamond now have the luxury character expected from the reference?
2. Are the shorter display statements and reduced multiline sizes appropriately restrained?
3. Does Jost keep body copy, navigation, forms and operational states clear?
4. Is the guest experience now predominantly white/off-white, with Chez Nours colors selective enough?
5. Has visual emphasis successfully moved from large type to large media stages?
6. Does the near-viewport home stage feel confident even though it honestly labels missing photography?
7. Do the large property bands provide a convincing art-direction structure for future real images?
8. Is the single slow crossfade/pan perceptible but quiet, without distracting from booking?
9. Do availability, changed quote, consent, payment and recovery states retain round 2’s clarity?
10. Do account and welcome screens feel refined without using large brand-color fields?
11. Does the owner view remain operational and sufficiently unaffected?
12. At 320 px, are type scale, media order, form targets and warnings comfortable?
13. Has the Maison Kléber inspiration been translated rather than copied?
14. What named visual revision, if any, is required before round-3 approval?

## Gate boundary

Approval selects the visual system for the future walking skeleton. It does not approve property facts, media, translations, prices, terms, legal/accounting wording, providers, security or production readiness. Real rights-cleared property photography, verified facts, approved content and human-reviewed trilingual copy remain required (`ACC-009`).

