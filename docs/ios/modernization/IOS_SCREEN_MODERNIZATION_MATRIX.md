# TradeTraxs iOS — Screen Modernization Matrix

**Phase 0 inventory** — paths relative to `native-ios/TradeTraxs/TradeTraxs/` unless absolute.

**Priority:** P0 = revenue/core journal; P1 = daily use social/messaging; P2 = community/realtime/secondary.  
**Complexity:** S (&lt;400 LOC primary view), M (400–900), L (900+ or multi-surface).  
**Backend:** Y = requires correct RPC/BFF/contracts; visual-only changes marked *presentation*.

---

## Navigation shell (all tabs)

| Screen | Primary files | Shared chrome | Nav / state deps | Priority | Size | Backend | Notes |
|--------|---------------|---------------|------------------|----------|------|---------|-------|
| Tab shell | `Core/Navigation/Shell/MainTabShellView.swift`, `MainTabBarCustomIcons.swift` | `ExperienceChrome`, live layouts | `NavigationStore`, broadcast/voice coordinators | P0 | L | N* | *Realtime overlays need coordinators, not API changes |
| App root | `Core/Navigation/Shell/AppRootView.swift` | Root sheets | Auth, deep links | P0 | L | Y | Gates before shell |
| Create chooser | `Features/AddTrade/Views/ComposeChooserView.swift` | Compose chrome | `NavigationCoordinator.openCompose` | P1 | M | N | Presentation |

---

## Authentication and onboarding

| Screen | Primary files | ViewModels | Priority | Size | Backend | Confirmed issues |
|--------|---------------|------------|----------|------|---------|------------------|
| Splash / session | `Features/Authentication/Views/SplashView.swift`, `SessionValidationView.swift` | — | P0 | S | Y | — |
| Login / auth routes | `AuthRouteView.swift`, `LoginView.swift` | `LoginViewModel.swift` | P0 | M | Y | `AuthRoute.choosePlan` / `finishTrial` reuse `LoginView` (not dedicated UI) |
| Onboarding | `OnboardingView.swift` | — | P0 | M | Y | Split across profile onboarding stores |
| Password reset | `ResetPasswordView.swift`, `SetNewPasswordView.swift` | `ResetPasswordViewModel.swift` | P1 | M | Y | — |
| Post-auth plan | `Features/Settings/Views/PostOnboardingPlanSelectionView.swift` | — | P1 | M | Y | Sheet on `AppRootView` |

---

## Home dashboard and journal

| Screen | Primary files | ViewModels | Priority | Size | Backend | Notes |
|--------|---------------|------------|----------|------|---------|-------|
| Dashboard | `Features/Home/Dashboard/Views/DashboardHomeView.swift` | `DashboardViewModel.swift` | P0 | L | Y | V3 + legacy bootstrap; disk-first architecture **preserve** |
| Trade history | `Features/Home/Trades/Views/TradeHistoryView.swift` | `TradeHistoryViewModel.swift` | P0 | M | Y | Screenshots in `Docs/Screenshots/Trades/` |
| Trade detail (journal) | `Features/Detail/Trade/JournalTradeDetailView.swift`, `TradeDetailView.swift` | `TradeDetailViewModel.swift` | P0 | L | Y | AI section entry |
| Social trade detail | `Features/Detail/Trade/SocialTradeDetailView.swift` | shared VM | P1 | M | Y | From feed/messages |
| Add / edit trade | `Features/AddTrade/Views/AddTradeView.swift`, `TradeEntryHubView.swift` | `AddTradeViewModel.swift` | P0 | L | Y | Edit via `FullScreenDestination.editTrade` |
| Calendar | `Features/Calendar/Views/CalendarHomeView.swift`, `TradingDayDetailView.swift` | `CalendarViewModel.swift` | P1 | M | Y | Calendar V2 flags |
| Scorecard | `Features/Home/Scorecard/TradingScorecardDetailView.swift` | hydration stores | P1 | L | Y | Mirrors web scorecard |
| Trading rules analytics | `Features/Analytics/TradingRulesComplianceHomeRouteView.swift`, detail/drill views | scope controllers | P1 | L | Y | Legacy collapsible sections remain |
| Reports / AI analyst hub | `Features/Reports/Views/ReportsScreenView.swift`, `ReportDetailView.swift` | `ReportsScreenViewModel.swift` | P1 | M | Y | Pro gate `.aiAnalyst` |
| Psychology analytics | `Features/PsychologyAnalytics/PsychologyAnalyticsDetailView.swift` | scope controller | P1 | M | Y | Free preview wrapper in shell |
| Psychology coach | `Features/PsychologyCoach/*` | — | P1 | L | Y | BFF `/api/psychology-coach` |
| Prop firm detail | `Features/PropFirm/Views/PropFirmDetailView.swift` | `PropFirmDetailViewModel.swift` | P2 | M | Y | Free tier blocked in `PropFirmHomeRouteView` |
| Prop firm expenses | `Features/PropFirmExpenses/PropFirmExpensesView.swift` | — | P2 | M | Y | — |
| Payouts / accounts | `Features/Home/Payouts/*`, settings trading accounts | `ManageAccountsViewModel.swift` | P1 | M | Y | — |
| Backtest lab | `Features/Home/BacktestLab/*` | — | P2 | M | Y | — |
| Daily check-in | `Features/DailyCheckIn/*` | — | P2 | M | Y | — |
| Home placeholders | `NavigationInfrastructurePlaceholder` for `.tools`, `.achievements`, `.streaks` | — | P3 | S | N | **Confirmed** missing UI |

---

## Social feed, explore, leaderboard

| Screen | Primary files | ViewModels | Priority | Size | Backend | Notes |
|--------|---------------|------------|----------|------|---------|-------|
| Feed home | `Features/Feed/Views/FeedHomeView.swift` | `FeedScreenViewModel.swift` | P1 | L | Y | Opaque chrome mode; clips sub-system |
| Clips pager | `Features/Feed/Views/FeedClipsPagerView.swift` | — | P1 | L | Y | UIKit pager — performance critical |
| Stories | `FeedStoryViewerView.swift` | viewer VM | P2 | L | Y | Story RPCs + media access |
| Explore | `Features/Explore/Views/ExploreHomeView.swift` | `ExploreViewModel.swift` | P2 | M | Y | Live traders BFF + RPCs |
| Suggested traders | `SuggestedTradersView.swift` | `SuggestedTradersViewModel.swift` | P2 | M | Y | — |
| Leaderboard | `Features/Leaderboard/Views/LeaderboardScreenView.swift` | `LeaderboardScreenViewModel.swift` | P2 | M | Y | — |

---

## Create (post, reel, story, achievement)

| Screen | Primary files | ViewModels | Priority | Size | Backend | Notes |
|--------|---------------|------------|----------|------|---------|-------|
| Create post | `Features/Create/Post/Views/CreatePostView.swift` | `CreatePostViewModel.swift` | P2 | M | Y | `CreateComposerChrome` |
| Create reel | `Features/Create/Reel/Views/CreateReelView.swift` | `CreateReelViewModel.swift` | P2 | L | Y | Upload pipeline |
| Create story | `Features/Create/Story/Views/CreateStoryView.swift`, `StoryEditorView.swift` | `CreateStoryViewModel.swift` | P2 | L | Y | — |
| Drafts | `Features/Create/Drafts/ContentDraftsListView.swift` | — | P2 | M | Y | — |
| Global upload | `Features/GlobalUpload/GlobalUploadStatusBar.swift` | `GlobalUploadCoordinator` | P1 | M | Y | Shell overlay |

---

## Messages and groups

| Screen | Primary files | ViewModels | Priority | Size | Backend | Notes |
|--------|---------------|------------|----------|------|---------|-------|
| Inbox | `Features/Messages/Views/MessagesHomeView.swift` | `MessagesHomeViewModel.swift` | P1 | L | Y | **Security Phase 4A** RPCs — do not alter in UX branch without coordination |
| Conversation (DM/group) | `Features/Messages/Conversation/ConversationView.swift` | `ConversationViewModel.swift` | P1 | L | Y | Thread scroll UIKit layout |
| New chat | `NewChatPickerView.swift` | `NewChatViewModel.swift` | P2 | M | Y | — |
| Group settings / members | `GroupConversationSettingsView.swift`, `GroupConversationMembersView.swift` | — | P2 | M | Y | — |

---

## Trading rooms, voice, livestream

| Screen | Primary files | Coordinators | Priority | Size | Backend | Notes |
|--------|---------------|--------------|----------|------|---------|-------|
| Rooms home | `Features/TradeRooms/Home/TradeRoomsHomeView.swift` | `TradeRoomsHomeViewModel.swift` | P2 | M | Y | Screenshots available |
| Room conversation | `Features/TradeRooms/Conversation/RoomConversationView.swift` | `RoomConversationViewModel.swift` | P2 | L | Y | Live controls embedded |
| Room manage / info | `ManageRoomView.swift`, `RoomInfoView.swift`, `RoomSettingsView.swift` | respective VMs | P2 | L | Y | — |
| Broadcast watch | `Features/TradeRooms/Live/RoomBroadcastWatchView.swift` | `RoomBroadcastCoordinator` | **P0** (priority feature) | L | Y | See livestream audit |
| OBS manage | `TradeRoomObsLiveManageStreamView.swift` | `TradeRoomObsBroadcastController` | P2 | L | Y | OBS-only host on iOS |
| Voice bar / sheet | `RoomLiveVoiceBar.swift`, `RoomLiveVoiceControlsSheet.swift` | `RoomLiveVoiceCoordinator` | **P0** | L | Y | Persists across tabs |

