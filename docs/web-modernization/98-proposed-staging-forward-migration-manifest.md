# 98 — Proposed Staging Forward Migration Manifest

**Date:** 2025-12-02  
**Package:** WP-000B  
**Status:** **Proposal only — NOT approved for apply**  
**Production ledger max (verified):** `20261128002903` — `profile_insights_engagement_schema_audit`  
**Baseline assumption:** Production schema-only pg_dump through ledger max is applied to staging **before** any forward SQL.

Parent: [95-wp-000b](./95-wp-000b-staging-schema-restoration-report.md).

---

## 1. Policy

| Rule | Detail |
|------|--------|
| Do not replay 512 repo migrations | Use pg_dump baseline instead |
| Do not apply forward SQL in WP-000B | PO approval required per manifest entry |
| Stale `forward_migrations.manifest` | Still lists 9 files from **20261024** snapshot — those objects are **already on production** via legacy/untracked apply; **do not reapply** after fresh baseline |
| Republished duplicates | Prod ledger `20261128002903` may correspond to repo `20261128150000_*` — treat as same logical change; apply **at most one** variant after diff review |

---

## 2. Migrations after production ledger max (repo-only)

**Count:** 18 files with timestamp **>** `20261128002903`.  
**Production deployment:** **Not on** `supabase_migrations.schema_migrations` as of WP-000B preflight.

| # | Identifier | Purpose | Dependencies | Prod status | Staging applicability | Side-effect notes | Native iOS |
|---|------------|---------|--------------|-------------|----------------------|-------------------|------------|
| 1 | `20261128120000_profile_insights` | Profile insights schema/RPC foundation | Profile analytics tables | Not deployed | Web V2 profile insights | Low — SQL/RPC only | May add RPC contracts — verify iOS profile if wired |
| 2 | `20261128140000_profile_insights_bootstrap_fixes` | Bootstrap RPC fixes for insights | (1) | Not deployed | Same | Low | RPC signature parity |
| 3 | `20261128150000_profile_insights_engagement_schema_audit` | Engagement schema audit (repo republish) | (1)-(2) | **Equiv** to prod `20261128002903` | Apply only if diff vs baseline shows gap | Low | Audit columns only |
| 4 | `20261128160000_story_private_storage_audit_corrective` | Story private storage RLS/path corrective | Storage policies baseline | Not deployed | Stories / vault paths | Medium — storage paths | iOS stories if using same buckets |
| 5 | `20261128200000_account_lifecycle_eval_graduation` | Account lifecycle graduation rules | Account lifecycle tables | Not deployed | Settings / account state | Low–medium — triggers? | Onboarding lifecycle |
| 6 | `20261128210000_profile_insights_custom_date_range` | Custom date range for insights RPCs | (1)-(3) | Not deployed | Profile Web V2 | Low | RPC params |
| 7 | `20261128220000_story_viewer_has_seen_bootstrap` | Story viewer seen-state bootstrap | Stories schema | Not deployed | Stories Web V2 | Low | Parity with iOS story viewer |
| 8 | `20261128233000_ai_coach_server_persist` | Server-side AI coach conversation persist | `20261128230000` (ordering) | Not deployed | AI Analyst Web V2 | Low — new tables | iOS coach if shared backend |
| 9 | `20261128230000_ai_coach_conversations` | AI coach conversation tables | Baseline | Not deployed | AI Analyst | Low | Same |
| 10 | `20261128240000_ai_coach_attachments_storage` | Coach attachment storage bucket/policy | Storage baseline | Not deployed | AI attachments | Medium — storage | Attachment upload paths |
| 11 | `20261128250000_feed_reel_linked_trade_overlay` | Feed reel ↔ trade overlay | Feed schema | Not deployed | Feed Web V2 | Low | Feed reel cards |
| 12 | `20261128260000_feed_bootstrap_reel_trade_definer_fix` | Security definer fix for feed bootstrap | Feed RPCs | Not deployed | Feed | Low | RPC security |
| 13 | `20261129130000_feed_rotating_rank_repeat_exposure` | Feed ranking repeat exposure | Feed migrations | Not deployed | Feed | Low | Ranking parity |
| 14 | `20261129140000_feed_v2_bootstrap_volatile_for_snapshots` | Feed V2 bootstrap volatile flags | Feed V2 | Not deployed | Feed Web V2 | Low | Bootstrap payload |
| 15 | `20261129150000_trade_summary_json_session_field` | Trade summary JSON session field | Trade summary RPC | Not deployed | Trades / IMP-03 | Low | **Trade summary contract** — coordinate native |
| 16 | `20261129170000_conversation_member_preferences_inbox_pin_column` | Inbox pin column on member prefs | Messages schema | Not deployed | Messages Web V2 | Low | DM inbox if shared |
| 17 | `20261129220000_account_show_in_dropdowns_combined_analytics` | Account dropdown visibility in analytics | Analytics/account RPCs | Not deployed | Dashboard analytics | Low | Analytics parity |
| 18 | `20261129230000_analytics_dashboard_multi_preset_combined_visibility` | Multi-preset combined visibility | (17), dashboard RPCs | Not deployed | Dashboard Web V2 | Low | Analytics parity |

