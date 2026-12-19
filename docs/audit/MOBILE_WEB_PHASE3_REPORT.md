# Mobile web Phase 3 — Feed, Profile, Stories, Clips

**Branch:** `work/web-onboarding-ios-parity-20261217` (local)  
**Date:** 2026-12-18  
**Scope:** Social surfaces below the 1024px coordinated shell (`max-lg` / `MOBILE_WEB_SHELL_MEDIA`).

## Summary

Phase 3 aligns Feed, Profile, Stories, Clips, and create flows with the Phase 0–2 mobile shell (full-width timeline, discovery rail hidden below 1024px, detail modals using shell viewport). Copy-trade feed presentation improvements are preserved. Desktop layouts at ≥1024px are unchanged.

## Commits (local, four reversible commits)

1. **Mobile Feed** — `max-lg` feed workspace, canvas padding, card chrome, detail modals, feed copy-trade metadata stack.
2. **Mobile Profile** — scrollable six-tab section picker, gallery breakpoints at 1024px, trades/posts tab shell media.
3. **Mobile Stories & Clips** — story viewer frame/safe-area and `lg` side-peek parity.
4. **Mobile social creation & tests** — create layout at `max-lg`, story compose fullscreen panel, `mobileWebSocialShell` + profile tab regression tests.

## Breakpoint verification

| Width | Intent | Status |
|-------|--------|--------|
| 375 / 393 / 440 | Phone | Spot-checked `/feed` layout (shell); full auth flows not automated here |
| 768 | Tablet shell | Feed uses mobile column (no discovery rail) |
| 1023 | Shell edge | Last width with bottom tab bar + full-width feed |
| 1024 | Desktop shell | Sidebar + feed column padding restore |
| 1280 | Desktop | Unchanged multi-column feed rail |

## Limitations

- **Authenticated UI:** Browser automation was run against localhost without a guaranteed signed-in session; story viewer, clips pager, and profile owner actions need manual or staging-fixture verification.
- **Real device:** Safe-area behavior is CSS-based (`env(safe-area-inset-*)`); physical notch/home-indicator checks were not performed in this pass.
- **Production:** No posts, stories, or clips were created in production.

## Intentional deviations from native iOS

- **Profile tab order on mobile web** now matches the desktop strip (six tabs, horizontal scroll) rather than the older native phone subset that omitted Calendar.
- **Feed filter swipe** remains gated by `usePhoneWebTouchTarget` (narrow phones) while layout split uses 1023px.

## Remaining follow-ups

- Profile trade/post **card** copy-trade WIP in workspace (gallery cards, `page.tsx`) — not fully staged in Phase 3 profile commit to avoid overlapping unrelated WIP.
- **`useProfileTabSwipe` / pagination** helpers still use 767px in places; consider aligning to `MOBILE_WEB_SHELL_MEDIA` in a focused pass.
- Systematic before/after screenshots per route at all listed widths (stored under `docs/audit/screenshots/` when captured).