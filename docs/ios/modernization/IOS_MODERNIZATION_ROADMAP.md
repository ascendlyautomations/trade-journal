# TradeTraxs iOS — Modernization Roadmap (Phase 0 Proposal)

**Status:** Awaiting approval — **no implementation started**  
**Principle:** Modernize in place; preserve architecture, backend contracts, and performance budgets (`native-ios/ARCHITECTURE.md`).

---

## Executive summary

Recommended delivery in **five implementation phases** after approval, with **Phase 1** focused on shell + design tokens (highest visual ROI, lowest backend risk). **Livestream/voice polish** runs in parallel from Phase 2 onward using presentation-only changes.

**Estimated calendar (team-dependent):** Phase 1–2 ≈ 4–8 weeks; Phase 3–4 ≈ 6–10 weeks; Phase 5 optional polish.

---

## Prerequisites (before Phase 1 code)

| Step | Owner | Action |
|------|-------|--------|
| Branch isolation | Eng | Create `feature/ios-modernization` via **git worktree** from clean `staging`; exclude uncommitted security/web WIP |
| Resolve overlap | Eng | Land or stash `DefaultMessageRepository.swift` Phase 4A RPC on **security track**, not UX branch |
| Visual baseline | Design/Eng | Capture livestream + feed clips screenshots using staging fixtures / `-uitesting-*` args; extend `native-ios/TradeTraxs/Docs/Screenshots/` |
| Metrics baseline | Eng | Instruments profiles: cold launch, tab switch, feed scroll, watch sheet open, mini-player interaction |
| Design direction | Design | Token deltas (accent, radius, elevation, materials) — no new navigation paradigm in Phase 1 |

---

## Phase 1 — Foundation: tokens, shell, chrome

**Goal:** App instantly feels “2025 native premium” on Home, tab bar, and shared components.

| Work item | Type | Complexity | Key files |
|-----------|------|------------|-----------|
| Refresh semantic palette + radii + elevation | High-impact visual | M | `DesignSystem/Colors/SemanticColors.swift`, `Tokens/RadiusTokens.swift`, `ElevationTokens.swift` |
| Sync UIKit + SwiftUI bar chrome | High-impact visual | M | `ExperienceNavigationBarAppearance.swift`, `ExperienceChrome.swift` |
| Tab bar materials / custom icons polish | High-impact visual | M | `MainTabShellView.swift`, `MainTabBarCustomIcons.swift` |
| `ExperienceButton` secondary + monetization alignment | Usability | M | `ExperienceButton.swift`, `Features/Settings/Monetization/*` |
| Empty/skeleton typography fix | Usability | S | `ExperienceFeedbackViews.swift` |
| Dashboard surface refresh | High-impact visual | L | `ExperienceDashboardSurface.swift`, `DashboardHomeView.swift` |

**Backend:** None  
**Risks:** Tab bar UIKit introspection regressions (tour, create gate, mini-player metrics) — run `MainTabBarIconsRuntimeUITests`, contextual tour tests  
**Regression:** `ThemeEngineTests`, dashboard experience tests, tab bar screenshots

**Avoid:** Custom tab bar rewrite; iOS 26-only APIs without `#available`

---

## Phase 2 — Core journal & feed surfaces

**Goal:** Trading workflow and social feed match new visual language.

| Work item | Type | Complexity | Key files |
|-----------|------|------------|-----------|
| Trade history + filters sheet | High-impact visual | M | `TradeHistoryView.swift` |
| Trade detail section rhythm | Usability | M | `TradeDetailView.swift`, components |
| Feed home header + stories row | High-impact visual | M | `FeedHomeView.swift`, `FeedStoriesRow.swift` |
| Public trade card refresh | High-impact visual | M | `PublicTradeCardComponents.swift` |
| Card chrome consolidation (pilot) | Performance/maintainability | L | Migrate 2–3 `*CardChrome` to `experienceSurface` |
| Messages inbox rows + skeleton merge | Usability | M | `MessagesHomeView.swift`, `ExperienceListSkeleton.swift` |

**Backend:** None (preserve RPC paths)  
**Risks:** Feed opaque chrome regression; clips pager untouched in this phase  
**Regression:** `FeedExperienceTests`, `TradeHistoryExperienceTests`, `MessagesExperienceTests`

---

## Phase 3 — Livestream, voice, trading rooms (priority)

**Goal:** Best-in-class realtime presentation without infra change.

| Work item | Type | Complexity | Key files |
|-----------|------|------------|-----------|
| Mini-player visual + snap animations | High-impact visual | M | `BroadcastFloatingMiniPlayerView.swift` |
| Watch sheet layout + chat collapse | High-impact visual | L | `RoomBroadcastWatchView.swift`, chat panes |
| Voice bar + controls sheet | High-impact visual | M | `RoomLiveVoiceBar.swift`, `RoomLiveVoiceControlsSheet.swift` |
| Stream state overlays unified | Usability | M | `BroadcastStream*Overlay.swift` |
| Room conversation header polish | Optional polish | M | `RoomConversationView.swift` |
| Screenshot capture for live states | Process | S | `Docs/Screenshots/` new folder |

**Backend:** None for above  
**Risks:** Program video surface attachment — test `BroadcastProgramVideo*` suites  
**Deferred:** System PiP spike (separate RFC)

---

## Phase 4 — Profile, settings, monetization, secondary flows

