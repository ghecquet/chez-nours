# Chez Nours — high-fidelity review, round 2

This is a static, dependency-free visual review artifact. It preserves the approved customer journey and state behavior while replacing round 1’s visual language with the **L’âtre et la neige** direction. It cannot check inventory, charge a payment method, authenticate, send messages, reveal a real address/code or mutate owner data.

## Open the review

From the repository root:

```sh
python3 -m http.server 8000
```

Visit `http://localhost:8000/design/high-fidelity-v2/#home`.

The **Écrans** navigation covers home, property evidence, availability/quote, payment, account, welcome and owner operations. Payment and welcome state selectors are interactive. Deterministic links include:

- `?payment=processing#payment`
- `?payment=confirmed#payment`
- `?payment=manual#payment`
- `?welcome=released#welcome`

FR/EN/ES controls are representative expansion checks, not complete or approved translations.

## Human review questions

1. Does this now feel like a high-end private mountain home rather than a neutral rental interface?
2. Is the balance of charcoal timber, snow/stone, wool/caramel and oxblood warm without becoming a chalet cliché?
3. Does the editorial serif add distinction while the sans keeps booking and operations easy to use?
4. Is the image-led home threshold confident even while honestly showing that real property photography is missing?
5. Does the integrated booking entry feel part of the hospitality experience without weakening form clarity?
6. Have the Maison Kléber principles been translated rather than copied?
7. Do availability, quote change, terms and disabled payment remain as clear as round 1?
8. Are transition, verification, confirmation and manual-review payment states still unmistakable?
9. Do the account and welcome views feel more personal and premium without obscuring actions or protected content?
10. Does the owner workspace remain operational and alert-first rather than visually over-themed?
11. At 320 px, does the visual richness reflow cleanly without sacrificing reading order, controls or fixture warnings?
12. What named visual revisions, if any, are required before approving round 2 for the walking skeleton?

## Gate boundary

Approval selects the visual direction for implementation. It does not approve publishable facts, media, translations, prices, policies, legal/accounting wording, provider behavior or production readiness. Final visual approval remains blocked by the real content and media inventory in `../content-media-checklist.md` (`ACC-009`).

