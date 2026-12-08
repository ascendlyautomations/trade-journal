import SwiftUI

/// Production retained 5-tab shell.
///
/// Create is an action tab: selection presents compose UI and does not steal
/// the content tab's retained stack.
struct MainTabShellView: View {
    @Bindable var store: NavigationStore
    let coordinator: NavigationCoordinator
    let authenticationCoordinator: AuthenticationCoordinator
    @Bindable var currentUserProfile: CurrentUserProfileStore
    var showsDemoExperienceChrome: Bool = false
    @Bindable private var viewerStoryStore = ViewerActiveStoryStore.shared
    @Bindable private var postTradeReflectionGate = PostTradeReflectionGate.shared
    @Bindable private var globalUploadCoordinator = GlobalUploadCoordinator.shared
    @Bindable private var liveVoiceCoordinator = RoomLiveVoiceCoordinator.shared
    @Bindable private var broadcastCoordinator = RoomBroadcastCoordinator.shared
    @Bindable private var obsBroadcastController = TradeRoomObsBroadcastController.shared
    @Environment(\.appEnvironment) private var appEnvironment
    @State private var reflectionError: String?

    var body: some View {
        // Edge-anchored tab bar (not floating capsule). Background reaches the
        // physical bottom; interactive items remain in the bottom safe area.
        // `tabBarMinimizeBehavior` is iOS 26+; on iOS 18 the tab bar never minimizes.
        Group {
            if #available(iOS 26.0, *) {
                tabView.tabBarMinimizeBehavior(.never)
            } else {
                tabView
            }
        }
        .tradeRoomBroadcastViewerSheet(
            coordinator: broadcastCoordinator,
            currentUserProfile: currentUserProfile,
            imagePipeline: appEnvironment.data.imagePipeline
        )
        .tradeRoomObsManageStreamSheet(
            broadcastCoordinator: broadcastCoordinator,
            obsController: obsBroadcastController,
            currentUserProfile: currentUserProfile,
            imagePipeline: appEnvironment.data.imagePipeline
        )
        .globalUploadPageLayout()
        .experienceAppChrome(usesFeedOpaqueChrome: store.selectedTab == .feed)
        .globalUploadQueueSheet(coordinator: globalUploadCoordinator)
        .proUpgradeSheet()
        .aiCoachLockedGate()
        .traxsProPreviewCover(data: appEnvironment.data, navigationCoordinator: coordinator)
        .freePlanAccountSlotOverlay()
        .sheet(isPresented: Binding(
            get: { postTradeReflectionGate.pendingTrade != nil },
            set: { isPresented in
                if !isPresented { postTradeReflectionGate.clear() }
            }
        )) {
            if let trade = postTradeReflectionGate.pendingTrade {
                PostTradeReflectionSheet(
                    trade: trade,
                    onSave: { patch in
                        reflectionError = await postTradeReflectionGate.saveReflection(
                            patch: patch,
                            trades: appEnvironment.data.trades,
                            detailCache: appEnvironment.data.detailCache
                        )
                    },
                    onSkip: { postTradeReflectionGate.clear() }
                )
                .experienceProtectedFormDismiss()
            }
        }
        .alert("Reflection", isPresented: Binding(
            get: { reflectionError != nil },
            set: { if !$0 { reflectionError = nil } }
        )) {
            Button("OK", role: .cancel) { reflectionError = nil }
        } message: {
            Text(reflectionError ?? "")
        }
        .vaultConfirmationOverlay(store: appEnvironment.data.vaultStore)
        .liveRealtimeSessionSwitchOverlay()
        .broadcastStreamEndedOverlay(
            notice: broadcastCoordinator.streamEndedNotice,
            onClose: { broadcastCoordinator.acknowledgeStreamEndedNotice() }
        )
        .broadcastStreamRemovalOverlay(
            notice: broadcastCoordinator.streamRemovalNotice,
            onClose: { broadcastCoordinator.acknowledgeStreamRemovalNotice() }
        )
        .broadcastStreamConnectionLostOverlay(
            notice: broadcastCoordinator.streamConnectionLostNotice,
            onRetry: {
                Task { await broadcastCoordinator.retryWatchAfterConnectionLoss() }
            },
            onClose: { broadcastCoordinator.acknowledgeStreamConnectionLostNotice() }
        )
        .broadcastSpeakInviteOverlay(coordinator: broadcastCoordinator)
        .broadcastFloatingMiniPlayerOverlay(coordinator: broadcastCoordinator)
        .saveSuccessToastOverlay()
        .onChange(of: store.selectedTab) { _, tab in
            MainThreadOperationTracker.push("tab.select.\(tab.rawValue)")
            defer { MainThreadOperationTracker.pop("tab.select.\(tab.rawValue)") }
            ProductAnalyticsCoordinator.shared.bind(repository: appEnvironment.data.analytics)
            ProductAnalyticsCoordinator.shared.noteScreen(ProductAnalyticsCoordinator.shared.mapTabToScreen(tab))
            AuthenticatedLaunchPhasing.noteActiveTab(tab)
            OwnerAccountFilterDropdownController.shared.dismiss()
            syncFeedScopedBarChrome(isFeedTab: tab == .feed)
            MainTabBarLayoutMetrics.shared.refresh()
        }
        .onChange(of: ContentMutationStore.shared.revision) { _, _ in
            guard let profileID = currentUserProfile.profile?.id else { return }
            switch ContentMutationStore.shared.latest {
            case .story(let story):
                viewerStoryStore.applyStoryCreated(story, viewerID: profileID)
                FeedStoriesCatalogStore.shared.upsertStory(story, viewerID: profileID)
            case .storyDeleted(let storyID):
                viewerStoryStore.applyStoryDeleted(storyID)
            default:
                break
            }
            viewerStoryStore.reconcileExpired()
        }
        .onChange(of: AccountMutationStore.shared.revision) { _, _ in
            guard case .generic = AccountMutationStore.shared.latestKind else { return }
            OwnerAccountFilterDropdownController.shared.dismiss()
            TradingRulesCompliancePresentationBridge.handleOwnerAccountMutation()
        }
        .onChange(of: CopyTradingGroupsMutationStore.shared.revision) { _, _ in
            OwnerAccountFilterDropdownController.shared.dismiss()
        }
        .onAppear {
            ProductAnalyticsCoordinator.shared.bind(repository: appEnvironment.data.analytics)
            ProductAnalyticsCoordinator.shared.noteScreen(
                ProductAnalyticsCoordinator.shared.mapTabToScreen(store.selectedTab)
            )
            syncFeedScopedBarChrome(isFeedTab: store.selectedTab == .feed)
            broadcastCoordinator.bindOpenProfile { profileID in
                coordinator.openExternal(.feed(.profile(profileID)))
            }
            broadcastCoordinator.bindOpenTrade { tradeID in
                let cache = appEnvironment.data.detailCache
                if let preview = broadcastCoordinator.chatSharedTrades[tradeID] {
                    SocialTradeOpenHandoff.stage(preview, for: tradeID)
                    cache.ensurePresentationSeed(forPreview: preview)
                }
                coordinator.openExternal(.feed(.trade(tradeID)))
            }
            FirstTradeDetailCoachmarkStore.shared.configure(
                viewerID: currentUserProfile.profile?.id,
                navigationCoordinator: coordinator
            )
            guard let profileID = currentUserProfile.profile?.id else { return }
            viewerStoryStore.reconcileFromFeedCache(viewerID: profileID)
            viewerStoryStore.reconcileExpired()
        }
        .onChange(of: currentUserProfile.profile?.id) { _, profileID in
            FirstTradeDetailCoachmarkStore.shared.configure(
                viewerID: profileID,
                navigationCoordinator: coordinator
            )
        }
#if DEBUG
        .overlay(alignment: .topLeading) {
            NavigationPathProbe(store: store)
        }
#endif
    }

    private var tabView: some View {
        TabView(selection: tabSelection) {
            Tab(
                TabIdentifier.home.displayName,
                image: TabIdentifier.home.tabBarImageAssetName!,
                value: TabIdentifier.home
            ) {
                HomeNavigationStack(
                    store: store,
                    coordinator: coordinator,
                    authenticationCoordinator: authenticationCoordinator,
                    currentUserProfile: currentUserProfile
                )
                .tabActivation(isActive: store.selectedTab == .home)
            }

            Tab(
                TabIdentifier.feed.displayName,
                image: TabIdentifier.feed.tabBarImageAssetName!,
                value: TabIdentifier.feed
            ) {
                FeedNavigationStack(store: store, coordinator: coordinator)
                    .tabActivation(isActive: store.selectedTab == .feed)
            }

            Tab(TabIdentifier.create.displayName, systemImage: TabIdentifier.create.systemImage, value: TabIdentifier.create) {
                // Action tab, selection is intercepted; keep a real view so the tab bar never blanks.
                CreateTabPlaceholder()
            }

            Tab(TabIdentifier.messages.displayName, systemImage: TabIdentifier.messages.systemImage, value: TabIdentifier.messages) {
                MessagesNavigationStack(
                    store: store,
                    coordinator: coordinator,
                    authenticationCoordinator: authenticationCoordinator,
                    currentUserProfile: currentUserProfile
                )
                .tabActivation(isActive: store.selectedTab == .messages)
            }

            // Profile tab, circular session avatar when available; SF Symbol fallback.
            Tab(value: TabIdentifier.profile) {
                ProfileNavigationStack(
                    store: store,
                    coordinator: coordinator,
                    authenticationCoordinator: authenticationCoordinator,
                    currentUserProfile: currentUserProfile
                )
                .tabActivation(isActive: store.selectedTab == .profile)
            } label: {
                Label {
                    Text(TabIdentifier.profile.displayName)
                } icon: {
                    ProfileTabBarIcon(
                        tabAvatar: currentUserProfile.tabBarAvatarUIImage,
                        isSelected: store.selectedTab == .profile,
                        showsStoryRing: viewerStoryStore.activeStory != nil
                    )
                }
                .id(currentUserProfile.tabAvatarRevision)
            }
        }
        .background {
            CreateTabSelectionGate(
                isEnabled: CreateTabGateNavigationPolicy.shouldAllowCreateTabShield(
                    selectedTab: store.selectedTab,
                    paths: store.paths
                ),
                messagesPathDepth: store.paths.messages.count,
                selectedTabName: store.selectedTab.rawValue,
                onCreate: {
                    coordinator.invokeCreateAction(source: .createTabGateShield)
                }
            )
        }
        .tabViewStyle(.tabBarOnly)
        .liveVoiceTabShellLayout(
            showsDemoLeave: showsDemoExperienceChrome,
            broadcastCoordinator: broadcastCoordinator,
            liveVoiceCoordinator: liveVoiceCoordinator,
            imagePipeline: appEnvironment.data.imagePipeline
        )
        .background {
            ContextualTourMainTabBarFrameReporter()
        }
    }

    private var tabSelection: Binding<TabIdentifier> {
        Binding(
            get: { store.selectedTab },
            set: { newValue in
                coordinator.selectTab(newValue)
            }
        )
    }

    private func syncFeedScopedBarChrome(isFeedTab: Bool) {
        ExperienceNavigationBarAppearance.usesFeedOpaqueChrome = isFeedTab
        ExperienceNavigationBarAppearance.syncShellBarChrome()
    }
}

