# 97 — Staging Side-Effect Isolation Assessment

**Date:** 2025-12-02  
**Package:** WP-000B / WP-000C  
**Assessment type:** **Post-alignment** (baseline restored 2025-12-02)  
**Staging target:** `vasclfbyzwlhngbiwiaq`

Parent: [95-wp-000b](./95-wp-000b-staging-schema-restoration-report.md).

---

## 1. Scope

Identify external execution paths that could fire **during or immediately after** schema restore, before hardening completes.

**Sources reviewed:**

- `supabase/staging/scripts/export-production-schema.sh` / `split-managed-schema-dump.py`
- `restore-staging-schema.sh`, `post-restore-hardening.sql`
- `docs/SIDE_EFFECT_GATES.md`
- Representative `supabase/migrations/*` (pg_cron, pg_net, LiveKit, Stripe, broker, analytics)

**Not reviewed:** Live export files (not generated — credentials blocked).

---

## 2. Schema-only export boundaries

| Included in baseline dump | Excluded / mitigated |
|---------------------------|----------------------|
| `public` + `demo` DDL | Row data (`COPY`/`INSERT` blocked by validators) |
| Filtered auth signup trigger + storage policies | Full `auth.users` / sessions |
| Function bodies referencing HTTP/cron | `cron.job` **row data** (not in schema-only dump) |
| `pg_cron` / `pg_net` extension definitions | Production vault secrets |

**Residual risk:** `CREATE FUNCTION` bodies may contain hardcoded `https://www.tradetraxs.com/...` URLs. They do **not** self-execute on restore unless invoked by triggers or scheduled jobs.

---

## 3. External execution paths (production codebase)

| Category | Evidence in migrations / DDL | Restore-time risk | Post-restore risk | Mitigation |
|----------|------------------------------|-------------------|-------------------|------------|
| **pg_cron → BFF** | `weekly_trading_report_push_schedule`, `livekit_outbox_event_driven`, `trade_room_broadcast_disconnect_check`, `account_deletion_recovery_period`, `product_analytics_phase1` purge | **Low** — job table data not in schema-only dump | **Medium** if operator runs migrations that call `cron.schedule` or copies prod data | `post-restore-hardening.sql` unschedules all jobs; dashboard disable crons |
| **pg_net HTTP** | `net.http_get` in weekly reports, account deletion, LiveKit outbox processors | **Low** on bare restore | **High** if cron jobs exist + config rows populated | Hardening + empty config tables; no `private.scheduled_*` seed |
| **Hardcoded prod web URL** | Comments/SQL defaults reference `www.tradetraxs.com` API routes | **Low** | **Medium** if cron+config present | Pre-restore grep on artifacts; staging Auth URL config in dashboard |
| **Broker auto-sync** | `broker_integration_*` tables + worker | **Low** (no tokens) | **Low** until credentials seeded | Hardening sets `auto_sync_enabled = false` |
| **Stripe** | Profile columns / RPCs read `stripe_customer_id` | **Low** | **Medium** if staging uses prod Stripe keys in Vercel | **Out of scope WP-000B** — use test keys when wiring app |
| **LiveKit / OBS** | Broadcast ingress leases, outbox crons | **Low** on schema-only | **Medium** with cron+secrets | Unschedule crons; no OBS ingress without staging LiveKit |
| **Email / push** | Auth SMTP, notification preferences | **Low** without users | **Medium** after test signups | Dashboard Auth email sink (SIDE_EFFECT_GATES) |
| **Database webhooks** | Dashboard-configured (not in pg_dump) | **Low** | **Operator** | Audit staging dashboard webhooks |
| **Event triggers** | No Supabase event triggers found in migration grep sample | **Low** | **Low** | Re-grep artifacts if added |

---

## 4. Mandatory pre-restore artifact grep (operator)

After `export-production-schema.sh`, before `restore-staging-schema.sh`:

```bash
APP=supabase/staging/artifacts/schema_application.sql
PLAT=supabase/staging/artifacts/schema_platform_custom.sql

rg -n 'cron\.schedule|net\.http|pg_net|tradetraxs\.com|stripe|livekit' "$APP" "$PLAT" || true
rg -n '^COPY |^INSERT INTO' "$APP" "$PLAT" && echo 'FAIL: row data' && exit 1
```

**Stop conditions:**

- Unexpected `COPY` / customer `INSERT` (validators should already fail).
- Active `SELECT cron.schedule(` in non-comment SQL **outside** function bodies — rare; manual review.
- Embedded API keys or bearer tokens in SQL comments — redact before staging.

---

## 5. Hardening and dashboard gates

### 5.1 SQL hardening (`post-restore-hardening.sql`)

- `update broker_integration_account_sync set auto_sync_enabled = false`
- `update broker_integration_connections set listener_status = 'stopped'`
- `cron.unschedule` all jobs when `pg_cron` present

**Must run immediately after restore** — not automated in `restore-staging-schema.sh`.

### 5.2 Dashboard / hosting (`SIDE_EFFECT_GATES.md`)

Update mental model: staging project ref is **`vasclfbyzwlhngbiwiaq`**, not legacy `hxlcvffvyadlxcsqxxoy`.

Checklist items still apply: Auth email sink, staging-only OAuth, Stripe test mode, Vercel cron off, no tradovate worker against staging until sandbox tokens.

---

## 6. Safe restoration guarantee (WP-000B verdict)

| Question | Answer |
|----------|--------|
| Can schema-only restore copy production customer rows? | **No** (by design + validators) |
| Can cron fire during `psql -f` restore? | **Unlikely** (no `cron.job` data; DDL does not re-run historic `cron.schedule` blocks from migrations) |
| Can staging call production BFF without further ops? | **Only if** jobs/config/secrets are later populated — mitigate via hardening + dashboard |
| Is post-restore hardening alone sufficient? | **No** — must run **immediately** after restore; dashboard gates before traffic |

**Proceed with restore after credentials:** **Conditional yes**, subject to artifact grep pass and immediate hardening.

**WP-000B execution:** Schema restore **complete** on `vasclfbyzwlhngbiwiaq`.

**WP-000C mitigations applied:**

| Control | Status |
|---------|--------|
| `post-restore-hardening.sql` / broker flags | Applied at restore + idempotent in `005` |
| `private.*` config INSERT revoked | Applied (`005_wp000c_staging_integration_isolation.sql`) |
| `set_weekly_report_push_config` EXECUTE revoked (non-owner) | Applied (`005`) |
| `pg_cron` jobs | **None** — extension absent on branch |
| `pg_net` dispatch | **Inert** — no config rows; triggers no-op |
| `auth.users` | **0** |
| `storage.objects` | **0** |

**Residual (operator):** staging Supabase dashboard webhooks, Auth SMTP sink, Vercel env keys (Stripe/LiveKit/CRON) — see `SIDE_EFFECT_GATES.md`. SECURITY DEFINER functions referencing `tradetraxs.com` remain in schema; invocation requires credentials + config not present on staging.

---

## 7. References

- `supabase/migrations/20261114184649_weekly_trading_report_push_schedule.sql` — pg_cron + pg_net → production API host
- `supabase/migrations/20261116220000_account_deletion_recovery_period.sql` — scheduled deletion via pg_net
- `supabase/migrations/20261105160000_livekit_outbox_event_driven.sql` — LiveKit outbox cron
- `supabase/staging/scripts/full-clone/post-restore-hardening.sql`