**Note:** Rows 8–9 are ordered by filename timestamp; apply `20261128230000` before `20261128233000` when executing.

---

## 3. Web V2 critical path (suggested priority)

For **browser Pass 1 RTV** after baseline restore (separate approval):

1. Feed stack: 11 → 12 → 13 → 14  
2. Profile insights: 1 → 2 → 6 (skip 3 if baseline already matches prod audit)  
3. Trade summary: 15  
4. Dashboard analytics: 17 → 18  
5. Messages pin: 16  
6. AI coach: 9 → 8 → 10  
7. Stories: 4, 7  
8. Account lifecycle: 5  

---

## 4. Side-effect assessment (forward apply)

None of the 18 files are primarily pg_cron installers (per grep sample). Still run per-migration:

- `rg 'cron.schedule|net.http'` on each file before apply
- `run-verify.sh forward` after approved batch

---

## 5. Proposed manifest file (for `forward_migrations.manifest` refresh)

**Do not commit or apply until PO approves WP-000C (or equivalent).**

```
# REPLACE stale 20261024 section after baseline verify — proposal 2025-12-02
# skip: all files <= production ledger max (in baseline dump)
# skip: republish duplicate if baseline matches prod:
skip:supabase/migrations/20261128150000_profile_insights_engagement_schema_audit.sql

supabase/migrations/20261128120000_profile_insights.sql
supabase/migrations/20261128140000_profile_insights_bootstrap_fixes.sql
supabase/migrations/20261128160000_story_private_storage_audit_corrective.sql
supabase/migrations/20261128200000_account_lifecycle_eval_graduation.sql
supabase/migrations/20261128210000_profile_insights_custom_date_range.sql
supabase/migrations/20261128220000_story_viewer_has_seen_bootstrap.sql
supabase/migrations/20261128230000_ai_coach_conversations.sql
supabase/migrations/20261128233000_ai_coach_server_persist.sql
supabase/migrations/20261128240000_ai_coach_attachments_storage.sql
supabase/migrations/20261128250000_feed_reel_linked_trade_overlay.sql
supabase/migrations/20261128260000_feed_bootstrap_reel_trade_definer_fix.sql
supabase/migrations/20261129130000_feed_rotating_rank_repeat_exposure.sql
supabase/migrations/20261129140000_feed_v2_bootstrap_volatile_for_snapshots.sql
supabase/migrations/20261129150000_trade_summary_json_session_field.sql
supabase/migrations/20261129170000_conversation_member_preferences_inbox_pin_column.sql
supabase/migrations/20261129220000_account_show_in_dropdowns_combined_analytics.sql
supabase/migrations/20261129230000_analytics_dashboard_multi_preset_combined_visibility.sql
```

---

## 6. iOS compatibility summary

| Risk | Migrations |
|------|------------|
| RPC signature / bootstrap changes | Feed 11–14, profile insights 1–2–6, trade summary **15** |
| Storage policy | 4, 10 |
| Low / internal | Analytics 17–18, lifecycle 5 |

**Recommendation:** Run native smoke on Trade Summary + Feed bootstrap after forward apply batch; no iOS repo changes in WP-000B.

---

## 7. Approval checklist (PO)

- [ ] Baseline restore verified ([96](./96-staging-schema-parity-verification.md))
- [ ] Hardening + side-effect gates ([97](./97-staging-side-effect-isolation-assessment.md))
- [ ] Approve manifest subset for Web V2 RTV
- [ ] Authorize `apply-forward-migrations.sh` (if used) with `TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq`