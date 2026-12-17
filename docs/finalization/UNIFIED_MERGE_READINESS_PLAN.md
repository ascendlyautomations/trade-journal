# Unified Merge Readiness Plan

**Date:** 2026-12-16  
**Current tips:** `origin/main` = `8a680853` · `release/finalization-rc1` = `4f872cec` · `work/phase3-data-parity` = `e4fff0a9`  
**Approval gate:** No merge/push/deployment authorized by this document.

---

## Recommended approach

| Option | Fit | Verdict |
|--------|-----|---------|
| **A. Promote RC1 after validation** | `main` is **ancestor** of RC1 (0 unique commits on `main`) | **Recommended** |
| **B. Fresh branch from `main` + cherry-pick** | High conflict cost (~900 web files); duplicates existing RC integration | **Reject** |
| **C. Split backend vs web deploy** | Release A already on prod; Release B + P4-17 need controlled DB track | **Required** for production safety |

**Unified codebase** = fast-forward `main` to RC1 tip (or merge RC1 → `main`) **after** gates below.  
**Production deploy** = separate manifests for DB, Vercel, and optional iOS.

---

## Phase 0 — Preconditions (no Git writes)

| Step | Action | Owner |
|------|--------|-------|
| 0.1 | Confirm App Store build origin (`8a680853` vs newer TestFlight from RC1) | Product/Ops |
| 0.2 | Read-only prod `schema_migrations` reconcile vs [MIGRATION_EXECUTION_PLAN.md](./MIGRATION_EXECUTION_PLAN.md) | DBA |
| 0.3 | Complete staging P4-17 manual RLS ([PHASE_2C_REPORT.md](./PHASE_2C_REPORT.md)) | Operator |
| 0.4 | Run staging HTTP regressions `npm run test:release-a-regression` with app URL | Eng |

---

## Phase 1 — Source integration (Git)

### 1.1 Merge `work/phase3-data-parity` into RC1

| Item | Detail |
|------|--------|
| Commits | `f1db1d63`, `14479be4`, `bdcb26da`, `e4fff0a9` |
| Conflicts | **Low** — touches dashboard analytics, `package.json`, docs |
| Tests | `npm run test:parity-v1`, `npm run test:analytics-phase1b` |
| Acceptance | PAR-002 guard + fixtures on RC tip |

### 1.2 Unify `main` with RC1

```text
# Proposed sequence (operator executes when approved):
git checkout main
git merge --ff-only release/finalization-rc1   # expected: FF to 4f872cec (+ phase3 if merged)
```

| Expected | |
|----------|---|
| Conflicts | **None** (FF) if `main` unchanged at `8a680853` |
| Rollback | `git reset --hard 8a680853` on integration branch only — **not** prod deploy |

**Distinct from deploy:** Merging Git does **not** apply migrations or change Vercel env.

### 1.3 Tags / release branch hygiene

| Action | Purpose |
|--------|---------|
| Tag `unified-rc1-YYYYMMDD` at merged SHA | Rollback pointer |
| Keep `release/finalization-rc1` until prod validated | Checkpoint |

---

## Phase 2 — Staging backend (hosted SQL)

Order from [`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`](../security/FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md) — **staging already past most steps except P4-17 RLS**:

| Order | Migration / step | Staging state | Action |
|-------|------------------|---------------|--------|
| 1 | Verify no re-apply P4-11 / B1 / B2 | Applied | **Skip** |
| 2 | `20261217120002` helpers | Applied | Verify idempotent only |
| 3 | Manual P4-17 RLS | **Missing** | **BLOCKER** — SQL Editor owner |
| 4 | Enable typing flag on staging Vercel | Off | After step 3 |

**Fresh production** (future): manifest order through B2; `17120000` no-op decision before greenfield CLI.

---

## Phase 3 — Staging web (Vercel preview)

| Step | Config | Flags |
|------|--------|-------|
| 3.1 | Point preview to staging Supabase | Unchanged refs |
| 3.2 | Backend V2 ladder | `supabase/staging/phase3-backend-v2-flags.env.example` — **incremental**, not all at once |
| 3.3 | Private media | OFF until B1 RTV with TestFlight |
| 3.4 | Analytics V3 / Calendar V2 | ON for parity tests only |

**Tests:** HTTP regressions, manual iOS TestFlight against staging, fixture owner wp000e.

---

## Phase 4 — Production backend

| Track | Contents | iOS 1.1 safe? |
|-------|----------|---------------|
| **4A — Already live** | Release A through P4-11 | **CONDITIONAL** — monitor EXECUTE |
| **4B — Release B** | B1, B2, `17120002`, manual P4-17 | **BLOCKER** for private-only media; helpers/RLS OK with flags OFF |

