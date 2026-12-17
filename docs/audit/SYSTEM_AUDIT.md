# TradeTraxs — Comprehensive System Audit

**Audit date:** 2026-12-15 (America/New_York)  
**Auditor context:** Static repository review, existing security/modernization documentation, safe automated validation on branch `backup/dec-14-2026` @ `2c573065`.  
**Production reference (documented, not re-verified live):** `main` @ `8a680853`, Supabase `fobudrkniacatvilbofw`, Vercel production per `docs/security/PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md`.

This audit does **not** modify application code, databases, or infrastructure. Deployment states marked **UNVERIFIED** were not independently confirmed against hosted consoles during this pass.

---

## Executive summary

TradeTraxs is in a **split-brain release posture**:

1. **Production (`main`)** — Release A security program applied (DB + web hardening per deployment report, 2026-12-13). Scope intentionally **excludes** private-media Release B (B1–B4) and large web modernization merges.

2. **Integration line (`backup/dec-14-2026`)** — ~50 commits ahead of merge-base `f6ecada8`, carrying **web modernization**, **native iOS preservation**, **Backend V2** work, **Release B migrations** (B1/B2/P4-17 combined SQL), and recent **build fixes** (`2c573065`). It is **4 commits behind `main`** and is **not** equivalent to what production ran.

3. **Documentation** — Rich security and modernization artifacts exist, but many web phases are **“Implemented — verification pending”** for years of PO/runtime review. Treat docs as **intent**, not proof of production parity.

4. **Validation** — On `backup/dec-14-2026`: `npx tsc --noEmit` and `npm run build` pass (verified 2026-12-14). `npm run test:backend-v2` (379 tests) and security unit suites pass. ESLint reports **887 errors** (largely `third_party/` and legacy samples). **516** Node `*.test.ts` files and **314** Swift test files exist; iOS compile/runtime **not** executed in this audit (resource policy).

5. **Top blockers before “next production release” of modernization + Release B**
   - **P0:** Reconcile `backup` with `main` without applying undeployed B1/B2 SQL to production.
   - **P0:** Migration filename/content divergence: prod applied `20261217120001_*` (P4-11 only); `backup` has `20261217120000_*` (P4-11 + P4-17 helpers).
   - **P1:** Staging HTTP regressions for full modernization stack not re-run in this audit.
   - **P1:** `lib/database.types.ts` drift (hand patches; not full Supabase typegen).
   - **P2:** npm audit: 25 total (3 critical / 10 high) including `next`, `@sentry/nextjs`, `cross-spawn`; 16 in production dependency tree.

**Recommended north star:** Treat **`main` + documented Release A state** as production truth; use **`backup/dec-14-2026`** as integration/staging candidate after **`git merge origin/main`** (or rebase), full staging migration replay, and manifest-driven Release B gating — **do not fast-forward `backup` to production** without migration reconciliation.

---

## 1. Repository and release reconciliation

### 1.1 Current workspace state

| Item | Value |
|------|--------|
| Local branch | `backup/dec-14-2026` @ `2c573065` |
| Tracking | `origin/backup/dec-14-2026` (clean after build-fix push) |
| `origin/main` | `8a680853` |
| Merge-base | `f6ecada8` (“Done”) |

### 1.2 Divergence counts (verified via `git rev-list`)

| Direction | Count |
|-----------|-------|
| Commits on `backup` not in `main` | **50** |
| Commits on `main` not in `backup` | **4** |

### 1.3 Commits on `main` absent from `backup` (production delta)

| SHA | Subject |
|-----|---------|
| `c14a26c1` | Release A: security migrations and coordinated web hardening |
| `7dadd4c8` | Remove accidental duplicate `tradovateManualImportHold` module |
| `3741e12c` | Document Release A readiness |
| `8a680853` | Final Release A production deployment preflight |