// MARK: - Per-tab stacks

struct HomeNavigationStack: View {
    @Bindable var store: NavigationStore
    let coordinator: NavigationCoordinator
    let authenticationCoordinator: AuthenticationCoordinator
    @Bindable var currentUserProfile: CurrentUserProfileStore
    @Environment(\.appEnvironment) private var appEnvironment

    var body: some View {
        NavigationStack(path: homePath) {
            DashboardHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
            .navigationDestination(for: HomeRoute.self) { route in
                homeDestination(route)
                    .experienceChevronOnlyBackNavigationChrome(
                        when: ExperiencePushedBackChromePolicy.wrapsHome(route)
                    )
                    .id(store.externalDestinationIdentity(for: ExternalDestinationIdentity.epochKey(for: route)))
            }
        }
        .environment(\.stackNavigation, StackNavigation.home(store: store))
        .modifier(LegacyDemoLeaveButtonInsetModifier())
    }

    private var homePath: Binding<[HomeRoute]> {
        Binding(
            get: { store.paths.home },
            set: { store.paths.home = $0 }
        )
    }

    @ViewBuilder
    private func homeDestination(_ route: HomeRoute) -> some View {
        switch route {
        case .tradeDetail(let tradeID):
            JournalTradeDetailView(
                tradeID: tradeID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .trades:
            TradeHistoryView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .calendar:
            CalendarHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradingDay(let dayKey):
            TradingDayDetailView(
                dayKey: dayKey,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .propFirm(let accountID):
            PropFirmHomeRouteView(
                accountID: accountID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .propFirmPayouts(let accountID):
            PropFirmPayoutsHomeRouteView(
                accountID: accountID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .reports:
            ReportsHomeRouteView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .backtest:
            BacktestLabView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .backtestCalendar:
            BacktestCalendarView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .backtestTradingDay(let dayKey):
            BacktestTradingDayDetailView(
                dayKey: dayKey,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .payouts:
            PayoutsScreenView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .withdrawalDetail(let historyItemID):
            WithdrawalDetailView(
                historyItemID: historyItemID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .achievementDetail(let achievementID):
            AchievementDetailView(
                achievementID: achievementID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .report(let reportID):
            ReportDetailHomeRouteView(
                reportID: reportID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .checkInHistory:
            CheckInHistoryView(data: appEnvironment.data, navigationCoordinator: coordinator)
        case .checkInDay(let dateKey):
            CheckInDayDetailView(
                dateKey: dateKey,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .activity:
            ActivityHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .home
            )
        case .followRequests:
            FollowRequestsView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradeRoomJoinRequest(let requestID):
            TradeRoomJoinRequestDetailView(
                requestID: requestID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .home
            )
        case .socialTrade(let tradeID):
            SocialTradeDetailView(
                tradeID: tradeID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .post(let postID):
            PostDetailView(
                postID: postID,
                loadSource: coordinator.postDetailLoadSource(for: postID),
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .reel(let reelID):
            ClipDetailView(
                reelID: reelID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .otherProfile(let profileID):
            ProfileView(
                profileID: profileID,
                currentUserProfile: currentUserProfile,
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .followers(let profileID):
            FollowListView(
                kind: .followers,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .following(let profileID):
            FollowListView(
                kind: .following,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .room(let roomID):
            RoomConversationView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .home,
                externalPresentationIdentity: store.externalDestinationIdentity(
                    for: ExternalDestinationIdentity.epochKey(for: route)
                )
            )
        case .rooms:
            TradeRoomsHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .home
            )
        case .affiliate:
            if IosSubscriptionReleaseConfiguration.iosReferralProgramEnabled {
                SettingsAffiliateView(data: appEnvironment.data)
            } else {
                SettingsHomeView(authenticationCoordinator: authenticationCoordinator)
            }
        case .psychologyAnalytics:
            PsychologyAnalyticsHomeRouteView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .tradingRulesAnalytics:
            TradingRulesComplianceHomeRouteView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .tradingRulesRuleDetail(let ruleIDRaw):
            TradingRulesRuleDetailView(
                ruleIDRaw: ruleIDRaw,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesDayDetail(let dayKey):
            TradingRulesDayDetailView(
                dayKey: dayKey,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesTrends:
            TradingRulesComplianceTrendsView()
        case .tradingRulesViolationHistory:
            TradingRulesViolationHistoryGroupsView(
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingScorecard:
            TradingScorecardDetailView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .psychologyCoach:
            PsychologyCoachHomeRouteView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradeAIConversation(let tradeID, let conversationID):
            TradeAIConversationHomeRouteView(
                tradeID: tradeID,
                conversationID: conversationID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .individualTradeAICoach:
            IndividualTradeAICoachHomeRouteView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradeAIHub, .generalTradeCoach:
            GeneralTradeAICoachHomeRouteView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .settings(let settingsRoute):
            SettingsDestinationView(
                route: settingsRoute,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                authenticationCoordinator: authenticationCoordinator,
                currentUserProfile: currentUserProfile
            )
        case .analyst:
            // Legacy /analyst links, Trade AI lives on trade detail, not a standalone screen.
            // Own model so this destination's onDisappear does not stop the Home tab's realtime.
            DashboardHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                retainsTabPresentation: false
            )
        default:
            NavigationInfrastructurePlaceholder(
                title: homeTitle(route),
                subtitle: String(describing: route),
                systemImage: "chart.line.uptrend.xyaxis"
            )
            .experienceNavigationTitle(homeTitle(route))
        }
    }

    private func homeTitle(_ route: HomeRoute) -> String {
        switch route {
        case .trades: return "Trades"
        case .tradeDetail: return "Trade"
        case .calendar: return "Calendar"
        case .tradingDay: return "Trading Day"
        case .tools: return "Tools"
        case .propFirm: return ""
        case .propFirmPayouts: return "Payouts"
        case .analyst: return "Analyst"
        case .backtest: return "Backtest"
        case .backtestCalendar: return "Backtest Calendar"
        case .backtestTradingDay: return "Trading Day"
        case .achievements: return "Achievements"
        case .achievementDetail: return "Achievement"
        case .streaks: return "Streaks"
        case .reports: return "Reports"
        case .payouts: return "Withdrawals"
        case .withdrawalDetail: return "Withdrawal"
        case .report: return "Report"
        case .psychologyAnalytics: return "Psychology Analytics"
        case .tradingRulesAnalytics: return "Trading Rules Analytics"
        case .tradingRulesRuleDetail: return "Rule detail"
        case .tradingRulesDayDetail: return "Trading day"
        case .tradingRulesTrends: return "Trading Rules Trends"
        case .tradingRulesViolationHistory: return "Violation history"
        case .tradingScorecard: return DashboardScorecardDisplayCopy.sectionTitle
        case .psychologyCoach: return "Psychology Coach"
        case .generalTradeCoach, .tradeAIHub: return "General Trade AI"
        case .individualTradeAICoach: return "Individual Trade AI"
        case .tradeAIConversation: return "Trade AI"
        case .checkInHistory: return "Check-In History"
        case .checkInDay: return "Daily Check-In"
        case .activity: return "Activity"
        case .followRequests: return "Follow Requests"
        case .tradeRoomJoinRequest: return "Join Request"
        case .socialTrade: return "Trade"
        case .post: return "Post"
        case .reel: return "Clip"
        case .otherProfile: return "Profile"
        case .followers: return "Followers"
        case .following: return "Following"
        case .room: return "Trade Room"
        case .rooms: return "Trade Rooms"
        case .affiliate: return "Affiliate"
        case .settings(let route): return route.title
        }
    }
}

struct FeedNavigationStack: View {
    @Bindable var store: NavigationStore
    let coordinator: NavigationCoordinator
    @Environment(\.appEnvironment) private var appEnvironment

    var body: some View {
        NavigationStack(path: feedPath) {
            FeedHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                currentUserProfile: appEnvironment.currentUserProfile
            )
            .navigationDestination(for: FeedRoute.self) { route in
                feedDestination(route)
                    .experienceChevronOnlyBackNavigationChrome(
                        when: ExperiencePushedBackChromePolicy.wrapsFeed(route)
                    )
                    .id(store.externalDestinationIdentity(for: ExternalDestinationIdentity.epochKey(for: route)))
            }
        }
        .environment(\.stackNavigation, StackNavigation.feed(store: store))
        .modifier(LegacyDemoLeaveButtonInsetModifier())
    }

    private var feedPath: Binding<[FeedRoute]> {
        Binding(
            get: { store.paths.feed },
            set: { store.paths.feed = $0 }
        )
    }

    @ViewBuilder
    private func feedDestination(_ route: FeedRoute) -> some View {
        switch route {
        case .trade(let tradeID):
            SocialTradeDetailView(
                tradeID: tradeID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .post(let postID):
            PostDetailView(
                postID: postID,
                loadSource: coordinator.postDetailLoadSource(for: postID),
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .reel(let reelID):
            ClipDetailView(
                reelID: reelID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .achievement(let achievementID):
            AchievementDetailView(
                achievementID: achievementID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .profile(let profileID):
            ProfileView(
                profileID: profileID,
                currentUserProfile: appEnvironment.currentUserProfile,
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .followers(let profileID):
            FollowListView(
                kind: .followers,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .following(let profileID):
            FollowListView(
                kind: .following,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .rooms:
            TradeRoomsHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed
            )
        case .room(let roomID):
            RoomConversationView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed,
                externalPresentationIdentity: store.externalDestinationIdentity(
                    for: ExternalDestinationIdentity.epochKey(for: route)
                )
            )
        case .roomMembers(let roomID):
            RoomMembersView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed
            )
        case .roomInfo(let roomID):
            RoomInfoView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed
            )
        case .manageRoom(let roomID):
            ManageRoomView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed
            )
        case .roomSettings(let roomID):
            RoomSettingsView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .feed
            )
        case .story(let storyID):
            FeedStoryViewerView(
                storyID: storyID,
                entryContext: .feedCarousel,
                data: appEnvironment.data,
                onClose: { coordinator.pop() }
            )
        case .explore:
            ExploreHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .suggestedTraders:
            SuggestedTradersView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .leaderboard:
            LeaderboardScreenView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradingRulesAnalytics:
            TradingRulesComplianceHomeRouteView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .tradingRulesRuleDetail(let ruleIDRaw):
            TradingRulesRuleDetailView(
                ruleIDRaw: ruleIDRaw,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesDayDetail(let dayKey):
            TradingRulesDayDetailView(
                dayKey: dayKey,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesTrends:
            TradingRulesComplianceTrendsView()
        case .tradingRulesViolationHistory:
            TradingRulesViolationHistoryGroupsView(
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        default:
            NavigationInfrastructurePlaceholder(
                title: feedTitle(route),
                subtitle: String(describing: route),
                systemImage: "rectangle.stack"
            )
            .experienceNavigationTitle(feedTitle(route))
        }
    }

    private func feedTitle(_ route: FeedRoute) -> String {
        switch route {
        case .post: return "Post"
        case .reel: return "Clip"
        case .story: return "Story"
        case .trade: return "Trade"
        case .achievement: return "Achievement"
        case .profile: return "Profile"
        case .followers: return "Followers"
        case .following: return "Following"
        case .explore: return "Explore"
        case .suggestedTraders: return "Suggested Traders"
        case .leaderboard: return "Leaderboards"
        case .rooms: return "Trade Rooms"
        case .room: return "Trade Room"
        case .roomMembers: return "Members"
        case .roomInfo: return "Room Info"
        case .manageRoom: return "Manage Room"
        case .roomSettings: return "Trade Room Settings"
        case .settings(let route): return route.title
        case .tradingRulesAnalytics: return "Trading Rules Analytics"
        case .tradingRulesRuleDetail: return "Rule detail"
        case .tradingRulesDayDetail: return "Trading day"
        case .tradingRulesTrends: return "Trading Rules Trends"
        case .tradingRulesViolationHistory: return "Violation history"
        }
    }
}

struct MessagesNavigationStack: View {
    @Bindable var store: NavigationStore
    let coordinator: NavigationCoordinator
    let authenticationCoordinator: AuthenticationCoordinator
    @Bindable var currentUserProfile: CurrentUserProfileStore
    @Environment(\.appEnvironment) private var appEnvironment

    var body: some View {
        NavigationStack(path: messagesPath) {
            MessagesHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
            .navigationDestination(for: MessagesRoute.self) { route in
                messagesDestination(route)
                    .experienceChevronOnlyBackNavigationChrome(
                        when: ExperiencePushedBackChromePolicy.wrapsMessages(route)
                    )
                    .id(store.externalDestinationIdentity(for: ExternalDestinationIdentity.epochKey(for: route)))
            }
        }
        .environment(\.stackNavigation, StackNavigation.messages(store: store))
        .modifier(LegacyDemoLeaveButtonInsetModifier())
    }

    private var messagesPath: Binding<[MessagesRoute]> {
        Binding(
            get: { store.paths.messages },
            set: { store.paths.messages = $0 }
        )
    }

    @ViewBuilder
    private func messagesDestination(_ route: MessagesRoute) -> some View {
        switch route {
        case .thread(let conversationID):
            ConversationView(
                conversationID: conversationID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .profile(let profileID):
            ProfileView(
                profileID: profileID,
                currentUserProfile: appEnvironment.currentUserProfile,
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .followers(let profileID):
            FollowListView(
                kind: .followers,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .following(let profileID):
            FollowListView(
                kind: .following,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .rooms:
            TradeRoomsHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .messages
            )
        case .room(let roomID):
            RoomConversationView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                externalPresentationIdentity: store.externalDestinationIdentity(
                    for: ExternalDestinationIdentity.epochKey(for: route)
                )
            )
        case .roomMembers(let roomID):
            RoomMembersView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .roomInfo(let roomID):
            RoomInfoView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .manageRoom(let roomID):
            ManageRoomView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .roomSettings(let roomID):
            RoomSettingsView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .sharedTrade(let tradeID):
            SocialTradeDetailView(
                tradeID: tradeID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .sharedPost(let postID):
            PostDetailView(
                postID: postID,
                loadSource: coordinator.postDetailLoadSource(for: postID),
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .sharedReel(let reelID):
            ClipDetailView(
                reelID: reelID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .sharedAchievement(let achievementID):
            AchievementDetailView(
                achievementID: achievementID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .settings(let settingsRoute):
            SettingsDestinationView(
                route: settingsRoute,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                authenticationCoordinator: authenticationCoordinator,
                currentUserProfile: currentUserProfile
            )
        case .tradingRulesAnalytics:
            TradingRulesComplianceHomeRouteView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .tradingRulesRuleDetail(let ruleIDRaw):
            TradingRulesRuleDetailView(
                ruleIDRaw: ruleIDRaw,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesDayDetail(let dayKey):
            TradingRulesDayDetailView(
                dayKey: dayKey,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesTrends:
            TradingRulesComplianceTrendsView()
        case .tradingRulesViolationHistory:
            TradingRulesViolationHistoryGroupsView(
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradeAIHub:
            GeneralTradeAICoachHomeRouteView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradeAIConversation(let conversationID, let tradeID):
            if let tradeID {
                TradeAIConversationHomeRouteView(
                    tradeID: tradeID,
                    conversationID: conversationID,
                    data: appEnvironment.data,
                    navigationCoordinator: coordinator
                )
            } else {
                GeneralTradeAICoachHomeRouteView(
                    data: appEnvironment.data,
                    navigationCoordinator: coordinator,
                    initialConversationID: conversationID
                )
            }
        }
    }

    private func messagesTitle(_ route: MessagesRoute) -> String {
        switch route {
        case .thread: return "Conversation"
        case .sharedTrade: return "Shared Trade"
        case .sharedPost: return "Shared Post"
        case .sharedReel: return "Shared Clip"
        case .sharedAchievement: return "Shared Achievement"
        case .profile: return "Profile"
        case .followers: return "Followers"
        case .following: return "Following"
        case .rooms: return "Trade Rooms"
        case .room: return "Trade Room"
        case .roomMembers: return "Members"
        case .roomInfo: return "Room Info"
        case .manageRoom: return "Manage Room"
        case .roomSettings: return "Trade Room Settings"
        case .settings(let settingsRoute): return settingsRoute.title
        case .tradingRulesAnalytics: return "Trading Rules Analytics"
        case .tradingRulesRuleDetail: return "Rule detail"
        case .tradingRulesDayDetail: return "Trading day"
        case .tradingRulesTrends: return "Trading Rules Trends"
        case .tradingRulesViolationHistory: return "Violation history"
        case .tradeAIHub: return "General Trade AI"
        case .tradeAIConversation: return "Trade AI"
        }
    }
}

struct ProfileNavigationStack: View {
    @Bindable var store: NavigationStore
    let coordinator: NavigationCoordinator
    let authenticationCoordinator: AuthenticationCoordinator
    @Bindable var currentUserProfile: CurrentUserProfileStore
    @Environment(\.appEnvironment) private var appEnvironment

    var body: some View {
        NavigationStack(path: profilePath) {
            ProfileView(
                store: currentUserProfile,
                navigationCoordinator: coordinator,
                authenticationCoordinator: authenticationCoordinator,
                data: appEnvironment.data
            )
            .navigationDestination(for: ProfileRoute.self) { route in
                profileDestination(route)
                    .experienceChevronOnlyBackNavigationChrome(
                        when: ExperiencePushedBackChromePolicy.wrapsProfile(route)
                    )
                    .id(store.externalDestinationIdentity(for: ExternalDestinationIdentity.epochKey(for: route)))
            }
        }
        .environment(\.stackNavigation, StackNavigation.profile(store: store))
        .modifier(LegacyDemoLeaveButtonInsetModifier())
    }

    private var profilePath: Binding<[ProfileRoute]> {
        Binding(
            get: { store.paths.profile },
            set: { store.paths.profile = $0 }
        )
    }

    @ViewBuilder
    private func profileDestination(_ route: ProfileRoute) -> some View {
        switch route {
        case .trade(let tradeID):
            SocialTradeDetailView(
                tradeID: tradeID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .post(let postID):
            PostDetailView(
                postID: postID,
                loadSource: coordinator.postDetailLoadSource(for: postID),
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .reel(let reelID):
            ClipDetailView(
                reelID: reelID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .achievement(let achievementID):
            AchievementDetailView(
                achievementID: achievementID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .followers(let profileID):
            FollowListView(
                kind: .followers,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .following(let profileID):
            FollowListView(
                kind: .following,
                listOwnerID: profileID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .otherProfile(let profileID):
            ProfileView(
                profileID: profileID,
                currentUserProfile: currentUserProfile,
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .profileInsights:
            ProfileInsightsView(
                rpc: appEnvironment.data.rpc,
                navigationCoordinator: coordinator
            )
        case .rooms:
            TradeRoomsHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .room(let roomID):
            RoomConversationView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile,
                externalPresentationIdentity: store.externalDestinationIdentity(
                    for: ExternalDestinationIdentity.epochKey(for: route)
                )
            )
        case .roomMembers(let roomID):
            RoomMembersView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .roomInfo(let roomID):
            RoomInfoView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .manageRoom(let roomID):
            ManageRoomView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .roomSettings(let roomID):
            RoomSettingsView(
                roomID: roomID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .settings(let settingsRoute):
            SettingsDestinationView(
                route: settingsRoute,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                authenticationCoordinator: authenticationCoordinator,
                currentUserProfile: currentUserProfile
            )
            .environment(\.stackNavigation, StackNavigation.profile(store: store))
        case .tradingRulesAnalytics:
            TradingRulesComplianceHomeRouteView(
                navigationCoordinator: coordinator,
                data: appEnvironment.data
            )
        case .tradingRulesRuleDetail(let ruleIDRaw):
            TradingRulesRuleDetailView(
                ruleIDRaw: ruleIDRaw,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesDayDetail(let dayKey):
            TradingRulesDayDetailView(
                dayKey: dayKey,
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .tradingRulesTrends:
            TradingRulesComplianceTrendsView()
        case .tradingRulesViolationHistory:
            TradingRulesViolationHistoryGroupsView(
                navigationCoordinator: coordinator,
                detailCache: appEnvironment.data.detailCache
            )
        case .admin(let adminRoute):
            AdminProfileDestinationView.view(
                route: adminRoute,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                currentUserProfile: currentUserProfile
            )
            .environment(\.stackNavigation, StackNavigation.profile(store: store))
        case .help:
            SettingsSupportView()
        case .affiliate, .referrals:
            if IosSubscriptionReleaseConfiguration.iosReferralProgramEnabled {
                SettingsAffiliateView(data: appEnvironment.data)
            } else {
                SettingsHomeView(authenticationCoordinator: authenticationCoordinator)
            }
        case .activity:
            ActivityHomeView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        case .followRequests:
            FollowRequestsView(
                data: appEnvironment.data,
                navigationCoordinator: coordinator
            )
        case .tradeRoomJoinRequest(let requestID):
            TradeRoomJoinRequestDetailView(
                requestID: requestID,
                data: appEnvironment.data,
                navigationCoordinator: coordinator,
                navigationHost: .profile
            )
        }
    }

    private func profileTitle(_ route: ProfileRoute) -> String {
        switch route {
        case .activity: return "Activity"
        case .followers: return "Followers"
        case .following: return "Following"
        case .followRequests: return "Follow Requests"
        case .tradeRoomJoinRequest: return "Join Request"
        case .settings(let settingsRoute): return settingsRoute.title
        case .tradingRulesAnalytics: return "Trading Rules Analytics"
        case .tradingRulesRuleDetail: return "Rule detail"
        case .tradingRulesDayDetail: return "Trading day"
        case .tradingRulesTrends: return "Trading Rules Trends"
        case .tradingRulesViolationHistory: return "Violation history"
        case .admin: return ""
        case .referrals: return "Referrals"
        case .affiliate: return "Affiliate"
        case .help: return "Help"
        case .otherProfile: return "Profile"
        case .profileInsights: return "Insights"
        case .trade: return "Trade"
        case .post: return "Post"
        case .reel: return "Reel"
        case .achievement: return "Achievement"
        case .rooms: return "Trade Rooms"
        case .room: return "Trade Room"
        case .roomMembers: return "Members"
        case .roomInfo: return "Room Info"
        case .manageRoom: return "Manage Room"
        case .roomSettings: return "Trade Room Settings"
        }
    }
}

/// Eats the Create tab-bar tap before SwiftUI can switch pages.
///
/// A rejected `TabView` selection still paints the empty Create page for one frame, which is the flash.
/// This control sits on top of that tab item, so the current page never changes and the composer opens over it.
private struct CreateTabSelectionGate: UIViewRepresentable {
    var isEnabled: Bool
    var messagesPathDepth: Int
    var selectedTabName: String
    var onCreate: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onCreate: onCreate)
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.onCreate = onCreate
        context.coordinator.isEnabled = isEnabled
        context.coordinator.messagesPathDepth = messagesPathDepth
        context.coordinator.selectedTabName = selectedTabName
        context.coordinator.install(from: uiView)
    }

    final class Coordinator: NSObject {
        var onCreate: () -> Void
        var isEnabled = true
        var messagesPathDepth = 0
        var selectedTabName = ""
        private var overlay: OverlayView?
        private weak var host: UITabBarController?
        private var lastTouchPoint: CGPoint = .zero

        init(onCreate: @escaping () -> Void) {
            self.onCreate = onCreate
        }

        func install(from view: UIView) {
            DispatchQueue.main.async { [weak self, weak view] in
                guard let self, let view, view.window != nil else { return }
                guard let tab = Self.tabBarController(in: view.window?.rootViewController) else { return }
                let tabBar = tab.tabBar
                if self.host !== tab || self.overlay?.superview !== tabBar {
                    self.overlay?.removeFromSuperview()
                    let overlay = OverlayView(tabBarController: tab)
                    overlay.shield.addTarget(self, action: #selector(Coordinator.touchedDown(_:for:)), for: .touchDown)
                    overlay.shield.addTarget(self, action: #selector(Coordinator.tapped), for: .touchUpInside)
                    overlay.frame = tabBar.bounds
                    overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                    tabBar.addSubview(overlay)
                    self.overlay = overlay
                    self.host = tab
                }
                self.overlay?.isSwiftUINavigationGateEnabled = self.isEnabled
                self.overlay?.messagesPathDepth = self.messagesPathDepth
                self.overlay?.selectedTabName = self.selectedTabName
                self.overlay?.refresh()
            }
        }

        @objc private func touchedDown(_ sender: UIControl, for event: UIEvent) {
            guard let touch = event.allTouches?.first else { return }
            lastTouchPoint = touch.location(in: nil)
        }

        @objc private func tapped() {
            guard let overlay else { return }
            let tabBar = host?.tabBar
            let context = CreateTabShieldTouchContext(
                swiftUINavigationGateEnabled: isEnabled,
                uiKitPolicyAllowed: overlay.lastUIKitPolicyAllowed,
                tabBarHidden: tabBar?.isHidden ?? true,
                tabBarAlpha: tabBar?.alpha ?? 0,
                tabBarFrameInWindow: tabBar?.convert(tabBar?.bounds ?? .zero, to: nil) ?? .zero,
                shieldFrameInWindow: overlay.shield.convert(overlay.shield.bounds, to: nil),
                touchPointInWindow: lastTouchPoint,
                hitTestViewDescription: "CreateTabShield",
                messagesPathDepth: messagesPathDepth,
                selectedTab: selectedTabName
            )
            CreateActionInvokeDiagnostics.recordShieldTouch(context)
            onCreate()
        }

        private static func tabBarController(in root: UIViewController?) -> UITabBarController? {
            guard let root else { return nil }
            if let tab = root as? UITabBarController { return tab }
            for child in root.children {
                if let found = tabBarController(in: child) { return found }
            }
            return nil
        }
    }

    final class OverlayView: UIView {
        let shield = UIButton(type: .custom)
        private weak var blockedControl: UIView?
        private weak var tabBarController: UITabBarController?
        var isSwiftUINavigationGateEnabled = true
        var messagesPathDepth = 0
        var selectedTabName = ""
        private(set) var lastUIKitPolicyAllowed = false

        init(tabBarController: UITabBarController) {
            self.tabBarController = tabBarController
            super.init(frame: .zero)
            isUserInteractionEnabled = true
            backgroundColor = .clear
            shield.backgroundColor = .clear
            shield.accessibilityLabel = TabIdentifier.create.displayName
            addSubview(shield)
        }

        required init?(coder: NSCoder) { nil }

        override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
            guard isUserInteractionEnabled, !shield.frame.isEmpty else { return nil }
            let hit = super.hitTest(point, with: event)
            return hit === self ? nil : hit
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            refresh()
        }

        func refresh() {
            guard isSwiftUINavigationGateEnabled else {
                lastUIKitPolicyAllowed = false
                disableCreateShield()
                return
            }
            guard let tabBar = tabBarController?.tabBar ?? enclosingTabBar else {
                lastUIKitPolicyAllowed = false
                disableCreateShield()
                return
            }
            let uiKitAllowed = CreateTabSelectionGatePolicy.allowsCreateShield(
                tabBar: tabBar,
                tabBarController: tabBarController
            )
            lastUIKitPolicyAllowed = uiKitAllowed
            guard uiKitAllowed else {
                disableCreateShield()
                return
            }
            isUserInteractionEnabled = true
            shield.isUserInteractionEnabled = true
            superview?.bringSubviewToFront(self)
            let createTitle = TabIdentifier.create.displayName
            let control = Self.createControl(in: tabBar, title: createTitle)
            if blockedControl !== control {
                blockedControl?.isUserInteractionEnabled = true
                blockedControl = control
                control?.isUserInteractionEnabled = false
            }

            let frame: CGRect
            if let control {
                frame = control.convert(control.bounds, to: self)
            } else if let items = tabBar.items,
                      let index = items.firstIndex(where: { $0.title == createTitle }),
                      !items.isEmpty
            {
                let width = tabBar.bounds.width / CGFloat(items.count)
                let itemFrame = CGRect(
                    x: width * CGFloat(index),
                    y: 0,
                    width: width,
                    height: tabBar.bounds.height
                )
                frame = tabBar.convert(itemFrame, to: self)
            } else {
                shield.frame = .zero
                return
            }
            shield.frame = frame
            bringSubviewToFront(shield)
        }

        private func disableCreateShield() {
            shield.frame = .zero
            shield.isUserInteractionEnabled = false
            isUserInteractionEnabled = false
            if let control = blockedControl {
                control.isUserInteractionEnabled = true
                blockedControl = nil
            }
        }

        private var enclosingTabBar: UITabBar? {
            var responder: UIResponder? = superview
            while let current = responder {
                if let tab = current as? UITabBarController { return tab.tabBar }
                responder = current.next
            }
            return nil
        }

        /// The tab-bar button that owns the Create label, not the label itself.
        private static func createControl(in tabBar: UITabBar, title: String) -> UIView? {
            if let button = tabBarButton(in: tabBar, title: title) {
                return button
            }
            guard var control = largestView(in: tabBar, accessibilityLabel: title) else { return nil }
            while let parent = control.superview,
                  parent !== tabBar,
                  parent.isDescendant(of: tabBar),
                  parent.bounds.width < tabBar.bounds.width * 0.45
            {
                control = parent
            }
            return control
        }

        private static func tabBarButton(in root: UIView, title: String) -> UIView? {
            let selector = NSSelectorFromString("tabBarItem")
            var match: UIView?
            func walk(_ view: UIView) {
                if view.responds(to: selector),
                   let item = view.perform(selector)?.takeUnretainedValue() as? UITabBarItem,
                   item.title == title
                {
                    let area = view.bounds.width * view.bounds.height
                    let best = (match?.bounds.width ?? 0) * (match?.bounds.height ?? 0)
                    if area >= best { match = view }
                }
                view.subviews.forEach(walk)
            }
            walk(root)
            return match
        }

        private static func largestView(in root: UIView, accessibilityLabel: String) -> UIView? {
            var match: UIView?
            func walk(_ view: UIView) {
                if view.accessibilityLabel == accessibilityLabel {
                    let area = view.bounds.width * view.bounds.height
                    let best = (match?.bounds.width ?? 0) * (match?.bounds.height ?? 0)
                    if area > best { match = view }
                }
                view.subviews.forEach(walk)
            }
            walk(root)
            return match
        }
    }
}

/// Create tab content is never shown, coordinator intercepts selection.
private struct CreateTabPlaceholder: View {
    var body: some View {
        Color.clear
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .accessibilityHidden(true)
    }
}

/// Gates `HomeRoute.propFirm`, confirmed Free users get the upgrade sheet instead of Prop Firm Mode detail.
private struct PropFirmHomeRouteView: View {
    let accountID: TradingAccountID
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentUpgradeGate = false

    private var restrictsPropFirmMode: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldRestrictPropFirmMode(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    var body: some View {
        Group {
            if restrictsPropFirmMode {
                Color.clear
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .experienceScreenBackground()
            } else {
                PropFirmDetailView(
                    accountID: accountID,
                    data: data,
                    navigationCoordinator: navigationCoordinator
                )
            }
        }
        .onAppear { presentUpgradeGateIfNeeded() }
        .onChange(of: restrictsPropFirmMode) { _, restricted in
            if restricted {
                presentUpgradeGateIfNeeded()
            } else {
                didPresentUpgradeGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }

    private func presentUpgradeGateIfNeeded() {
        ProUpgradeAutoPresent.presentFeatureGateIfNeeded(
            isRestricted: restrictsPropFirmMode,
            didPresent: &didPresentUpgradeGate,
            feature: .propFirm
        )
    }
}

/// Gates `HomeRoute.propFirmPayouts`, same Pro gate as Prop Firm detail.
private struct PropFirmPayoutsHomeRouteView: View {
    let accountID: TradingAccountID
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentUpgradeGate = false

    private var restrictsPropFirmMode: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldRestrictPropFirmMode(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    var body: some View {
        Group {
            if restrictsPropFirmMode {
                Color.clear
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .experienceScreenBackground()
            } else {
                PropFirmAccountPayoutsView(
                    accountID: accountID,
                    data: data,
                    navigationCoordinator: navigationCoordinator
                )
            }
        }
        .onAppear { presentUpgradeGateIfNeeded() }
        .onChange(of: restrictsPropFirmMode) { _, restricted in
            if restricted {
                presentUpgradeGateIfNeeded()
            } else {
                didPresentUpgradeGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }

    private func presentUpgradeGateIfNeeded() {
        ProUpgradeAutoPresent.presentFeatureGateIfNeeded(
            isRestricted: restrictsPropFirmMode,
            didPresent: &didPresentUpgradeGate,
            feature: .propFirm
        )
    }
}

/// Gates `HomeRoute.psychologyAnalytics` for confirmed Free users.
struct PsychologyAnalyticsHomeRouteView: View {
    let navigationCoordinator: NavigationCoordinator
    let data: DataEnvironment

    @State private var entitlementGateRevision = 0
    @State private var presentationRevision = 0
    @State private var loadOutcome: PsychologyAnalyticsLoadOutcome = .ready
    @State private var isRefreshing = false
    @State private var loadGeneration = 0
    @State private var freePreviewPresentation: PsychologyAnalyticsPreviewSupport.SamplePresentation?
    @State private var scopeController = PsychologyAnalyticsScopeController()

    private var restrictsPremiumPsychologyAndAI: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldRestrictPremiumPsychologyAndAI(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    /// Signed-in Free users and TraxsPro dashboard preview use sample History only.
    private var showsPsychologyAnalyticsFreePreview: Bool {
        _ = entitlementGateRevision
        if restrictsPremiumPsychologyAndAI { return true }
        return TraxsProPreviewSession.shared.isDashboardPreviewActive
    }

    private var showsEntitlementVerification: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldShowEntitlementVerification(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    private var activeProfileID: ProfileID? {
        SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
    }

    private var loadDependencies: PsychologyAnalyticsLoadDependencies {
        PsychologyAnalyticsLoadDependencies(
            detailCache: data.detailCache,
            dailyCheckIns: data.dailyCheckIns,
            tradesRepository: data.trades,
            rpc: data.rpc,
            tradingPreferences: data.tradingPreferences
        )
    }

    private var scopedPresentationTrades: [Trade] {
        guard let profileID = activeProfileID else { return [] }
        let accounts = SessionAccountsStore.shared.cached(for: profileID) ?? []
        let scope = scopeController.resolvedScope(profileID: profileID).filter
        let owner = SessionOwnerTradesStore.shared.cached(for: profileID) ?? []
        return PsychologyAnalyticsTradeScope.scopedTrades(
            ownerTrades: owner,
            accounts: accounts,
            scope: scope
        )
    }

    private var scopedPresentationCheckIns: [TraderDailyCheckIn] {
        guard let profileID = activeProfileID else { return [] }
        return PsychologyAnalyticsCheckInGate.mergedCheckIns(profileID: profileID)
    }

    var body: some View {
        Group {
            if showsEntitlementVerification {
                TraxProEntitlementVerificationView(profileID: activeProfileID) {
                    Task { await TraxProEntitlementRefreshAction.refresh(data: data) }
                }
            } else if showsPsychologyAnalyticsFreePreview {
                if let freePreviewPresentation {
                    PsychologyAnalyticsFreePreviewView(
                        presentation: freePreviewPresentation,
                        navigationCoordinator: navigationCoordinator,
                        data: data
                    )
                } else {
                    ExperienceLoadingSpinner(message: "Loading sample analytics…")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            } else if let report = PsychologyAnalyticsSessionStore.shared.report,
                      reportMatchesActiveViewer
            {
                PsychologyAnalyticsDetailView(
                    report: report,
                    insightCards: PsychologyAnalyticsSessionStore.shared.displayInsightCards,
                    unlockProgress: PsychologyAnalyticsSessionStore.shared.unlockProgress,
                    postUnlockGapMessages: PsychologyAnalyticsSessionStore.shared.postUnlockGapMessages,
                    highlightedSectionID: PsychologyAnalyticsSessionStore.shared.highlightedSectionID,
                    onOpenCoach: {
                        PsychologyCoachSessionStore.shared.clearReopenConversation()
                        navigationCoordinator.pushHome(.psychologyCoach)
                    },
                    onOpenCheckInHistory: {
                        navigationCoordinator.pushHome(.checkInHistory)
                    },
                    navigationCoordinator: navigationCoordinator,
                    preferences: data.tradingPreferences,
                    viewerID: activeProfileID,
                    detailCache: data.detailCache,
                    scopeController: scopeController,
                    loadDependencies: loadDependencies,
                    scopedTrades: scopedPresentationTrades,
                    scopedCheckIns: scopedPresentationCheckIns,
                    onScopeRecompute: {
                        Task { await recomputeForScopeChange() }
                    }
                )
                .id(presentationRevision)
                .overlay(alignment: .top) {
                    if isRefreshing {
                        ExperienceIndeterminateProgress()
                            .padding(.top, ExperienceSpacing.md)
                    }
                }
            } else if isRefreshing {
                ExperienceLoadingSpinner(message: "Loading psychology analytics…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if case .failed(let message) = loadOutcome {
                ExperienceErrorState(
                    title: "Couldn't load psychology analytics",
                    message: message,
                    onRetry: { Task { await refreshAnalytics(forceReveal: false) } }
                )
            } else {
                ExperienceEmptyState(
                    icon: .chart,
                    title: "No analytics yet",
                    message: "Log trades and daily check-ins on your trading days to build psychology analytics."
                )
            }
        }
        .task(id: activeProfileID?.rawValue) {
            guard !showsPsychologyAnalyticsFreePreview, !showsEntitlementVerification else { return }
            await refreshAnalytics(forceReveal: true)
        }
        .task(id: showsPsychologyAnalyticsFreePreview) {
            guard showsPsychologyAnalyticsFreePreview else {
                PsychologyAnalyticsPreviewSupport.endEphemeralHistoryPreview()
                freePreviewPresentation = nil
                return
            }
            if TraxsProPreviewSession.shared.activePreviewEnvironment != nil {
                freePreviewPresentation = PsychologyAnalyticsPreviewSupport.resolvedPresentation(
                    fallbackReport: nil,
                    fallbackUnlock: PsychologyInsightsUnlockProgress(
                        tradingDayCheckInCount: 0,
                        tradeCount: 0
                    )
                )
                return
            }
            PsychologyAnalyticsPreviewSupport.beginEphemeralHistoryPreview()
            freePreviewPresentation = PsychologyAnalyticsPreviewSupport.resolvedPresentation(
                fallbackReport: reportMatchesActiveViewer
                    ? PsychologyAnalyticsSessionStore.shared.report
                    : nil,
                fallbackUnlock: PsychologyAnalyticsSessionStore.shared.unlockProgress
            )
        }
        .task(id: showsEntitlementVerification) {
            if showsEntitlementVerification {
                await TraxProEntitlementRefreshAction.refresh(data: data)
            }
        }
        .onDisappear {
            PsychologyAnalyticsPreviewSupport.endEphemeralHistoryPreview()
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
        .onOwnerAccountMutation {
            scopeController.handleAccountMutation(detailCache: data.detailCache)
        }
        .onCopyTradingGroupsMutation {
            scopeController.handleCopyTradingGroupsMutation()
        }
    }

    private var reportMatchesActiveViewer: Bool {
        guard let activeProfileID,
              PsychologyAnalyticsSessionStore.shared.profileID == activeProfileID
        else { return false }
        return true
    }

    private func refreshAnalytics(forceReveal: Bool) async {
        guard let profileID = activeProfileID else {
            PsychologyAnalyticsSessionStore.shared.clearSession()
            loadOutcome = .empty
            return
        }

        loadGeneration += 1
        let generation = loadGeneration

        if forceReveal {
            _ = PsychologyAnalyticsPresentationBridge.revealCachedReportIfPossible(
                profileID: profileID,
                detailCache: data.detailCache
            )
            if PsychologyAnalyticsSessionStore.shared.report != nil {
                presentationRevision = PsychologyAnalyticsSessionStore.shared.contentRevision
            }
        }

        let accounts = await loadAccountsForScope(profileID: profileID)
        scopeController.hydrate(profileID: profileID, accounts: accounts)
        let resolvedScope = scopeController.resolvedScope(profileID: profileID)

        let hadReport = PsychologyAnalyticsSessionStore.shared.report != nil
        isRefreshing = !hadReport
        defer { isRefreshing = false }

        let outcome = await PsychologyAnalyticsPresentationBridge.refresh(
            dependencies: loadDependencies,
            scope: resolvedScope
        )
        guard generation == loadGeneration else { return }
        loadOutcome = outcome
        presentationRevision = PsychologyAnalyticsSessionStore.shared.contentRevision
    }

    private func recomputeForScopeChange() async {
        guard let profileID = activeProfileID else { return }
        isRefreshing = true
        defer { isRefreshing = false }
        let scope = scopeController.resolvedScope(profileID: profileID)
        _ = await scopeController.recomputeImmediately(dependencies: loadDependencies)
        _ = scope
        presentationRevision = PsychologyAnalyticsSessionStore.shared.contentRevision
    }

    private func loadAccountsForScope(profileID: ProfileID) async -> [TradingAccount] {
        if let cached = SessionAccountsStore.shared.cached(for: profileID), !cached.isEmpty {
            return cached
        }
        if let seeded = data.detailCache.accounts(for: profileID), !seeded.isEmpty {
            return seeded
        }
        do {
            return try await SessionAccountsStore.shared.accounts(
                for: profileID,
                detailCache: data.detailCache,
                repository: data.trades,
                forceNetwork: false,
                viewerProfileID: profileID
            )
        } catch {
            return SessionAccountsStore.shared.cached(for: profileID) ?? []
        }
    }
}

/// Loads a Messages inbox thread without dashboard hydration.
private struct PsychologyCoachReopenRouteView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var facts: PsychologyCoachFacts?
    @State private var portfolioScope: TradeAIPortfolioScope?
    @State private var loadError: String?
    @State private var entitlementGateRevision = 0
    @State private var didPresentLockedGate = false

    private var restrictsAccess: Bool {
        _ = entitlementGateRevision
        return AICoachAccessGate.isRestricted
    }

    var body: some View {
        Group {
            if restrictsAccess {
                AICoachRouteGateSupport.entitlementGateBackground()
            } else if let facts, let portfolioScope {
                PsychologyCoachView(
                    facts: facts,
                    portfolioScope: portfolioScope,
                    ai: data.ai,
                    trades: data.trades,
                    detailCache: data.detailCache,
                    rpc: data.rpc,
                    session: data.session,
                    imagePipeline: data.imagePipeline,
                    navigationCoordinator: navigationCoordinator
                )
            } else if let loadError {
                ExperienceEmptyState(
                    icon: .chart,
                    title: "Coach unavailable",
                    message: loadError
                )
            } else {
                ExperienceIndeterminateProgress()
                    .controlSize(.regular)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .onAppear {
            AICoachRouteGateSupport.presentLockedGateOnAppear(
                coach: .psychology,
                didPresent: &didPresentLockedGate
            )
        }
        .task { await load() }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }

    private func load() async {
        guard !restrictsAccess else { return }
        guard let conversationID = PsychologyCoachSessionStore.shared.pendingReopenConversationID else {
            loadError = "Conversation not found."
            return
        }
        do {
            let payload = try await data.ai.loadConversationMessages(conversationID: conversationID)
            guard let snapshot = payload.0.psychologyFactsSnapshot else {
                loadError = "This conversation is missing saved analytics scope."
                return
            }
            guard let scope = payload.0.portfolioScope else {
                loadError = "This conversation is missing server portfolio scope. Open Psychology Analytics and start a new coach thread."
                return
            }
            facts = snapshot
            portfolioScope = scope
            PsychologyCoachSessionStore.shared.applyPortfolioScope(scope)
        } catch {
            loadError = UserFacingError.message(for: error)
        }
    }
}

/// Gates `HomeRoute.psychologyCoach` for confirmed Free users.
private struct PsychologyCoachHomeRouteView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentLockedGate = false

    private var restrictsPremiumPsychologyAndAI: Bool {
        _ = entitlementGateRevision
        return AICoachAccessGate.isRestricted
    }

    var body: some View {
        Group {
            if restrictsPremiumPsychologyAndAI {
                AICoachRouteGateSupport.entitlementGateBackground()
            } else if PsychologyCoachSessionStore.shared.pendingReopenConversationID != nil {
                PsychologyCoachReopenRouteView(
                    data: data,
                    navigationCoordinator: navigationCoordinator
                )
            } else if let facts = PsychologyCoachSessionStore.shared.facts,
                      let portfolioScope = PsychologyCoachSessionStore.shared.portfolioScope {
                PsychologyCoachView(
                    facts: facts,
                    portfolioScope: portfolioScope,
                    ai: data.ai,
                    trades: data.trades,
                    detailCache: data.detailCache,
                    rpc: data.rpc,
                    session: data.session,
                    imagePipeline: data.imagePipeline,
                    navigationCoordinator: navigationCoordinator
                )
            } else if PsychologyCoachSessionStore.shared.facts != nil {
                ExperienceEmptyState(
                    icon: .chart,
                    title: "Coach unavailable",
                    message: "Refresh Psychology Analytics to sync your dashboard scope, then open the coach again."
                )
            } else {
                ExperienceEmptyState(
                    icon: .chart,
                    title: "Coach unavailable",
                    message: "Open Psychology Analytics from Dashboard first."
                )
            }
        }
        .onAppear {
            PsychologyCoachSessionStore.shared.reconcilePortfolioScopeForCoachEntry()
            AICoachRouteGateSupport.presentLockedGateOnAppear(
                coach: .psychology,
                didPresent: &didPresentLockedGate
            )
        }
        .onChange(of: restrictsPremiumPsychologyAndAI) { _, restricted in
            if restricted {
                AICoachRouteGateSupport.presentLockedGateOnAppear(
                    coach: .psychology,
                    didPresent: &didPresentLockedGate
                )
            } else {
                didPresentLockedGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }
}

/// Gates `HomeRoute.report`, confirmed Free users see the upgrade sheet instead of report detail.
private struct ReportDetailHomeRouteView: View {
    let reportID: ReportID
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentUpgradeGate = false

    private var restrictsTradingReportsCatalog: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldRestrictTradingReportsCatalog(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    private var showsEntitlementVerification: Bool {
        _ = entitlementGateRevision
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldShowEntitlementVerification(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

    var body: some View {
        Group {
            if showsEntitlementVerification {
                TraxProEntitlementVerificationView(profileID: SessionBootstrapStore.shared.last.map {
                    ProfileID($0.data.viewer.id)
                }) {
                    Task { await TraxProEntitlementRefreshAction.refresh(data: data) }
                }
            } else if restrictsTradingReportsCatalog {
                Color.clear
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .experienceScreenBackground()
            } else {
                reportDetailContent
            }
        }
        .onAppear {
            presentUpgradeGateIfNeeded()
        }
        .onChange(of: restrictsTradingReportsCatalog) { _, restricted in
            if restricted {
                presentUpgradeGateIfNeeded()
            } else {
                didPresentUpgradeGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }

    @ViewBuilder
    private var reportDetailContent: some View {
        if PsychologyReportPeriodRef.parse(reportID: reportID) != nil {
            PsychologyReportDetailView(reportID: reportID, data: data)
        } else if let yearRef = TradingReportYearRef.parse(reportID: reportID) {
            YearlyReportDetailView(
                year: yearRef.year,
                data: data,
                navigationCoordinator: navigationCoordinator
            )
        } else {
            ReportDetailView(
                reportID: reportID,
                data: data,
                navigationCoordinator: navigationCoordinator
            )
        }
    }

    private func presentUpgradeGateIfNeeded() {
        guard !showsEntitlementVerification else { return }
        ProUpgradeAutoPresent.presentFeatureGateIfNeeded(
            isRestricted: restrictsTradingReportsCatalog,
            didPresent: &didPresentUpgradeGate,
            feature: .tradingReports
        )
    }
}

/// Bottom-tab profile glyph, reuses the session avatar cache from ``CurrentUserProfileStore``.
///
/// Tab labels propose a very large size to custom icon views. A bare `Image.resizable()`
/// expands to fill that proposal (giant rectangle). Hard-cap the layout at 28×28 and use the
/// pre-clipped `tabBarAvatarUIImage` bitmap so the icon has a fixed intrinsic size.
private struct ProfileTabBarIcon: View {
    let tabAvatar: UIImage?
    let isSelected: Bool
    var showsStoryRing: Bool = false

    @Environment(\.themeColors) private var colors

    private let size: CGFloat = 28

    var body: some View {
        ZStack {
            if let tabAvatar {
                Image(uiImage: tabAvatar)
            } else {
                Image(systemName: TabIdentifier.profile.systemImage)
            }
        }
        .frame(width: size, height: size)
        .fixedSize()
        .overlay {
            if showsStoryRing {
                StoryAvatarRingStroke(
                    isHighlighted: true,
                    diameter: StoryAvatarRingStroke.ringDiameter(avatarSize: size)
                )
            } else if tabAvatar != nil, isSelected {
                Circle()
                    .strokeBorder(colors.accent, lineWidth: 1.5)
                    .frame(width: size, height: size)
            }
        }
        .accessibilityHidden(true)
    }
}

/// iOS 18 has no tab-bar accessory. iOS 26 uses ``tabViewBottomAccessory`` on the shell.
struct LegacyDemoLeaveButtonInsetModifier: ViewModifier {
    @Bindable private var launchController = AppLaunchController.shared

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content
        } else if launchController.isDemoExperienceActive {
            content.safeAreaInset(edge: .bottom, spacing: ExperienceSpacing.xs) {
                DemoExperienceLeaveButtonPlacement()
            }
        } else {
            content
        }
    }
}
