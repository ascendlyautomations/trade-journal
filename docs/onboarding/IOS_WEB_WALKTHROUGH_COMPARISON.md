# iOS ↔ web contextual walkthrough comparison

**Source of truth (read-only):** `native-ios/.../ContextualTour/ContextualTourModels.swift` (`ContextualTourCatalog.walkthroughSteps`)  
**Web implementation:** `lib/contextualTour/catalog.ts`

Both tours use **21 informational steps** (progress label `1 of 21` … `21 of 21`). The post–profile-onboarding **invite overlay** is separate from this count on both platforms.

| # | iOS target | Web target | Title (shared) | Surface (web route) |
|---|------------|------------|----------------|---------------------|
| 1 | `mainTabHome` | `mainTabHome` | Home tab — Your Dashboard | `/dashboard` |
| 2 | `dashboardGettingStarted` | `dashboardGettingStarted` | Getting Started | `/dashboard` |
| 3 | `dashboardAccountAndDates` | `dashboardAccountAndDates` | Accounts & Timeframe | `/dashboard` |
| 4 | `dashboardTrades` | `dashboardTrades` | Your Trade Journal | `/dashboard` (nav → Trades) |
| 5 | `dashboardReports` | `dashboardReports` | Performance Reports | `/dashboard` |
| 6 | `dashboardWithdrawals` | `dashboardWithdrawals` | Withdrawals & Expenses | `/dashboard` |
| 7 | `dashboardCalendar` | `dashboardCalendar` | Trading Calendar | `/dashboard` |
| 8 | `mainTabFeed` | `mainTabFeed` | Feed tab — Trading Community | `/dashboard` (spotlight Feed nav) |
| 9 | `feedContentFilters` | `feedContentFilters` | Feed Filters | `/feed` |
| 10 | `feedTradeRooms` | `feedTradeRooms` | Trade Rooms | `/community` |
| 11 | `feedExplore` | `feedExplore` | Explore | `/explore` |
| 12 | `mainTabCreate` | `mainTabCreate` | Create tab — Create & Journal | `/feed` (spotlight Create) |
| 13 | `mainTabMessages` | `mainTabMessages` | Messages tab — Messages | `/feed` (spotlight Messages) |
| 14 | `mainTabProfile` | `mainTabProfile` | Profile tab — Your Profile | `/feed` (spotlight Profile) |
| 15 | `profileIdentity` | `profileIdentity` | Profile header — Your Trading Identity | `/profile/{userId}` |
| 16 | `profileTradeRoom` | `profileTradeRoom` | Your Trade Room | `/profile/{userId}` |
| 17 | `profileInsights` | `profileInsights` | Profile Insights | `/profile/{userId}` |
| 18 | `profileSettings` | `profileSettings` | Settings button — Settings | `/profile/{userId}` |
| 19 | `settingsAppearance` | `settingsAppearance` | Appearance | `/settings#appearance` |
| 20 | `settingsTradingRules` | `settingsTradingRules` | Trading Rules | `/settings#trading-analytics` |
| 21 | — (`tradingRulesPrompt`) | — (`tradingRulesPrompt`) | Trading Rules (configure now?) | `/settings` |

## Navigation parity

| Pattern | iOS | Web |
|---------|-----|-----|
| Primary forward | **Next** (right) | **Next** (right) |
| Back | Coordinator history (implicit) | **Back** (left, step index > 0) |
| Dismiss | **Exit** (secondary, left) | **Skip tour** (secondary, left cluster) |
| End | **Maybe Later** / **Configure Now** on final prompt | Same on `tradingRulesPrompt` |
| Configure rules | Opens Trading Rules in Settings | `router.push("/settings#trading-analytics")` |

## Web adaptations

- **Main tabs:** iOS tab bar → desktop sidebar + legacy navbar + mobile tab bar (`data-tt-tour-target` on Home, Feed, Create, Messages, Profile).
- **Dashboard journal:** Spotlight on top/nav **Trades** entry (web has no in-dashboard trades tile identical to iOS).
- **Profile Insights:** Shown when insights UI exists; step uses `presentsIfUnmeasured: true` if the control is not in the DOM (feature flag).
- **No expense-tracker segment** on either platform in the current iOS catalog (payouts/expense targets exist in models but are not walkthrough steps).

## Validation

```bash
node --experimental-strip-types --test lib/contextualTour/catalog.test.ts
npx tsc --noEmit
```

Manual: sign in on staging, accept post-onboarding invite on Dashboard, step through all 21 steps on desktop and mobile widths.