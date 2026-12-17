# Release Readiness

**Question answered:** What remains before TradeTraxs can ship the **next** production release (modernization + optional Release B), given **Release A already on production**?

---

## Current production baseline (documented)

| Item | Value | Verified in audit |
|------|-------|-------------------|
| Web git SHA | `8a680853` | Via `origin/main` fetch |
| Release | Release A security | Per deployment report |
| Supabase migrations | 8 × `202612*` Release A set | **NOT** re-queried live |
| Entitlement enforcement | Enabled | Documented only |
| Private media flags | Absent from prod env listing | Documented only |
| Vercel smoke | `https://www.tradetraxs.com/` → 200 post-cutover | Documented only |

---

## Candidate integration line

| Item | Value |
|------|--------|
| Branch | `backup/dec-14-2026` @ `2c573065` |
| Vercel | Preview deploy triggered by push (user-initiated) — **runtime not audited** |
| Build | `npm run build` + `tsc` pass on this SHA |

**Readiness:** **NOT READY** for production promotion without §Blockers cleared.

---

## P0 blockers

| ID | Blocker | Owner action |
|----|---------|--------------|
| AUD-REL-001 | Branch/integration divergence (`50` commits / 11k files vs `main`) | Merge `main` → integration; staged QA |
| AUD-REL-002 | Migration manifest mismatch (P4-11 file; B1/B2 on backup only) | Reconcile SQL to prod history + forward Release B |
| AUD-REL-003 | Deploy backup web to prod without B1 SQL | **Forbidden** — breaks broker/media paths or opens partial Release B |
| AUD-REL-004 | Uncommitted Phase 4A SQL ordering fix on deploy worktree | Cherry-pick to canonical branch |

---

## P1 prerequisites

| ID | Prerequisite | Evidence needed |
|----|--------------|-----------------|
| AUD-REL-005 | Staging full migration replay through target manifest | `schema_migrations` export |
| AUD-REL-006 | HTTP security regression suites (4A, entitlement, broker, storage) | Script logs on staging |
| AUD-REL-007 | `supabase gen types` from canonical staging | Clean `tsc` without hand edits |
| AUD-REL-008 | Vercel env matrix documented (Backend V2 flags, TraxPro, private media) | Diff staging vs prod |
| AUD-REL-009 | iOS binary tested against staging with Phase 4A RPCs | XCTest + TestFlight |
| AUD-REL-010 | PO/runtime verification (web modernization IMP list) | Sign-off per IMP or waive |

---

## P2 quality gates

| ID | Gate |
|----|------|
| AUD-REL-011 | npm advisory triage (`next`, `@sentry/nextjs`, etc.) |
| AUD-REL-012 | ESLint policy for vendor vs app code |
| AUD-REL-013 | Bundle / build duration budget (local build ~34s compile + 20s TS on M-series — **single sample**) |
| AUD-REL-014 | Disk headroom on developer machines (preservation snapshots ~1.1 GiB noted in Release A docs) |

---

## Safe deployment sequence (recommended)

### Track A — **Production hotfix** (stay on Release A line)

1. Branch from `main` @ `8a680853`.
2. Cherry-pick non-migration fixes only (e.g. SQL ordering commit, duplicate tradovate module).
3. Run `test:release-a-units` equivalent (`broker`, `entitlement`, `4A`, `B0` unit bundles on `main` — see `package.json` on `main`; **note:** `test:release-a-units` script name absent on backup — use individual scripts).
4. Deploy Vercel from `main`; **no** new migrations unless emergency SQL.

### Track B — **Modernization + Release B** (integration branch)

1. Merge `origin/main` → `backup/dec-14-2026`.
2. Resolve migrations: keep prod-applied set; add B1→B2 as new forward migrations only (do not re-apply P4-11 under wrong filename).
3. Apply on **staging** in manifest order (`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` §C).
4. Run staging regression scripts + `npm run build` + `test:backend-v2`.
5. Manual P4-17 SQL on staging; validate typing flag.
6. iOS build per `PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md`.
7. Enable flags on staging → UAT → prod flags per surface.
8. Production SQL through agreed step; deploy matching web SHA; smoke tests.

### Track C — **Do not do**

- Fast-forward `main` to `backup` without migration replay.
- Apply B1 on production while Vercel serves Release A web only (skew).
- Merge without reading DM/lobby 4A behavior changes.

---

## Rollback

| Scenario | Action |
|----------|--------|
| Web bad deploy | Vercel instant rollback to `8a680853` |
| SQL bad migrate | Use `rollbacks/` + PITR (operator) per deployment report |
| Release B media partial | Disable `TRADETRAXS_PRIVATE_*` flags; B2 rollback RPC per manifest §H |

---

## Release readiness verdict

| Audience | Verdict |
|----------|---------|
| **Release A production** | **OPERATIONAL** per prior deploy report — **re-validate HTTP regressions UNVERIFIED** |
| **Modernization + Release B** | **BLOCKED** on integration reconciliation + staging proof |
| **App Store iOS** | **NOT READY** — full native RTV + placeholder tabs + StoreKit cross-check **UNVERIFIED** |