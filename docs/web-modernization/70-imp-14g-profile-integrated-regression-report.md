# IMP-14G — Profile Web V2 Integrated Regression and Pass 1 Closure

**Status:** **Pass 1 implementation complete — integrated runtime verification pending**  
**Date:** 2025-12-01  
**Recommendation:** Accept Profile Web V2 Pass 1 UI scope; do **not** mark production-ready without browser RTV matrix.

---

## 1. Executive summary

IMP-14G integrated source review, automated regression suites, a localized mobile-tab correction, and documentation closure across IMP-14A–14F. No new features, RPCs, flags, or architecture changes.

| Outcome | Detail |
|---------|--------|
| **Pass 1 closure** | Profile V2 canvas, galleries, stats/calendar, achievements, pinning presentation, and social interactions are implemented per 14A–14F |
| **Regression fix** | Mobile section picker now matches `MOBILE_WEB_PROFILE_TAB_ORDER` (excludes Calendar; correct native order) |
| **Calendar clarification** | Mobile **web** does not surface Calendar tab; deep-link `?tab=calendar` still redirects to Trades (`page.tsx` L4146–4150); desktop + tablet md+ retain Calendar |
| **Pinning** | Dual model unchanged; **3-pin limit applies to `profile_pinned_content` / RPC only** — not verified to cap column `is_pinned` on trades/posts |
| **Automated tests** | **44** profile-related tests **passed** |
| **Production build** | Turbopack compile **passed**; TypeScript **failed** — unrelated Feed Stories typing (`feed/page.tsx` `storiesByUser`) |
| **Browser RTV** | **Not run** (no authenticated session in agent environment) |
| **Stories** | Profile story ring / entry **unchanged**; integrated RTV with IMP-15G **deferred** |

---

## 2. IMP-14A–14G completion matrix

| ID | Package | Pass 1 implementation | Integrated RTV |
|----|---------|----------------------|----------------|
| 14A | Preflight | **Complete** | Source |
| 14B | Shell, header, stats, tabs | **Complete** | Source + tests (nav) |
| 14C | Trades, clips, posts galleries | **Complete** | Source |
| 14D | Stats & calendar | **Complete** | Source |
| 14E | Achievements & pinning | **Provisionally approved** | Source + pin tests |
| 14F | Editing, privacy, social | **Provisionally approved** | Source + share tests |
| 14G | Integrated regression | **This report** | Partial automated only |

---

## 3. Integrated verification matrix (abbreviated)

Evidence: **AT** = automated test, **SRC** = source inspection, **RTV** = runtime (not performed unless stated).

| Surface | SRC | AT | RTV |
|---------|-----|----|-----|
| V2 workspace (`data-tt-profile-v2`, max-width) | ✓ | — | Not run |
| Header owner/visitor actions | ✓ | — | Not run |
| Stats overview band | ✓ | overview stats tests | Not run |
| Desktop tabs (all six) | ✓ | tab strip | Not run |
| Mobile tabs (five, no calendar) | ✓ | tab strip | Not run |
| Trades gallery / privacy columns | ✓ | public trades test | Not run |
| Clips gallery (poster, no eager players) | ✓ | — | Not run |
| Posts gallery / compact text-only | ✓ | — | Not run |
| Achievements gallery (no Featured strip) | ✓ | pin sort test | Not run |
| Stats tab modes + equity chart | ✓ | bootstrap/stats tests | Not run |
| Calendar tab (desktop) | ✓ | — | Not run |
| In-tab pin ordering | ✓ | pin tests | Not run |
| Edit → `/settings#profile` | ✓ | — | Not run |
| Share profile | ✓ | share URL test | Not run |
| Follow / DM / moderation | ✓ | — | Not run |
| Engagement / Vault on cards | ✓ | partial feed tests | Not run |
| Sidebar dual Profile href | ✓ | nav config test | Not run |
| Stale profile guards (`cancelled`, id checks) | ✓ | — | Not run |

---

## 4. Native / web parity summary

