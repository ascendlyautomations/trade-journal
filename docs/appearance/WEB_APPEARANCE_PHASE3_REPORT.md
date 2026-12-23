# Web appearance Phase 3 — implementation report

**Date:** 2026-12-23  
**Commits (this pass):** `555b513d`, `bb438385`, and subsequent Phase 3 trade-room commit (see `git log` after `b21e0f85`)  
**Rollback:** create `backup/pre-web-appearance-phase3-YYYYMMDD` before merge if needed.

## Summary

Phase 3 closes the highest-impact **shared** gaps called out in Phase 2: DM composer, trade entry chips/settings, achievement upload modal, follow requests, filter bar shells, and related token migrations. **No new styling architecture.** Native iOS-specific class branches were left unchanged per scope.

Automated tests and dev servers were **not** run during this pass (per instruction).

## Files changed (grouped)

### Libraries
- `lib/tradeFormChipStyles.ts` (new)
- `lib/filterBarChrome.ts` — `FILTER_BAR_LEGACY_SHELL_CLASS`
- `lib/tradeRoomsV2MemberChrome.ts` (new) — member rows, tag chips, section list

### Shared components
- `app/components/DmStyleComposer.tsx`
- `app/components/InputTradeForm.tsx`
- `app/components/AchievementUploadModal.tsx`
- `app/components/FollowRequestsPanel.tsx`
- `app/components/TradeFilterBar.tsx`
- `app/components/PostSetupImportModal.tsx`
- `app/components/dashboard/GettingStartedChecklist.tsx`
- `app/components/psychology/PsychologyCoachChat.tsx` (legacy shell fallback only)
- `app/community/page.tsx` — invite / room settings / member modals → `TradeRoomV2ModalShell` + semantic tokens

### Documentation
- `docs/appearance/PHASE3_REMEDIATION_CHECKLIST.md`
- `docs/appearance/WEB_APPEARANCE_PHASE3_REPORT.md`

## What remains before visual / regression validation

### High visibility
1. **`community/page.tsx`** — mobile column chrome and dashed empty states still use `border-white/10` utilities (~10 matches); desktop workspace largely V2.
2. **`tradesNativeTheme.css`** — desktop dark-local token overrides; extend utility neutralization without re-darkening Light/OG/Custom.
3. **`authenticatedAppearance.css`** — large light/dark utility remap layer; delete incrementally as class strings disappear from TSX.
4. **`analystTheme.css` / `addTradeContrast.css`** — route-specific legacy sheets tied to unmigrated markup.

### Medium
- `PsychologyCoachChat` **legacy** branch nested styles (unused on `/psychology/coach` which passes `variant="v2"`).
- `InputTradeForm` **native iOS** quick-action blues (intentional native chrome).
- `DmStyleComposer` when `messagesV2Chrome={false}` on native Messages webview — voice cancel row still uses gray Tailwind (native path).
- `AchievementUploadModal` on **create page** path already used create V2 tokens; modal path now aligned.

### Low / intentional
- Marketing, demo, admin consoles without appearance contract.
- `PerformanceShareCard` export styling.
- ~1,600+ remaining heuristic Tailwind color matches in `app/**/*.tsx` — mostly **remapped** by CSS or **acceptable** exceptions; see Phase 3 checklist classification.

## Recommended validation sequence

1. `npm run test:web-appearance`
2. `npm run test:presentation:e2e`
3. Manual Light + Custom (diagnostic-v2): Messages thread, Trade Room chat composer, Add/Edit Trade screenshot chips, Achievement upload modal, Dashboard legacy filter bar (if still reachable), Follow requests on profile.
4. Confirm Dark/OG primary hues unchanged (regression spot-check on showcase primary button).

## iOS / preferences / DB

No changes to native Swift, `web_appearance_preferences` schema, or cloud writes.