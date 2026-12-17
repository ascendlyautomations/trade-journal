# Phase 1 Report — Repository Reconciliation

**Completed:** 2026-12-16  
**Branch:** `release/finalization-rc1` @ `39b034e1`  
**Auditor references:** [`docs/audit/`](../audit/SYSTEM_AUDIT.md), [`MIGRATION_RECONCILIATION.md`](../audit/MIGRATION_RECONCILIATION.md), [`PRIORITIZED_BACKLOG.md`](../audit/PRIORITIZED_BACKLOG.md)

---

## 1. Checkpoints established

| Checkpoint | SHA |
|------------|-----|
| Pre-audit backup tip | `2c573065` |
| Post-audit backup (`docs/audit/` only) | `8b080ecd` |
| RC1 after `main` merge | `39b034e1` |
| `origin/main` (unchanged) | `8a680853` |

Uncommitted changes before Phase 1: **none** (only untracked `docs/audit/`, now committed on backup).

Branches **not** deleted or overwritten: `backup/dec-14-2026` remains at `8b080ecd` (audit commit); RC1 is separate.

---

## 2. Production divergence review (`main` \ `backup`)

No new commits on `origin/main` since audit (`8a680853` still tip).

| Commit | Category | Summary |
|--------|----------|---------|
| `c14a26c1` | Security + SQL + docs + tests | Release A migrations (8 files), broker BFF hardening, entitlement/admin/4A/B0 tests, staging regression scripts, security doc bundle |
| `7dadd4c8` | App fix | Remove duplicate `lib/server/tradovateManualImportHold.ts` — canonical hold logic stays under `lib/integrations/tradovate/` |
| `3741e12c` | Docs | Initial `RELEASE_A_READINESS_REPORT.md` |
| `8a680853` | Docs | Preflight appendix to readiness report |

**Already on backup before merge:** Equivalent security libs/migrations from staging line (audit noted byte-identical samples). **Gap closed by merge:** `20261217120001_*` P4-11 split migration + rollbacks + Release A npm scripts in `package.json`.

---

## 3. Merge result

```
git checkout release/finalization-rc1   # from 8b080ecd
git merge origin/main                   # → 39b034e1
```

- **Merge-base with `main`:** `8a680853` (full Release A ancestry included)
- **Conflicts:** 5 files — all resolved (see [`CHANGE_LOG.md`](CHANGE_LOG.md))
- **Authorization / subscription semantics:** Not weakened — staging guards are no-op when integrations enabled; broker rate limits preserved from Release A
- **P4-11 file from prod:** Added without removing `20261217120000_*`

---

## 4. Migration reconciliation proposal (no SQL executed)

**Constraint:** Production already applied Release A set per [`PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md`](../security/PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md). **Do not re-apply** or rewrite applied migration bodies.

### 4.1 Production truth (immutable)

| Order | Applied file (prod) | RC1 repo state after Phase 1 |
|-------|---------------------|------------------------------|
| 1–7 | `20261212000000` … `20261216120000` (B0) | Present |
| 8 | `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` | **Added** via merge |
| — | B1/B2/P4-17 | **Not on prod** |

### 4.2 Coexistence issue — `AUD-MIG-002` / `BL-P0-02`

RC1 now contains **both**:

- `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` — **production-applied** P4-11 narrow scope  
- `20261217120000_messaging_social_p4_11_17.sql` — **backup** combined P4-11 + P4-17 helper SQL  

**Risk:** Fresh database apply using lexicographic migration order runs `17120000` **before** `17120001`, potentially diverging from prod history and duplicating P4-11 semantics.

**Recommended Phase 2 approach (requires explicit approval before file edits):**

1. **Do not modify** `20261217120001_*` or any migration row prod already recorded.
2. **Split `17120000`:** Extract P4-17-only DDL into a **new forward migration** with timestamp **after** `17120001` (e.g. `20261217120002_messaging_social_p4_17_*`), containing only deltas not already in `17120001`.
3. **Retire or replace `17120000` in repo** via one of:
   - **Option A (preferred for new envs):** Replace `17120000` file content with a no-op comment migration pointing to `17120001` + new P4-17 file — **only if** no environment has applied `17120000` under that filename; **UNVERIFIED** for staging.
   - **Option B:** Keep `17120000` for staging-only replay documentation but add manifest guard that **skips** it when `17120001` is present (operational runbook, not code).
4. **P4-17 manual:** Continue to apply `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` on hosted Realtime per manifest §D — not via migration API.
5. **Release B1/B2:** Keep files in repo; apply on staging **only** in order §C after P4-11 alignment; prod remains **off** until Release B sign-off. Web must keep private-media flags **disabled** on prod until B1 applied (`AUD-SEC-001`).

### 4.3 Phase 4A SQL file content — `BL-P0-03`

Merged `20261215120000_messaging_social_security_phase4a.sql` uses **participant helper before RPCs** (integration line order). Matches what production required after DDL reorder (`AUD-SEC-002`). **No further edit** in Phase 1.

### 4.4 Feature flags / env (Release A compatibility)

| Flag / config | Prod (documented) | RC1 implication |
|---------------|-------------------|-----------------|
| `TRADETRAXS_PRIVATE_*` / `NEXT_PUBLIC_TRADETRAXS_PRIVATE_*` | Off | Safe to deploy RC1 web to prod **only if** flags off and B1 SQL not applied |
| Entitlement enforcement | On | Unchanged |
| Backend V2 flags | Env-specific | Document matrix in Phase 2 (`BL-P1-04`) |

### 4.5 TypeScript types — `AUD-MIG-001`

Hand patches on backup remain valid (`tsc` pass). Full regen deferred to Phase 2 after staging schema canonical.

---

## 5. Outstanding decisions (approval required before Phase 2)

| ID | Decision |
|----|----------|
| **DEC-01** | Approve P4-17 split strategy for `17120000` vs `17120001` (§4.2 Option A vs B) |
| **DEC-02** | Confirm staging `schema_migrations` whether `17120000` was ever applied under current filename |
| **DEC-03** | Approve staging replay through B1/B2 or stop at Release A parity first |

---

## 6. Validation (RC1 @ `39b034e1`)

| Check | Result |
|-------|--------|
| `git diff --check` | Clean (no conflict markers) |
| `npx tsc --noEmit` | **PASS** |
| `npm run test:backend-v2` | **379/379 PASS** |
| `npm run test:messaging-social-phase4-units` | **6/6 PASS** |
| `npm run test:broker-phase3-units` | **5/5 PASS** |
| `npm run test:storage-phase4b-units` | **2/2 PASS** |
| `npm run test:prelaunch-adversarial` | **10 pass, 1 skip** |
| `npm run test:e2-005-settings` | **18/18 PASS** |
| `npm run test:propfirm` | **48/48 PASS** |
| `npm run test:achievements` | **15/15 PASS** |
| `npm run build` | **PASS** (~59s) |
| Disk after build | `.next` ~782 MiB; ~83 GiB free on Data volume |

**Not run:** Staging HTTP regressions, Xcode, `npm run lint`, push/deploy.

---

## 7. Remaining concerns

1. **Dual P4-11 migration paths** in one repo (`AUD-MIG-002`) — Phase 2 must resolve before any greenfield or staging reset.
2. **Release B code paths** present while prod DB lacks B1 (`AUD-SEC-001`) — enforce flags + deploy discipline.
3. **Staging guards on broker OAuth** — retained for integration/staging; verify prod env does not set `stagingExternalIntegrationsDisabled` incorrectly.
4. **`backup/dec-14-2026`** does not include merge commit — only RC1 does; update backup pointer only when intentional.

---

## 8. Can Phase 2 begin?

**Conditionally yes** for **planning and staging-only** work:

- **Safe to start:** Staging migration inventory (`DEC-02`), typegen prep, HTTP regression dry-run planning, documenting Vercel env matrix.
- **Blocked until `DEC-01` approved:** Any edit to `20261217120000_*` or new P4-17 forward migration file.
- **Do not** push RC1, deploy preview/prod, or apply SQL to hosted DB in Phase 2 without explicit authorization per finalization phase charter.

---

## 9. Branch state summary

| Branch | Tip | Notes |
|--------|-----|-------|
| `backup/dec-14-2026` | `8b080ecd` | Audit docs; no merge |
| `release/finalization-rc1` | `39b034e1` | **Integration RC** |
| `origin/main` | `8a680853` | Production reference (remote unchanged) |
| `origin/backup/dec-14-2026` | `2c573065` | Remote backup lags local audit commit (local not pushed per restrictions) |