---

## Profile, activity, settings

| Screen | Primary files | ViewModels | Priority | Size | Backend | Notes |
|--------|---------------|------------|----------|------|---------|-------|
| Profile | `Features/Profile/Views/ProfileView.swift` | `ProfileScreenViewModel.swift` + tab VMs | P1 | L | Y | Many sub-tabs |
| Profile insights | `Features/Profile/Insights/ProfileInsightsView.swift` | — | P2 | M | Y | Backend V2 flags |
| Follow lists | `Features/Profile/FollowList/FollowListView.swift` | — | P2 | M | Y | — |
| Activity | `Features/Activity/Views/ActivityHomeView.swift` | `ActivityHomeViewModel.swift` | P2 | M | Y | — |
| Settings home | `Features/Settings/Views/SettingsHomeView.swift` | — | P2 | M | Y | Screenshots available |
| Settings destinations | `SettingsDestinationView.swift` | per-section VMs | P2 | M | Y | Router |
| Subscription / paywall | `SettingsSubscriptionView.swift`, `ProUpgradeGateSheet.swift` | `SettingsSubscriptionViewModel`, coordinators | P1 | M | Y | StoreKit + entitlement |
| Broker integrations | `Features/Settings/BrokerIntegrations/BrokerIntegrationsView.swift` | — | P1 | M | Y | **Broker Phase 3** — no credential UI changes without security review |
| CSV import | `Features/CSVImport/Views/CSVImportView.swift` | `CSVImportViewModel.swift` | P1 | L | Y | Screenshot corpus |
| Notifications prefs | `SettingsNotificationsView.swift` | — | P2 | M | Y | — |

---

## Trade AI

| Screen | Primary files | Priority | Size | Backend | Notes |
|--------|---------------|----------|------|---------|-------|
| General coach | `Features/TradeAI/Views/GeneralTradeAICoachView.swift` | P1 | L | Y | Pro gate |
| Trade-scoped AI | `IndividualTradeAICoachView.swift`, `TradeAIConversationHostView.swift` | P1 | L | Y | BFF `/api/ai/*` |
| Trade detail AI section | `TradeAISectionView.swift` | P1 | M | Y | — |

---

## Visual inconsistency patterns (cross-screen)

| Pattern | Severity | Classification |
|---------|----------|----------------|
| Mixed card chrome vs `ExperienceCard` | Medium | **Confirmed** structural inconsistency |
| Feed opaque vs home translucent bars | Low | **Confirmed** intentional |
| Monetization custom buttons vs `ExperienceButton` | Medium | **Confirmed** |
| Explore redacted placeholders vs skeleton tokens | Low | Subjective |
| Immersive full-bleed vs dashboard grouped rows | Low | Intentional genre split |

---

## Usability concerns (confirmed where noted)

| Screen | Issue | Type |
|--------|-------|------|
| Analyst deep link | Routes to dashboard | **Confirmed** routing bug |
| Placeholder home routes | Tools/achievements/streaks | **Confirmed** incomplete |
| Add trade | Very large single view | **Suspected** cognitive load |
| Broadcast watch | Rich controls — learning curve | Subjective |

---

## Modernization requires backend changes?

| Workstream | Backend change needed? |
|------------|------------------------|
| Tab bar / materials / typography | **No** |
| Dashboard layout refresh | **No** (preserve bootstrap RPCs) |
| Card consolidation | **No** |
| Livestream player chrome | **No** for most; PiP/background **Yes** |
| Fix analyst deep link | **No** — routing only |
| New home routes for tools/achievements | **Maybe** — if not placeholder-only |

---

## Recommended implementation order (screen-level)

1. **Shell + tab bar** (`MainTabShellView`, tab icons, voice/broadcast inset layout)
2. **Dashboard** (`DashboardHomeView` + surfaces)
3. **Feed home header** (not clips pager internals first)
4. **Messages inbox** (rows + skeleton consolidation)
5. **Profile header + section picker**
6. **Broadcast watch + mini-player** (presentation)
7. **Settings + paywall** (align monetization components)
8. **Secondary:** Explore, leaderboard, room chrome, create composers

See **`IOS_MODERNIZATION_ROADMAP.md`** for phased delivery.