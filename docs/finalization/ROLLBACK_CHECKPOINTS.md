# Rollback Checkpoints — Phase 1

**Local only.** No remotes modified.

| Label | Ref | Branch | Purpose |
|-------|-----|--------|---------|
| **PRE-AUDIT-BACKUP** | `2c5730654e64aee4aa221c9598365a31f7378532` | `backup/dec-14-2026` | Last backup tip before audit docs |
| **POST-AUDIT-BACKUP** | `8b080ecd5f8ceb95a883423dbe9ddbeb84df7deb` | `backup/dec-14-2026` | Audit docs committed; RC1 branched here |
| **RC1-POST-MERGE** | `39b034e1f5f874a4c5143fe60a1410620edf7d29` | `release/finalization-rc1` | After `origin/main` merge + conflict resolution |
| **RC1-PHASE-1-COMPLETE** | `2e5d9593` | `release/finalization-rc1` | Phase 1 complete checkpoint |
| **RC1-PHASE-2-DOCS** | `212370ae` | `release/finalization-rc1` | Phase 2 investigation docs committed |
| **RC1-EXEC-01-MIGRATION** | `3be21444` | `release/finalization-rc1` | P4-17 `20261217120002` + tests |
| **RC1-PHASE-2B-TYPES** | `52c13288` | `release/finalization-rc1` | Surgical staging type sync |
| **RC1-PHASE-2B-DOCS** | `e2641b48` | `release/finalization-rc1` | Phase 2B report + EXEC-03 plan |
| **RC1-PHASE-2C-DOCS** | `52b16ecf` | `release/finalization-rc1` | Staging execution report (EXEC-04 done, EXEC-03 blocked) |
| **PROD-MAIN-REFERENCE** | `8a6808539b422e21bfd7b87cc5ec38127308a683` | `origin/main` | Documented production web SHA (unchanged) |
| **RC1-UNIFIED-AUDIT-DOCS** | `71c4f72bcb3746a45e81ef8033ca83b16bad153b` | `release/finalization-rc1` | Unified compatibility audit pack committed |
| **RC1-PHASE3-MERGE** | `4c6027ed7b1f34c96cabbcf8b246408640dea7dc` | `release/finalization-rc1` | Phase 3A data parity merged |
| **RC1-INTEGRATED-TIP** | `aa21e14996da4a99ac7c222bcd57fb9c00ce75ce` | `release/finalization-rc1` | Post-merge validation + tsc fix |
| **RC1-RELEASE-READY-DOCS** | `72e8b02140165e05ff4e785da1b45514d8a59ddf` | `release/finalization-rc1` | `FINAL_RELEASE_READINESS.md` + rollback row |

## Rollback procedures

| Situation | Action |
|-----------|--------|
| Abandon RC1 merge work | `git checkout backup/dec-14-2026` (still at `8b080ecd`) |
| Restore pre-integration code on backup | `git checkout backup/dec-14-2026 && git reset --hard 2c573065` — **destructive; user approval required** |
| Discard RC1 branch only | `git branch -D release/finalization-rc1` — **only if merge not needed**; backup retains audit commit |
| Return to RC1 known-good | `git checkout release/finalization-rc1 && git reset --hard 39b034e1` |

## Preserved branches (not deleted)

All existing branches/worktrees listed in Phase 1 report remain intact.