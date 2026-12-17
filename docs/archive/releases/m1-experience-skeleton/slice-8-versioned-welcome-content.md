# M1 slice 8 — versioned trilingual welcome-content simulator

This slice implements the representative versioned guest-content item required by the M1 plan and `FUN-055`. The owner portal itself is French-only, per the human's direction. The owner can edit a sample welcome-message title and body in French, English, and Spanish, with a live preview, all-locale completeness validation, simulated publication, and rollback.

The fixture copy is an explicit placeholder and makes no property claims. Slice 8 first implemented editing, preview, version history, publish, and rollback in browser memory. Slice 9 moved the published history to local SQLite; unsaved draft edits remain in browser memory. Preview rendering treats field contents as text. Nothing is published to the public site.

The editor follows the approved white-led Cormorant/Jost visual baseline, sits below the operations overview, uses three responsive locale fieldsets, and preserves visible keyboard focus. Design notes are in `../../design/m1-owner-content-editor.md`.

`node --check walking-skeleton/public/app.js` and `git diff --check` pass. Tests and independent QA were not run; no slice acceptance or M1 acceptance is claimed. Production content lifecycle, public site activation, scheduled activation, and real approved guest content remain open requirements.
