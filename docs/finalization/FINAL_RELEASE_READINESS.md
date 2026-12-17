# Final Release Readiness

**Branch:** `release/finalization-rc1` — use `git rev-parse HEAD` at release time (checkpoint `RC1-RELEASE-READY-DOCS` in ROLLBACK_CHECKPOINTS.md)  
**Production Supabase:** `fobudrkniacatvilbofw` (read-only metadata, 2026-12-16)  
**`origin/main` included:** yes — merge-base `8a680853` = `main` tip; **0** commits on `main` not in RC1.

---

## Integration status

| Step | Status |
|------|--------|
| Audit docs committed | `71c4f72b` (+ related unified docs through `e2569bc6`) |
| Phase 3A merged | `4c6027ed` |
| Working tree | Clean |

**Rollback:** `git checkout release/finalization-rc1 && git reset --hard e2569bc6` (local only) · prior checkpoints in [ROLLBACK_CHECKPOINTS.md](./ROLLBACK_CHECKPOINTS.md) (`RC1-INTEGRATED-TIP` = `aa21e149`, add `e2569bc6` for docs).

---

## Tests (this pass; validated code @ `e2569bc6`)

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | Pass |
| `npm run test:release-a-units` | Pass (24 contract tests) |
| `npm run test:analytics-phase1b` | Pass (56) |
| `npm run test:parity-v1` | Pass (32) |
| `npm run build` | Pass |

---

## Production compatibility (read-only)

| Item | Production |
|------|------------|
| Release A migrations (8) | Applied through `20261217120001` |
| Release B `private_media_objects` | Absent |
| Private storage buckets | Absent; `screenshots` / `message-audio` public |
| P4-17 `realtime.messages` policies | 0 |
| Analytics RPC EXECUTE (`authenticated`) | Confirmed earlier session for V3, calendar, session, messaging, rooms |

**Web deploy posture:** modernized site can target **current Release A prod** with **Release B env flags OFF** (see [MINIMUM_SAFE_WEB_RELEASE_PLAN.md](./MINIMUM_SAFE_WEB_RELEASE_PLAN.md) Option A).

---

## Security posture (static + contracts; not full RTV)

| Area | Evidence | Prod expectation |
|------|----------|------------------|
| User data isolation | 4A RPC participant gates; trade RLS migrations on line | **CONDITIONAL** — RTV on staging |
| Subscription / admin | Phase 1 + 2 contract tests; creator redeem via BFF | **PASS** design |
| Broker credentials | Phase 3 revokes client table access; encryption unit tests | **PASS** — prod `auth_broker_select` = false |
| Messaging / rooms | 4A + P4-11 invite RPC; guarded mark-read tests | **PASS** design |
| Auth / session | Supabase Auth + session bootstrap RPC | **RTV** device smoke |
| iOS 1.1 | No RPC registry change vs `main`; public media buckets on prod | **PASS** with Option A |

**Release B left disabled (safe):** `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA`, `TRADETRAXS_PRIVATE_DM_MEDIA`, `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` — defaults off in code/env matrix. Backend V2 journal flags default **OFF** except `feed` + `messages`.

---

## Must fix before release

| ID | Issue | Acceptance |
|----|-------|------------|
| **REL-01** | Staging RTV not run for modernized web on prod-like DB | `test:release-a-regression` + spot UI on staging preview |
| **REL-02** | Production deploy approval | Operator sign-off; Vercel env confirms Release B flags off |
| **REL-03** | Fast-forward `main` not executed | Local/git approval only — no push without explicit OK |

No code blockers found in `tsc`, release-a contracts, analytics, parity, or production build.

---

## Can address after release

| Item |
|------|
| Release B (B1/B2/P4-17 helpers + manual Realtime RLS) on production |
| Web private-media and private typing flags |
| Incremental Backend V2 flag ladder (V3, calendar V2, tradesList, etc.) |
| Staging P4-17 manual SQL (EXEC-03) for typing experiments |
| `database.types.ts` full regen vs staging |
| PAR-003 / PAR-004 product policy decisions (calendar, null PnL) |
| `20261217120000` no-op / greenfield migration ordering (EXEC-02) |
| `test:backend-v2` full suite in CI (ran in prior integration pass — 379 pass) |

---

## Consolidate `main` (authorized locally when ready)

```bash
git checkout main
git merge --ff-only release/finalization-rc1   # expect tip 72e8b021
# push origin main  — ONLY WITH EXPLICIT APPROVAL
```

## Safe web deploy (after REL-01/02)

1. Build Vercel artifact from unified `main` SHA.  
2. Keep Release B and private-media env vars **unset/off**.  
3. Deploy; keep previous Vercel deployment as instant rollback.  
4. Enable additional `NEXT_PUBLIC_BACKEND_V2_*` flags one group at a time after staging validation.  
5. Do **not** apply Release B SQL on prod until iOS dual-stack plan approved.

**Production DB:** no migration required for Option A web cutover.

---

**Gate:** production release approval — no push/deploy in this assignment.