**Impact:** `backup` lacks explicit Release A branch packaging and the duplicate-module removal commit. Security **library** files compared for a sample (`guardedMarkRead.ts`, `brokerApiRateLimit.ts`, `requireAIFeatureEntitlement.test.ts`, etc.) are **byte-identical** between branches — staging/backup likely already contained equivalent security implementation before `main` fast-forward; the gap is **release metadata, migration packaging, and P4-11 file split**.

### 1.4 Commits on `backup` not in `main` (integration delta)

The 50-commit stack includes: web modernization checkpoint work (`412a78c9`, `1dd78f24`, feed/activity fixes), settings tests, `1a8dee28` stage-safe env, `7ecdd436` full development backup, resource-management policy, and `2c573065` build blockers fix.

**Diff scale (`git diff --stat origin/main...origin/backup/dec-14-2026`):** ~11,544 files changed — treat as **parallel product line**, not a small feature branch.

### 1.5 Security-sensitive code differences (`main` vs `backup`)

`git diff origin/main origin/backup/dec-14-2026 -- lib/server/` shows **additional** on backup:

- `lib/server/messaging/privateMediaSign.ts` (Release B BFF)
- Extensions in `lib/server/notifications/handlers/dmNotify.ts` (push ledger)
- Minor email/APNs/support deltas

**Regression risk:** Deploying `backup` web to production **without** B1 DB + flags enables code paths that reference RPCs/tables **not** on production (per Release A deployment report).

### 1.6 Migration packaging mismatch (critical)

| Environment | P4-11 artifact |
|-------------|----------------|
| **Production (documented)** | `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` only |
| **`backup/dec-14-2026` tree** | `20261217120000_messaging_social_p4_11_17.sql` (combined P4-11 + P4-17) **plus** B1/B2 files |

Prod has **not** applied B1/B2 per `PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md` and `FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` Release A scope.

### 1.7 Safe integration strategy (recommendation only — **not performed**)

1. **Do not merge `backup` → `main` in one step.**
2. **Merge `origin/main` → `backup/dec-14-2026`** in a dedicated integration worktree; resolve conflicts favoring:
   - **SQL:** Production-applied Release A filenames/order on `main`; port P4-17/B1/B2 only via Release B manifest.
   - **Web:** Keep modernization UI; ensure broker/admin/entitlement BFF matches Release A behavior.
3. **Replay migrations on staging** from unified manifest; run documented regression scripts (`entitlement-phase1`, `broker-phase3`, `messaging-social-phase4`, `storage-phase4b`).
4. **Gate Release B:** feature flags off in prod until iOS handoff criteria (`PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`).
5. **Cherry-pick** any prod-only fixes (e.g. Phase 4A SQL ordering fix noted uncommitted on `trade-journal-main-deploy` in deployment report) onto integration branch before next prod push.

---

## 2. Documentation landscape (summary)

See **PRIORITIZED_BACKLOG.md** and per-matrix rows. Cross-cutting observations:

| Program | Doc authority | Verified complete? |
|---------|---------------|-------------------|
| Web modernization | `docs/web-modernization/09-implementation-progress.md` | **No** — most IMP phases “verification pending” |
| Security Phases 1–4A + B0 | `docs/security/*` + deployment report | **Release A on prod: IMPLEMENTED — NOT VERIFIED** in this audit (trusted prior report) |
| Release B (B1–B4) | `FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` | **PARTIALLY IMPLEMENTED** in repo on `backup`; **NOT DEPLOYED** to prod per docs |
| Backend V2 | `docs/web-modernization/102-phase-2-rpc-adoption-matrix.md` | **PARTIALLY IMPLEMENTED** — flags default feed/messages ON only |
| iOS modernization | `docs/ios/modernization/*` | **PARTIALLY IMPLEMENTED** — native shell broad; placeholders remain |

**Obsolete / conflicting:** `09-implementation-progress.md` last updated **2025-12-03** while security docs claim **2026-12-13** production deploy — timelines conflict; use **deployment report** for prod, progress tracker for UI program intent.