| Area | Native (V1.1) | Web Pass 1 | Gap |
|------|---------------|------------|-----|
| Tab set | Includes calendar on phone app | Mobile **web** omits Calendar tab | Documented; no mobile web calendar UI |
| Pinning | Unified showcase + reorder | Dual column + showcase | **Pass 3** P3-PR-003 |
| Trade summary RPC | V2 path | Legacy public trades list | P3-PR-002 |
| Profile bootstrap flag | — | **OFF** | P3 cutover |

---

## 5. Mobile Calendar — resolved documentation

| Claim (14B, pre-fix) | “Calendar tab restored” on mobile picker |
| Claim (14D) | Mobile web redirects calendar → trades |
| **Actual behavior (post-14G)** | Picker lists **Trades → Posts → Clips → Stats → Achievements** (`MOBILE_WEB_PROFILE_TAB_ORDER`). Calendar **not** offered. `?tab=calendar` / session cache still normalized to **trades** on mobile web (`!isNativeIos && isMobileViewport`). **Native iOS WebView** exempt from redirect effect (calendar may remain addressable via URL — **RTV not run**). |
| **14G change** | `MobileWebProfileSectionPicker` aligned to swipe order; removes tap-then-redirect UX. |

---

## 6. Pinning regression (source)

| Mechanism | Persistence | Limit | Sort |
|-----------|-------------|-------|------|
| Trades | `trades.is_pinned` | **Not** tied to `PROFILE_PIN_LIMIT` in client | `sortProfileTradesPinnedFirst` |
| Posts | `profile_posts.is_pinned` | Same | pinned-first in loader |
| Achievements | `profile_pinned_content` + RPC | **`PROFILE_PIN_LIMIT = 3`** global showcase | `sortProfileAchievementsForGallery` |
| Clips | — | Unsupported | — |

No duplicate pinned rows in sort helpers (tests). Architectural unification remains **Pass 3** only.

---

## 7. Confirmed regressions fixed in 14G

| Issue | Fix |
|-------|-----|
| Mobile picker showed Calendar despite redirect | Picker uses `MOBILE_WEB_PROFILE_TAB_ORDER` |
| Mobile picker tab order ≠ swipe order | Picker order **trades → posts → reels → stats → achievements** |
| IMP-14B report implied Calendar on mobile web | Amended 62-imp-14b summary row |

---

## 8. Automated test results

```text
profileShare, profilePinnedContent, profileBootstrap.profile (+ profilePublicStatistics),
profileRoutes, profileTabStrip (+ new calendar exclusion test),
profileOverviewExtras, publicAccountPrivacy.profileTrades,
desktopAppNavConfig — 44 tests, 0 failures
```

---

## 9. Build and TypeScript

| Step | Result |
|------|--------|
| `next build` compile | **Passed** (~17s) |
| `next build` TypeScript | **Failed** at 14G on `feed/page.tsx` `FeedStoriesBar` — **resolved** post-14G (`storiesByUser` from `useActiveStories`); later `tsc` failures unrelated (Import page) |

Prior Import-page blocker: **not observed** this run; current blocker is Feed Stories typing.

---

## 10. Authenticated runtime results

**Not run.** All mutation, theme, viewport, sidebar, and portaled-menu checks remain **Open** (P2-PR-007, P2-PR-010).

---

## 11. Performance and state ownership (source audit)

| Concern | Owner | 14B–14F regression introduced? |
|---------|--------|-------------------------------|
| Profile identity | `page.tsx` + bootstrap RPC / legacy fallback | No duplicate store |
| Tab fetches | Gated by `activeTab` flags | No change in 14G |
| Calendar analytics | `fetchAllTradesForAnalytics` when calendar active | Unchanged eager load (P3-PR-001) |
| Stats bootstrap | `useProfileStatistics` / RPC | Unchanged |
| Pinning | Column updates + `profile_pinned_content` | No new RPC |
| Engagement | Shared feed/post modules | No new store |
| Realtime / polling | Pre-existing subscriptions only | **No new** in 14B–14F |

