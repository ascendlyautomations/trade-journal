# P2-005 — Local browser verification checklist

Use staging-connected `.env.local` and all five journal Backend V2 flags from [113-p2-005-implementation-report.md](./113-p2-005-implementation-report.md).

**Accounts:** WP-000E primary Pro synthetic user (credentials in `supabase/staging/fixtures`, gitignored).

**Do not:** Run AI analysis, Stripe checkout, broker connect, or email flows.

| Step | Route / action | Pass criteria |
|------|----------------|---------------|
| 1 | Login | Session hydrates; no production Supabase URL |
| 2 | `/dashboard` | KPIs load; 30d / custom / copy filters change numbers without full-page hang |
| 3 | `/calendar` | Month grid; switch **year**; drilldown day loads trades |
| 4 | `/trades` | Page 1 ≤40 rows; load more; copy filter works |
| 5 | `/trade/[id]` | Owner comparison section loads cohort rows (not placeholder) |
| 6 | `/scorecard` | Metrics render for scope |
| 7 | `/psychology/analytics` | Report cards; empty states when insufficient data |
| 8 | `/analyst` | Trade list ≤40 until **Load more** |
| 9 | Withdrawals / expenses | Open pages; no `fullHistory` spinner on app shell |
| 10 | Revisit routes | No duplicate full journal download in Network tab |
| 11 | Logout / second user | No cross-user trade rows |

**Performance:** Record Network summary (request count, transfer size) for steps 2–4 cold vs warm navigation. Redact auth headers if saving HAR.