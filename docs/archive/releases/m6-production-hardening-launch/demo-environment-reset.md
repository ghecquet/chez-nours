# Local demo environment reset

Date: 2026-11-05

- The previous local state directory was moved, not deleted, to `/private/tmp/chez-nours-demo-before-reset-20261105`.
- A fresh `walking-skeleton/server/.tmp` was created and the server restarted with `.env.local`.
- Health check: `GET /health` returned HTTP 200.
- Full regression: **138/138 passed**.
- Chrome browser suite: **10/10 passed**.
- Beds24 remains read-only for the normal site branch.
- `?local-demo=1` now explicitly selects synthetic fixtures through the demo capability header, so local Stripe test checkout is available without enabling live inventory.
