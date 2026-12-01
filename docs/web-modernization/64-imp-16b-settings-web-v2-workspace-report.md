# IMP-16B — Settings Web V2 Workspace and Navigation

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16C  
**Date:** 2025-12-01  
**Scope:** Settings shell, desktop categorized workspace, mobile grouped nav, hash/deep-link compatibility, scoped V2 appearance. **No** domain workflow redesign (billing, broker, profile fields, rules save logic).

**Preflight:** [63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md) · **Direction:** Option A categorized workspace (PO-approved via IMP-16B task).

---

## 1. Executive summary

Delivered **`[data-tt-settings-v2]`** canvas with semantic page background, **reorganized category navigation** (Account / Trading / Membership / Personal / Support / Legal), **desktop internal nav** (`SettingsV2DesktopNav`), **bounded main column** with wide mode for broker + trading accounts, and **centralized hash resolution** (`lib/settings/settingsHash.ts`). Mobile grouped list unchanged in flow (`MobileWebSettingsHome` + section header). **Lazy tab mounting preserved.** Profile editor remains **`/settings#profile` only**.

**Hash fixes:** `#rules` → Trading Rules (`trading-analytics`); `#copy-trading-groups` / `#copy-trading-accounts` → Trading Accounts + scroll to copy section; `#dashboard-risk` / `#prop-firm` → Trading Accounts (native alignment).

**Not in this package:** Broker OAuth return (IMP-16A-003), domain card redesign, portaled modal theming, authenticated browser RTV.

---

## 2. Final category hierarchy

| Category | Destinations (hash) |
|----------|---------------------|
| **Account** | `#profile`, `#account`, `#privacy`, `#notifications`, `#appearance` |
| **Trading** | `#trading-accounts`, `#broker-integrations`, `#trading-analytics` (label **Trading Rules**) |
| **Membership** | `#subscription` (Plan & Billing), `#affiliate` (Affiliate Program; `#referrals` alias) |
| **Personal** | `#vault`, `#story-archive` |
| **Support** | `/help`, `/feedback`, `/whats-new`, Leave a Review, `/withdrawals`, `/prop-firm-expenses` |
| **Legal** | `/terms`, `/privacy`, `/community-guidelines`, `/refund-policy` (new tab) |
| **Internal** (admin) | `/admin` link when entitled |

---

## 3. Desktop workspace

| Element | Implementation |
|---------|----------------|
| Canvas | `tt-settings-v2-page` + `data-tt-settings-v2` |
| Max width | `tt-settings-v2-workspace` **1280px** centered |
| Nav column | `tt-settings-v2-nav-column` **~248px**, sticky below app header |
| Main panel | `tt-settings-v2-main` **max ~52rem**; `tt-settings-v2-main--wide` for broker + accounts |
| Section header | `SettingsV2SectionHeader` (desktop only; mobile uses `MobileWebSettingsSectionHeader`) |

Removed page-level **`tt-phase4-dark` gradient** and full-width **1600px** stretch for ordinary settings forms.

---

## 4. Mobile navigation

- **Unchanged pattern:** grouped home → section detail with back.
- **Updated sections** source: `SETTINGS_V2_NAV_SECTIONS` (same structure as desktop categories).
- **Deep links:** hash opens section (`mobileSectionOpen`) via existing hash listeners.
- **No** desktop sidebar forced on mobile widths.

---

## 5. Canonical and legacy hash mappings

| Hash | Resolved tab | Focus / notes |
|------|--------------|---------------|
| Canonical panel ids | Same id | — |
| `referrals` | `affiliate` | — |
| `rules` | `trading-analytics` | **Changed** from pre-16B `trading-accounts` (Scorecard uses `#trading-analytics`) |
| `dashboard-risk`, `prop-firm` | `trading-accounts` | Matches iOS `SettingsRoute` |
| `copy-trading-groups`, `copy-trading-accounts` | `trading-accounts` | Scroll to `#settings-copy-trading-section` |
| `brokers`, `integrations` | `broker-integrations` | — |

**Ambiguity documented:** iOS still maps `rules` → trading **accounts**; web now maps `rules` → **trading rules** per IMP-16B PO instruction. **RTV** cross-platform bookmark impact.

**Unresolved (deferred):** whether to normalize URL hash to canonical tab id after legacy alias navigation (currently **preserves** alias in address bar).

---

