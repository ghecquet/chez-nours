# M1 slice 9 — persistent synthetic welcome-content versions

This increment replaces browser-only published welcome history with records in the ignored local SQLite database. The French-only owner interface still edits one explicitly synthetic guest-facing item in French, English, and Spanish; an unsaved draft remains in the current browser tab.

The owner API returns the current snapshot and version history with publication timestamps and a canonical SHA-256 for each version. A strict SQLite table enforces unique sequence numbers and append-only rows through database triggers. Each publish requires a matching `expectedVersion`, complete bounded content in all locales, CSRF, owner AAL2, and fresh authentication. A competing update returns `409 VERSION_CONFLICT`; the editor refreshes the snapshot and preserves the unsaved draft. Rollback copies an earlier version into a new numbered row, records the source version, and never rewrites prior history. Audit metadata includes version/source/hash but not the content text.

The sample content is a placeholder and is not served on public or guest pages. Persistence is local to this ignored demo database and is not evidence of production storage, backup, or recovery readiness.

`node --check` for the changed JavaScript modules and `git diff --check` pass. Automated/browser tests and independent QA were not run; no slice acceptance or M1 acceptance is claimed. M0 provider gates and the full `BEF-005`/`BEF-006` evidence remain open.
