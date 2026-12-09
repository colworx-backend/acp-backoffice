# ACPlus Backoffice constraints

Copied from product brief — do not weaken without explicit approval.

1. Reachable over **Tailscale only** (not public internet).
2. Does **not** run in the background — no cron/always-on scrapers; load when a page is opened or refreshed.
3. Lightweight DB reads only (short queries; connect → read → close).
4. **Never writes to Database.**
5. **Never writes to GitHub Repos.**
6. Repo/project stays **private**.
7. Login always required.
8. View-only for delivery team (support, ops, product, engineering).