Effect cleanups use `cancelled` / profile id checks in deferred loaders (**source verified** on `page.tsx`).

---

## 12. Privacy and authorization

- Public trade list uses `trades_public_read` projection tests (**AT**).
- Tab bodies gated by `canView*` helpers — **SRC**; no client-side-only RLS substitutes added in 14G.
- Financial display uses existing displayability helpers — **SRC**.

---

## 13. Engagement, Vault, Stories

- **Engagement:** Reuse IMP-15F contracts on profile cards — **SRC**; cross-surface count sync gaps documented in 14F, unchanged.
- **Vault:** No profile-store changes — **SRC**.
- **Stories:** IMP-15G landed separately; Profile `has_active_story` bootstrap + ring — **SRC**; integrated Profile→Story viewer RTV **pending** with IMP-15G PO sign-off.

---

## 14. Remaining Pass 2 refinements (consolidated)

| ID | Severity | Surface | Acceptance |
|----|----------|---------|------------|
| P2-PR-004 | Medium | Detail modals/menus | Token contrast in Light/OG |
| P2-PR-005 | High | Stats/Calendar | Browser RTV all themes |
| P2-PR-006 | Medium | Achievements | Pin limit UX messaging RTV |
| P2-PR-007 | High | Social actions | Follow/DM/share/moderation RTV |
| P2-PR-008 | Low | Trade/clip overflow | V2 menu parity with posts |
| P2-PR-009 | Low | Desktop tabs | Align `ProfileTabs` DOM order with `PROFILE_TAB_STRIP_ORDER` or document swipe scope |
| P2-PR-010 | **Blocker for “verified”** | Whole profile | Full appearance/responsive matrix |

---

## 15. Remaining Pass 3 architecture (consolidated)

| ID | Prerequisite | Protected deps |
|----|--------------|----------------|
| P3-PR-001 | PO approval | Stats/calendar fetch contracts |
| P3-PR-002 | RPC ready | `rpc_v1_profile_tab_trades_v2` |
| P3-PR-003 | PO + RPC | Pin unification, reorder |
| P3-PR-004 | — | Mobile create menu sheet tokens |
| P3-PR-006 | Pagination design | Trade pin order across pages |
| P3-ENG-Profile | IMP-15F stable | Engagement propagation |

---

## 16. Protected dependency confirmation

**No** changes to: Supabase schema/RLS/RPC, feature flags, pinning persistence semantics, engagement/Vault architecture, analytics formulas, global palettes, native iOS, Feed/Settings/Messages/Sidebar modernization outside Profile picker fix.

---

## 17. Files changed (IMP-14G)

| File | Change |
|------|--------|
| `MobileWebProfileSectionPicker.tsx` | Mobile tab list = `MOBILE_WEB_PROFILE_TAB_ORDER` |
| `profileTabStrip.test.ts` | Assert picker excludes calendar |
| `62-imp-14b-profile-shell-header-stats-tabs-report.md` | Calendar mobile clarification |
| `09-implementation-progress.md` | 14G status, Pass 1 closure |
| `21-web-v2-implementation-playbook.md` | Pass 1 Profile closure section |
| `08-master-findings-register.md` | IMP-14G findings |
| `22-web-v2-refinement-backlog.md` | P2-PR-009/010 |
| This report | — |

---

## 18. Unresolved blockers

1. **No integrated browser RTV** — cannot certify contrast, mutations, or navigation lifecycle.
2. **Full `tsc`** blocked by Feed Stories props (out of scope).
3. **Desktop tab DOM order** vs swipe strip order — minor consistency (P2-PR-009).

---

## 19. Pass 1 closure recommendation

| Milestone | Status |
|-----------|--------|
| Profile Web V2 Pass 1 **implementation** | **Complete** (14A–14G) |
| Integrated **runtime** verification | **Pending** |
| **Production release** readiness for Profile | **Not claimed** |

**STOP** — Profile Pass 2/Pass 3 work not started in this package.

*End of IMP-14G*