## 6. Deep-link compatibility

Verified **source** callers unchanged:

- `/settings#profile`, `#account`, `#appearance`, `#subscription`, `#notifications`, `#privacy`
- `/settings#broker-integrations` (Import, Dashboard, Trades)
- `/settings#trading-analytics` (Scorecard, Psychology)
- `/settings#trading-accounts` (filters, Prop Firm, Backtesting)
- `/settings#copy-trading-groups` (`lib/tradeAccountSelection.ts`)

**Not modified:** `/settings/integrations/tradovate` OAuth interstitial (IMP-16E).

---

## 7. Appearance (IMP-16A-002)

| Item | Status |
|------|--------|
| Shell background / nav contrast Light/Dark/OG | **Mitigated** — scoped CSS + legacy utility neutralization under `[data-tt-settings-v2]` |
| `AppearanceSettingsSection` | **Unchanged** — already semantic tokens |
| Inner domain panels (account, subscription, profile, rules) | **Partial** — inherit neutralized utilities; dedicated `.tt-settings-v2-card` migration **deferred** IMP-16C+ |
| Portaled dialogs | **Open** P2-SET-001 |

---

## 8. Component boundaries

| Component / module | Responsibility |
|--------------------|----------------|
| `lib/settings/settingsHash.ts` | Tab id types, hash → tab + focus |
| `lib/settings/settingsNavConfig.ts` | Category nav, labels, wide layout helper |
| `SettingsV2DesktopNav.tsx` | Desktop category navigation |
| `SettingsV2SectionHeader.tsx` | Desktop section title/lede |
| `settingsV2Canvas.css` | Scoped tokens + legacy neutralization |
| `app/settings/page.tsx` | Auth, profile load, entitlements, all mutations, tab bodies (**still large**) |

**No** second settings store. **No** duplicate section components.

---

## 9. Preserved behavior

- Lazy `{activeTab === …}` mounting
- Trading rules unsaved navigation guard + dialog
- `useProGate`, profile fetch, admin check on settings mount
- Affiliate tab-scoped refresh
- Stripe portal return `?portal=return`
- Copy trading embedded under trading accounts
- All billing / broker / account mutation code paths untouched

---

## 10. Verification

| Check | Result |
|-------|--------|
| `lib/settings/settingsHash.test.ts` | **12 tests pass** (canonical + legacy hashes) |
| `lib/settings/settingsNavConfig.test.ts` | **Pass** (coverage of all tabs, Trading Rules label) |
| `npm run build` | **Compiled**; full typecheck **blocked** by pre-existing `ImportPageContent.tsx` error (unrelated; not modified per protection rules) |
| Authenticated browser RTV (Light/Dark/OG, viewports) | **Not run** (agent) |
| Real purchases / broker / delete account | **Not run** |

---

## 11. Protected dependencies

**Confirmed unchanged:** broker BFF, billing entitlement, delete account API, trading preferences store, account limits, feature flags, desktop sidebar config (IMP-13B), native iOS.

---

## 12. Remaining findings (domain packages)

| ID | Package |
|----|---------|
| IMP-16A-003 | IMP-16E — OAuth result → broker tab |
| IMP-16A-007 | IMP-16E — broker card hierarchy |
| IMP-16A-002 (inner panels) | IMP-16C–16G |
| IMP-16A-014 | IMP-16I — performance RTV |
| MF-011 (monolith logic) | Incremental extraction IMP-16C+ |

---

## 13. Shared-file concurrency (16C+)

| File | Packages |
|------|----------|
| `app/settings/page.tsx` | Serialize shell vs domain edits |
| `settingsV2Canvas.css` | 16B owner; extend in 16C for domain cards |
| `settingsHash.ts` | Coordinate any new aliases |
| Section components | One IMP per domain (16C–16H) |

---

## 14. PO decisions still open (from 16A §31)

1. iOS vs web `#rules` semantics divergence — accept web mapping?  
2. Normalize legacy hash in URL after navigation?  
3. Vault/Story in **Personal** category vs iOS-only grouping label.  
4. IMP-13B sidebar Payouts href (out of scope).  
5. `backendV2.settings` Pass 3 timing.

---

**IMP-16C** ([65-imp-16c](./65-imp-16c-settings-web-v2-account-privacy-report.md)) delivered Account category presentation; stop for PO review before IMP-16D.

*End of IMP-16B*