| Work item | Type | Complexity | Key files |
|-----------|------|------------|-----------|
| Profile header + stats | High-impact visual | L | `ProfileHeaderView.swift`, stats components |
| Settings hierarchy density | Usability | M | `SettingsHomeView.swift`, `SettingsChrome.swift` |
| Paywall / Trax Pro preview alignment | High-impact visual | M | `ProUpgradeGateSheet.swift`, `TraxsPro*` |
| Explore + leaderboard cards | Optional polish | M | `ExploreHomeView.swift`, `LeaderboardScreenView.swift` |
| Calendar + scorecard visual pass | Usability | M | `CalendarHomeView.swift`, scorecard views |
| Broker + CSV import polish | Usability | M | `BrokerIntegrationsView.swift`, `CSVImportView.swift` |

**Backend:** None — **do not** alter broker credential flows during broker Phase 3 security  
**Regression:** `ProfileExperienceTests`, `SettingsExperienceTests`, monetization tests

---

## Phase 5 — Optional polish & platform 26

| Work item | Type | Complexity | Notes |
|-----------|------|------------|-------|
| iOS 26 Liquid Glass tab accessory | Optional polish | M | Existing gates in `MainTabShellView` |
| Collapsible tab bar on scroll (26+) | Optional polish | M | |
| Analyst deep link fix | Usability | S | Routing only — `HomeRoute.analyst` |
| Home placeholder routes | Product-dependent | M–L | Tools/achievements/streaks — needs product spec |
| Dynamic Type audit pass | Accessibility | M | Empty states, monetization |
| System PiP / background video | **Only if approved** | XL | New project |

---

## Recommendation classification matrix

| Category | Examples |
|----------|----------|
| **High-impact visual** | Shell, dashboard, feed header, live player, profile header, paywall |
| **Usability** | Inbox skeletons, chat collapse, analyst route fix, settings density |
| **Performance** | Card consolidation, avoid growing `MainTabShellView` — extract subviews only |
| **Optional polish** | Explore, leaderboard, iOS 26 glass |
| **Unnecessary / avoid** | Navigation rewrite, new DI, replace LiveKit, remove session guard, PiP without product sign-off |

---

## Dependencies and risks

| Dependency | Impact | Mitigation |
|------------|--------|------------|
| Backend security (Phases 1–4) | Concurrent `staging` churn | Worktree; rebase weekly; avoid `Data/` except messaging if coordinated |
| BackendV2 feature flags | Different UI states | Test matrix documented in `BackendV2FeatureFlags.swift`; use staging defaults |
| `MainTabShellView` size | Merge conflicts | Split into extensions in Phase 1 **only** if needed for readability |
| Design approval on tokens | Blocks Phase 1 | Ship Figma/token sheet before code |
| App Store review | Visual-only low risk | No new entitlements in Phases 1–4 |

---

## Backend compatibility (summary)

| Phase | Safe |
|-------|------|
| 1–4 | **Yes** — no Supabase migration, no BFF contract changes |
| 3 PiP | **No** — requires engineering + possibly server analytics |
| Placeholder routes | **Maybe** — if features need new RPCs |

Sensitive RPCs (do not change from UX branch): messaging block oracle, story media access, room join, broadcast tokens, entitlement gates.

---

## Regression testing strategy

### Every PR

- `TradeTraxsTests` for touched modules
- SwiftUI/UIKit snapshot tests where they exist (`*ScreenshotTests`)
- Lint/format per repo norms

### Phase gates

| Phase | Extra gates |
|-------|-------------|
| 1 | `MainTabBarIconsRuntimeUITests`, `ThemeEngineTests`, `ContextualTourTests` |
| 2 | `FeedExperienceTests`, `TradeDetailExperienceTests` |
| 3 | All `Broadcast*` + `RoomLiveVoice*` + `LiveRealtime*` tests |
| 4 | `SettingsSubscriptionViewModelTests`, `ProfileExperienceTests` |

### Manual staging smoke (release candidate)

1. Login → dashboard paint & account filter  
2. Add trade → save → detail  
3. Feed scroll → story → clip (no crash)  
4. DM send → image  
5. Join voice → switch tabs → leave  
6. Watch broadcast → minimize → navigate → expand → leave  
7. Pro gate surfaces (psychology preview, prop firm block)  
8. Dark mode pass on shell + dashboard + watch sheet  

---

## Implementation sequence (approval checklist)

- [ ] Approve worktree/branch strategy  
- [ ] Approve Phase 1 token + shell scope  
- [ ] Approve deferral of system PiP  
- [ ] Assign design token deliverable  
- [ ] Schedule baseline Instruments capture  
- [ ] Confirm security team owns `DefaultMessageRepository` / Phase 4A merge  
- [ ] Begin Phase 1 implementation (separate effort)

---

## Related documents

- [IOS_CURRENT_SYSTEM_AUDIT.md](./IOS_CURRENT_SYSTEM_AUDIT.md)
- [IOS_DESIGN_COMPONENT_INVENTORY.md](./IOS_DESIGN_COMPONENT_INVENTORY.md)
- [IOS_SCREEN_MODERNIZATION_MATRIX.md](./IOS_SCREEN_MODERNIZATION_MATRIX.md)
- [IOS_LIVESTREAM_EXPERIENCE_AUDIT.md](./IOS_LIVESTREAM_EXPERIENCE_AUDIT.md)
- Architecture: `native-ios/ARCHITECTURE.md`