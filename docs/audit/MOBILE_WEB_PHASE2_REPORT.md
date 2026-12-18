# Mobile web Phase 2 — shared controls, layouts, forms, sheets

**Date:** 2026-12-18  
**Builds on:** Phase 0 `80af97f0`, Phase 1 `963e9619`

## Shell validation (pre-Phase 2)

| Check | Result |
|-------|--------|
| TypeScript | Fixed `MobileWebHamburgerMenu` / `MobileWebShellNavActions` errors |
| Tab bar tests | Run via `npm run test:lib-units` (includes `lib/mobileWebTabBar.test.ts`) |
| Nav parity | `lib/mobileWebNavParity.test.ts` |
| Breakpoint drift | Journal routes updated `md` → `lg` where shell applies (<1024px) |
| Compact toolbar @375px | Tighter nav actions in `mobileWebDesignStandards.css` (≤390px) |

**Browser verification:** Manual matrix recommended at 393, 768, 1023, 1024, 1280px — not fully re-captured in this pass.

**Limitations:** No real-device keyboard testing; demo/auth matrix not exhaustively verified.

## Design standards

Documented in `lib/mobileWebDesignStandards.ts` + `app/components/mobile/mobileWebDesignStandards.css`.

| Token | Value |
|-------|--------|
| Page padding | 12px + safe area |
| Card padding | 12–16px |
| Control gap | 8px |
| Section gap | 16–24px |
| Min touch | 44px |
| Form input | 16px (anti-zoom) |

Tailwind helpers: `MOBILE_WEB_SHELL_HIDE_DESKTOP`, `MOBILE_WEB_PAGE_PAD` (via `mobileWebPageSurface`), `MOBILE_WEB_FORM_SUBMIT`.

## Shared components introduced

| Component | Purpose |
|-----------|---------|
| `MobileWebBottomSheet` | Filter/long-form bottom sheet chrome |
| `MobileWebFilterTrigger` | 44px filter icon + active dot |
| `MobileWebFormShell` | Sticky mobile submit footer (optional) |
| `MobileWebScorecardScopeToolbar` | Account + filter sheet |
| `MobileWebScorecardFilterSheet` | Scope mode/time in sheet |

## Representative page integration

| Page | Change |
|------|--------|
| Dashboard / Trades / Calendar | `lg` visibility for mobile layouts (768–1023 tablet shell) |
| Scorecard | Mobile scope toolbar + sheet; desktop toolbar `hidden lg:block` |
| Settings Profile | `tt-mobile-web-form` for 16px inputs |
| Add/Edit Trade | Full-height sheet classes at `max-lg` |

## Remaining page-specific issues

- Feed, Messages, Trading tools — out of scope for Phase 2
- Scorecard dense metrics/cards — content layout not fully redesigned
- Dashboard section collapsibles — future Phase 2 journal item
- Appearance modes — coordinate with appearance audit

## Recommended next phase

1. Collapsible dashboard sections (native Home parity)  
2. Psychology routes mobile surfaces  
3. Prop firm / backtest chart mobile wrappers  
4. Profile page decomposition (Phase 3 audit roadmap)

## Tests

```bash
npm run test:lib-units -- --test lib/mobileWebTabBar.test.ts lib/mobileWebNavParity.test.ts lib/mobileWebDesignStandards.test.ts lib/mobileWebCompactToolbar.test.ts
```

Or full `npm run test:lib-units` per project convention.