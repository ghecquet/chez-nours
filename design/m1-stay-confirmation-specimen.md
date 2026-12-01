# M1 guest document specimen — design note

## Purpose

Give a signed-in guest one tangible document action while keeping legal documents, payment evidence, and real booking facts out of the walking skeleton. This advances the M1 representative-document state and the deterministic specimen portion of `BEF-005`.

## Guest account treatment

- Extend the existing document section with one quiet, full-width download action and a nearby status line for the generated specimen's sequence and SHA-256.
- Keep the approved white-led Cormorant/Jost visual baseline. The document action is subordinate to the reservation and protected arrival information.
- Use the current guest language to create a French, English, or Spanish copy. The owner interface is not involved.
- Label the action and generated document as a non-issued specimen that is neither an invoice nor a receipt and proves no booking or payment.

## Artifact

- Generate a standalone semantic HTML document with no scripts, remote fonts, or external assets. The guest may save it or print it to PDF locally.
- Include only the synthetic reservation reference, stay dates, illustrative total, specimen sequence, and generation timestamp. Exclude guest contact details and property access information.
- Store the exact rendered HTML and SHA-256 once per synthetic reservation and locale. Repeated requests return the same artifact; a database transaction allocates unique sequence numbers under contention.
- Database guards make stored artifacts immutable. The renderer escapes dynamic values and provides print styling without changing document contents.

## Accessibility

Use a document language attribute, one primary heading, semantic labeled data rows, readable contrast, screen-reader text for the non-legal status, visible keyboard focus on the account action, and an announced result/error message. This HTML specimen does not close future PDF tagging or legal-document requirements.
