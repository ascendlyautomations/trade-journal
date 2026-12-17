# Migration Reconciliation

**Sources:** `supabase/migrations/*.sql`, `docs/security/FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`, `docs/security/PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md`, `docs/security/PRODUCTION_READONLY_SECURITY_ASSESSMENT.md`.  
**No production or staging database was queried in this audit.**

---

## Environment references (from documentation)

| Environment | Project ref (docs) | Schema state |
|-------------|-------------------|--------------|
| Production | `fobudrkniacatvilbofw` | Release A **8** migrations applied 2026-12-13 per deployment report |
| Staging | `vasclfbyzwlhngbiwiaq` | Documented as having **B1** and broader stack for regressions — **UNVERIFIED** current tip |
| Local repo (`backup/dec-14-2026`) | — | **524** migration files; **12** dated `202612*` security-era files |

---

## Release A — production-applied set (documented)

| Order | Migration file (approved) | Prod `schema_migrations` version (report) | On `main` tree | On `backup` tree |
|-------|-------------------------|-------------------------------------------|----------------|------------------|
| 1 | `20261212000000_trading_preferences_free_tier_enforcement.sql` | `20261214014244` | Yes | Yes |
| 2 | `20261213120000_entitlement_security_phase1.sql` | `20261214014249` | Yes | Yes |
| 3 | `20261214120000_admin_security_phase2.sql` | `20261214014300` (retry name) | Yes | Yes |
| 4 | `20261214140000_broker_security_phase3.sql` | `20261214014253` | Yes | Yes |
| 5 | `20261215120000_messaging_social_security_phase4a.sql` | `20261214063811` | Yes | Yes |
| 6 | `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` | `20261214063845` | Yes | Yes |
| 7 | `20261216120000_storage_b0_legacy_policy_cleanup.sql` | `20261214063855` | Yes | Yes |
| 8 | `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` | `20261214063902` | **Yes** | **No** — backup has combined `20261217120000_*` instead |

**Documented prod gaps before Release A:** No `202612*` rows; assessment ends ~`20261128002903` (`PRODUCTION_READONLY_SECURITY_ASSESSMENT.md`).

---

## Release B — in repository on `backup`, not in Release A prod

| File | Manifest section | Prod (documented) | Rollback in repo |
|------|------------------|-------------------|------------------|
| `20261216130000_storage_b1_private_media_infrastructure.sql` | B1 | Not applied | Yes |
| `20261216140000_storage_b1_private_media_path_folder_fix.sql` | B1 | Not applied | Yes |
| `20261216150000_messaging_private_media_rpc_projection.sql` | B1 | Not applied | Yes |
| `20261217120000_messaging_social_p4_11_17.sql` | P4-11 + P4-17 helpers | **Not** — prod used `17120001` only | Partial / see rollbacks dir |
| `20261217130000_storage_b2_private_media_ref_migration.sql` | B2 tooling | Not applied | Yes |

**Manual (not migration API):** `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` — **UNVERIFIED** applied anywhere.

---

## Dependency order (canonical — full program)

From `FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` §C — apply sequentially through B2 before batch jobs. **Production stopped at step 7 + P4-11 split (step 8 Release A variant).**

---

## TypeScript type drift (`lib/database.types.ts`)

| Item | Status |
|------|--------|
| Full `supabase gen types` from staging canonical schema | **NOT VERIFIED** recent |
| Hand-maintained RPC/table entries (e.g. Release A/B symbols) | **PARTIALLY IMPLEMENTED** |
| Known gap: many `rpc_v1_register_private_media_*` and B2 symbols | Missing on types while present in SQL |
| Build on `backup` @ `2c573065` | Passes after hand-patches (`VALIDATION_EVIDENCE.md`) |

### AUD-MIG-001 — Type drift vs migrations

- **Severity:** P1  
- **Platform:** Web  
- **Evidence:** Prior build failures; partial manual updates  
- **Remediation:** Regenerate types after staging schema matches target manifest  
- **Acceptance:** `tsc` clean without ad-hoc casts for new RPCs  

---

## RPC signature consistency (sample)

| RPC | SQL signature (migration) | Typed in `database.types.ts` (backup) |
|-----|---------------------------|----------------------------------------|
| `admin_list_admin_user_ids()` | `returns setof uuid` | `Returns: string[]` — hand-added |
| `rpc_v1_authorize_private_media_read(text,text,uuid,uuid)` | jsonb return | Hand-added `Json` |
| `rpc_v1_register_private_media_object` | B1 migration | **Absent** from types |

Runtime uses PostgREST; types are **compile-time only** but gate releases.

---

## Storage policy consistency

| Phase | Intent | Prod (documented) | Repo |
|-------|--------|-------------------|------|
| B0 | Remove S-01 `using (true)` globals | Applied | `20261216120000_*` |
| B1 | Private buckets + registry | Not on prod | Present on backup |
| B3/B4 | Public upload sunset | **NOT IMPLEMENTED** in repo per manifest | Planned |

---

## Rollback and recovery

| Layer | Procedure | Status |
|-------|-----------|--------|
| SQL rollbacks | `supabase/migrations/rollbacks/*` for most security migrations | VERIFIED COMPLETE (files exist) |
| `20261212000000` trading preferences | No rollback file in repo | **GAP** — manual reverse documented in Release A report |
| PITR / backups | Operator confirmed before Release A | **UNVERIFIED** timestamp recorded |
| Web rollback without SQL | Documented risk — broker/table revokes remain | Known skew risk |

---

## Findings summary

### AUD-MIG-002 — P4-11 file fork (`17120001` vs `17120000`)

- **Severity:** P0  
- **Evidence:** `git ls-tree origin/main` vs backup filesystem  
- **Impact:** Cannot assume backup migrations reproduce prod history  
- **Remediation:** Treat `main` migration filenames as prod truth; forward-port P4-17 via Release B only  

### AUD-MIG-003 — B1/B2 pending on production

- **Severity:** P1  
- **Impact:** Web code on backup may reference schema prod lacks  
- **Remediation:** Feature flags off + deploy web build from Release A line until B1 apply  

### AUD-MIG-004 — Phase 4A DDL order

- **Severity:** P1  
- **Evidence:** Deployment report production DDL reorder  
- **Remediation:** Align committed SQL with applied order  

### AUD-MIG-005 — Staging bootstrap scripts vs B0

- **Severity:** P2  
- **Evidence:** Manifest notes reconcile `003_wp000c_storage_policies.sql` after B0  
- **Status:** UNVERIFIED  

---

## Deployment state summary

| Target | Migrations pending (relative to repo full manifest) | Web commit alignment |
|--------|------------------------------------------------------|----------------------|
| **Production** | B1, B2, P4-17 manual, combined `17120000` helpers | `main` @ `8a680853` |
| **backup branch** | Unknown staging replay — may expect B1+ | `2c573065` |
| **Integration goal** | Single ordered manifest + matching types | Merge `main` → `backup` first |