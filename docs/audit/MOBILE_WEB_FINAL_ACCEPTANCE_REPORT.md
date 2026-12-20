# Mobile web final acceptance report (Phase 6)

**Date:** 2026-12-18  
**Branch:** `work/web-onboarding-ios-parity-20261217`  
**Shell policy:** Mobile web shell below **1024px** (`MOBILE_WEB_SHELL_MEDIA` / Tailwind `max-lg`).

## Executive summary

Phase 6 cleared workspace blockers (Tailwind invalid CSS, TypeScript), aligned authentication/onboarding/billing presentation with the 1023px shell, fixed Explore duplicate chrome at tablet widths, tightened Scorecard/Vault phone insets, and aligned contextual-tour hamburger opening with the shell breakpoint.

**Release readiness:** Not marked release-ready. TypeScript and targeted unit tests pass; production build executed in this phase. Full authenticated workflow coverage and physical iPhone QA remain manual.

## Workspace blockers (resolved)

| Issue | Cause | Fix | Verified |
|-------|--------|-----|----------|
| Dev server 500 / CSS parse on `globals.css` | Tailwind v4 scanned audit markdown that documented an invalid wildcard arbitrary color utility | `@source` limits + `@source not` for `docs/` in `app/globals.css` | `curl /feed` → 200; no CSS overlay in browser |
| `tsc` failures in dev showcase | Lowercase JSX component tags / wrong `DEMO_USER_ID` import (appearance workstream) | Already corrected in working tree (`WebV2DesignPreview`, `PresentationProductionShowcase`) | `npx tsc --noEmit` clean |

## Phase 6 commits (local)

1. `a6b72118` — Tailwind source scanning / CSS blocker  
2. `1c56d1fb` — Auth, onboarding, billing, tour nav breakpoint  
3. `0097ac2a` — Explore / Scorecard / Vault mobile fixes  
4. *(this commit)* — Regression tests + acceptance documentation  

## Browser verification matrix

**Environment:** `localhost:3000`, TradeTraxs **demo** session where noted.  
**Method:** Cursor browser MCP (Chromium), `Emulation.setDeviceMetricsOverride` for widths.

| Width | Representative routes | Overflow (root scrollWidth ≤ viewport) | Shell / notes |
|-------|----------------------|----------------------------------------|----------------|
| **393×852** | `/login`, `/explore`, `/pricing` | No horizontal overflow on `/explore` | Single-column auth & pricing; mobile Explore shell |
| **1023** | `/explore` | — | Mobile Explore `display:flex`; desktop Explore column `display:none` (computed) |
| **1024** | `/dashboard` (demo) | — | Demo marketing banner; limited signed-in chrome in demo |
| **1280** | Not re-shot this pass | — | Prior phases: desktop sidebar |

**Screenshots:** Explore @ ~393px captured to Cursor browser screenshot store (`page-2026-12-19T00-20-08-141Z.png`). Prior phase screenshots under `docs/audit/screenshots/` and `docs/validation-screenshots/`.

### Routes — implementation & verification