---

## 3–11. Workstream pointers

Detailed findings with IDs live in companion matrices:

| Topic | Document |
|-------|----------|
| Features / routes | `FEATURE_STATUS_MATRIX.md` |
| Security controls | `SECURITY_STATUS_MATRIX.md` |
| Migrations / types | `MIGRATION_RECONCILIATION.md` |
| Release gating | `RELEASE_READINESS.md` |
| Engineering backlog | `PRIORITIZED_BACKLOG.md` |
| Commands & limits | `VALIDATION_EVIDENCE.md` |

---

## Notable findings (cross-cutting)

### AUD-REP-001 — Split production vs integration branches

- **Severity:** P0  
- **Platform:** Web, Supabase, Vercel  
- **Evidence:** 50/4 commit divergence; 11k-file diff; Release A on `main` only  
- **Impact:** Wrong branch deploy could skip Release A docs/fixes or ship undeployed B1/B2 SQL expectations  
- **Remediation:** Integration merge plan §1.7  
- **Effort:** M (2–5 eng-days merge + staging)  
- **Acceptance:** Single manifest maps branch SHA → applied migrations → Vercel env  

### AUD-REP-002 — P4-11 migration file divergence

- **Severity:** P0  
- **Platform:** Supabase  
- **Evidence:** `origin/main` has `20261217120001_*`; backup has `20261217120000_*`  
- **Impact:** Staging/prod schema history diverges; combined file may apply P4-17 helpers prod never received  
- **Remediation:** Align repo to prod-applied set + forward Release B migrations  
- **Effort:** S–M  
- **Acceptance:** `schema_migrations` on staging matches manifest after replay  

### AUD-DOC-001 — “Complete” labels without runtime proof

- **Severity:** P1  
- **Platform:** Web, iOS  
- **Evidence:** Progress tracker vs absent PO sign-off  
- **Impact:** Over-confidence in release readiness  
- **Remediation:** RTV checklist per IMP phase before “VERIFIED COMPLETE”  
- **Effort:** L (ongoing)  

### AUD-TYP-001 — Generated Supabase types incomplete

- **Severity:** P1  
- **Platform:** Web  
- **Evidence:** Recent hand-adds (`admin_list_admin_user_ids`, `rpc_v1_authorize_private_media_read`, `dm_push_notify_ledger`); many B1 RPCs absent  
- **Impact:** Build breaks or unsafe casts until regen  
- **Remediation:** `supabase gen types` after staging schema canonical  
- **Effort:** S  

### AUD-DEP-001 — npm audit critical/high

- **Severity:** P1 (P0 if exploitable in prod request path)  
- **Platform:** Web  
- **Evidence:** 25 total; `next` DoS advisory; prod tree 16 vulns  
- **Impact:** Supply-chain / DoS risk  
- **Remediation:** Triage per advisory; patch `next` on supported line  
- **Effort:** M  

### AUD-LINT-001 — ESLint not clean

- **Severity:** P2  
- **Platform:** Web  
- **Evidence:** 1348 problems; many in `third_party/rithmic`  
- **Impact:** CI noise; real issues buried  
- **Remediation:** Exclude vendor paths; fix app violations incrementally  
- **Effort:** M  

### AUD-IOS-001 — No compile/test execution in audit

- **Severity:** P2  
- **Platform:** iOS  
- **Evidence:** Resource policy; 314 Swift tests unrun  
- **Impact:** App Store readiness unknown  
- **Remediation:** Authorized Xcode test plan on protected simulators  
- **Effort:** M  

---

## Conclusion

TradeTraxs **production** is on a **narrow, documented Release A security train** (`main` @ `8a680853`). The **`backup/dec-14-2026`** branch is the **broad modernization + Release B candidate** and must not be conflated with production without migration and flag reconciliation. The path to the **next production release** is: **merge main into integration → staging validation → selective promotion via manifest**, not a single large merge to `main`.