**Migration order (prod):** Same as manifest §C — **do not** apply B1 until rollback + iOS plan signed.

**Rollback:** `ROLLBACK_CHECKPOINTS.md`, flag disable, migration rollbacks where present (B1 only if no private rows).

---

## Phase 5 — Production web (Vercel)

| Step | Requirement |
|------|-------------|
| 5.1 | Build from unified `main` SHA |
| 5.2 | **Keep** `NEXT_PUBLIC_TRADETRAXS_PRIVATE_*` **OFF** until Release B approved |
| 5.3 | Backend V2 analytics flags **OFF** initially (match documented prod conservative posture) |
| 5.4 | `feed` + `messages` remain ON (defaults) |
| 5.5 | Deploy **after** DB track 4A verified; optional **before** 4B if no new schema deps in build |

**Rollback:** Redeploy previous Vercel deployment; env `0` on new flags.

---

## Phase 6 — iOS (no redesign)

| Scenario | Action |
|----------|--------|
| Git unified code only | **No** App Store submission required |
| Release B media on prod | **TestFlight** with dual-stack per [PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md](../security/PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md) |
| P4-17 typing on prod | TestFlight + private channel support |

---

## Expected conflicts (if not fast-forward)

| Area | Risk | Mitigation |
|------|------|------------|
| `lib/database.types.ts` | Medium | Regenerate from staging after Agent 1 / types sync |
| `package.json` scripts | Low | Merge script unions |
| Finalization docs | Low | Keep MASTER tracker single editor |

If `main` advances independently: expect conflicts in `docs/security/*`, `package.json` — **not** iOS core.

---

## Environment configuration checklist

| Variable class | Prod initial | Notes |
|--------------|--------------|-------|
| Supabase URL/keys | Production project | Unchanged |
| Release B private flags | **OFF** | [`ENVIRONMENT_FLAG_MATRIX.md`](./ENVIRONMENT_FLAG_MATRIX.md) |
| Backend V2 `NEXT_PUBLIC_*` | Conservative | iOS unaffected |
| Staging guards on OAuth | Retain on RC1 | Prevents prod mis-wire in dev |

---

## Staging test matrix (minimum before prod web)

| Test | Command / method |
|------|------------------|
| Release A contracts | `npm run test:release-a-units` |
| Release A HTTP | `npm run test:release-a-regression` |
| Analytics phase 1b | `npm run test:analytics-phase1b` |
| Parity fixtures | `npm run test:parity-v1` (after phase3 merge) |
| iOS device smoke | Dashboard V3, DM media, rooms, broker, billing |
| P4-17 typing | After manual SQL + flag |

---

## Rollback checkpoints

| SHA / label | Purpose |
|-------------|---------|
| `8a680853` | Production `main` / Release A |
| `4f872cec` | RC1 pre-unification |
| `RC1-EXEC-01-MIGRATION` (`3be21444`) | P4-17 helpers file |
| Tags | Operator-created post-merge |

---

## Findings classification (integration-critical)

| ID | Finding | Class |
|----|---------|-------|
| INT-01 | `main` ⊆ RC1 | **PASS** |
| INT-02 | Phase3 branch not on RC1 | **CONDITIONAL** — merge first |
| INT-03 | P4-17 RLS missing staging | **BLOCKER** for typing |
| INT-04 | B1/B2 on staging, not prod | **CONDITIONAL** — deploy order |
| INT-05 | `17120000` duplicate P4-11 on greenfield | **CONDITIONAL** — no-op EXEC-02 |
| INT-06 | Ledger filename skew staging | **RTV** read-only prod ledger |
| INT-07 | Full RC1 web prod deploy | **BLOCKER** until finalization sign-off |
| INT-08 | App Store 1.1 + Release A backend | **CONDITIONAL** RTV |
| INT-09 | App Store 1.1 + Release B forced private media | **BLOCKER** |

---

## Explicit answers

1. **Local source integration safe?** **CONDITIONAL** — mechanically safe via FF; merge phase3; run tests.  
2. **Staging deploy safe?** **CONDITIONAL** — complete P4-17 manual step.  
3. **Production backend safe (full)?** **BLOCKER** for Release B; Release A subset already deployed.  
4. **Production web safe (full RC1)?** **BLOCKER** — pending staging RTV and ops matrix.  
5. **App Store without update?** **CONDITIONAL** — **yes** with Release A + flags OFF; **no** with B3/private-only without dual-stack.

**Stop** — await human integration approval.