| Route / area | Implementation (Phases 0–6) | Browser verified (393px unless noted) | Known issues | Release blocking? |
|--------------|----------------------------|----------------------------------------|--------------|-----------------|
| `/login` (sign in/up, Google/Apple, forgot password inline) | Single-column through `lg`; terms/privacy links | Yes — form, OAuth, legal links present | Marketing glass styling (intentional, not token V2) | No |
| `/onboarding` (profile setup) | `16px` inputs on phone shell | Not opened (requires auth) | Inspect on device with keyboard | Manual QA |
| `/pricing`, checkout entry | Single-column plans below `lg`; trial copy | Yes — plans, interval picker, CTA | Stripe loads plans async | No |
| `/finish-trial` | Existing marketing layout | Not opened | — | Manual QA |
| Settings → membership | Phase 5 `max-lg` settings shell | Not re-shot | Custom appearance swatches on 375px | No |
| Contextual tour / Getting Started | Tour nav opens hamburger ≤1023px; popover tab clearance | Not stepped through (demo) | Full step coverage needs signed-in tour replay | Manual QA |
| `/` `/dashboard` | Phase 5 mobile dashboard | Demo only @ 1024 | Semantic appearance overlap in parallel WIP | No |
| `/feed` | Phase 3 | Demo session implied | — | Manual QA signed-in |
| `/explore` | Phase 6 `lg` handoff fix | Yes | — | No |
| `/scorecard` | Phase 5 analytics + Phase 6 `max-lg:px-3` | Not opened (auth) | Wide rule tables — scroll expected | Manual QA |
| `/vault` | Phase 6 padding | Not opened (auth) | — | Manual QA |
| Trading reports (dashboard section / TraxPro gate) | Phase 5 tools; reports on dashboard | Not opened | No dedicated `/reports` route | Manual QA |
| `/messages`, trade rooms | Phase 4 | Prior phase | Keyboard on device | Manual QA |
| `/settings` | Phase 5 | Prior phase | — | Manual QA |
| `/analyst`, psychology coach | Phase 5 | Not opened (AI credits) | — | Manual QA |
| AI / import / backtest / prop firm | Phase 5 padding | Code inspection + prior spot checks | — | Manual QA |

## Workflow verification status

| Workflow | Demo browser | Notes |
|----------|--------------|-------|
| Primary navigation (tab bar, hamburger) | Partial — Explore @ 1023 shows tab bar + navbar | Authenticated full matrix not run |
| Trade filtering / calendar / trade detail | Not run | Requires signed-in journal |
| Feed / profile / messages / rooms | Not run this pass | Phase 3–4 coverage |
| Settings sheets / forms | Not run | Phase 5 |
| Authentication presentation | Yes — `/login` | No credentials submitted |
| Onboarding / walkthrough | Code + unit test only | Tour UX needs signed-in replay |

## Automated checks (this phase)

- `npx tsc --noEmit` — pass  
- `npx tsx --test` — `navMenuBridge`, `mobileWebDashboardShell`, `mobileWebPageSurface`, `mobileWebDesignStandards` — pass  
- `npm run build` — see build log at phase end  

## Remaining manual testing (recommended before release)

### Real iPhone checklist

- [ ] **Safe areas:** Login, onboarding, tour popover above home indicator and tab bar  
- [ ] **Keyboard:** Login, onboarding username, DM composer, trade note sheets — no covered CTAs  
- [ ] **Scrolling:** Nested scroll only where intended (feed, messages, settings lists)  
- [ ] **Messaging:** Thread load, voice message playback, attachment sheet  
- [ ] **Voice / livestreams:** Trade room voice bar, broadcast viewer (permissions)  
- [ ] **Onboarding:** New account → profile form → optional tour invite; returning user skip  
- [ ] **Account:** Forgot password email, reset link, email verification banner  
- [ ] **Billing:** Settings membership, upgrade sheet, checkout return URLs (staging Stripe)  
- [ ] **Appearances:** Dark, Light, OG, Custom on dashboard + settings (parallel appearance workstream)  

### Non-blocking polish

- Login/marketing pages still use glass `text-white` / `text-blue-300` (out of authenticated token scope).  
- Explore desktop duplicate nodes remain in DOM but hidden below `lg` — acceptable.  
- Physical device verification of Analyst trade picker sheet height.  

## Release-blocking issues

None confirmed in this pass beyond the resolved **CSS compile blocker** (would have blocked all environments).

## Coordination notes

- **Appearance / presentation migration:** Large unstaged WIP remains (`web-v2-appearance.css`, dashboard semantic components, dev design-system, Playwright presentation config). Phase 6 commits touch only mobile shell scopes listed above.  
- **Do not** mark mobile web release-ready from TypeScript/unit tests alone — complete signed-in browser matrix and iPhone checklist first.