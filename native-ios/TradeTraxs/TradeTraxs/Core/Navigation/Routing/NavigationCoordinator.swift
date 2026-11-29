import Foundation
import OSLog

/// Applies ``AppDestination`` intents to ``NavigationStore``.
///
/// Ordinary in-app navigation appends exactly one route to the active tab path.
/// It does not switch tabs, replace paths, or insert hidden parent screens.
/// Notification, universal-link, and pending-after-auth entry uses ``openExternal(_:)``.
@Observable
final class NavigationCoordinator {
    private let store: NavigationStore
    private var eventHandler: ((NavigationEvent) -> Void)?
    /// True after a real authenticated shell entry. Deep-link repair must not run before that.
    private var didEnterAuthenticatedShell = false
    /// Per-post loader table (`posts` vs `profile_posts`) keyed by destination id.
    private var postDetailLoadSources: [PostID: PostDetailLoadSource] = [:]

    init(store: NavigationStore, eventHandler: ((NavigationEvent) -> Void)? = nil) {
        self.store = store
        self.eventHandler = eventHandler
    }

    func setEventHandler(_ handler: ((NavigationEvent) -> Void)?) {
        eventHandler = handler
    }

    // MARK: - Public API

    func open(_ destination: AppDestination) {
        switch destination {
        case .auth(let route):
            openAuth(route)
        case .tab(let tab):
            selectTab(tab)
        case .home(let route):
            selectTab(.home)
            pushHome(route)
        case .feed(let route):
            selectTab(.feed)
            pushFeed(route)
        case .messages(let route):
            selectTab(.messages)
            pushMessages(route)
        case .profile(let route):
            selectTab(.profile)
            pushProfile(route)
        case .settingsStack(let routes):
            openSettingsDeepLink(routes)
        case .sheet(let sheet):
            if sheet == .dailyCheckIn || sheet == .tradeImportReminder {
                selectTab(.home)
            }
            present(sheet: sheet)
        case .fullScreen(let cover):
            present(fullScreen: cover)
        case .compose(let kind):
            openCompose(kind)
        case .pop:
            pop()
        case .popToRoot(let tab):
            popToRoot(tab ?? store.selectedTab)
        case .dismissPresentation:
            dismissPresentation()
        }
    }

    /// Notification, universal-link, and pending-after-auth entry.
    ///
    /// Removes an existing visit to the same destination on every tab, then shows one copy.
    /// Dismisses navigation sheets and full-screen covers. Live voice and the broadcast viewer
    /// stay connected because those sessions live on the tab shell, not in this store.
    func openExternal(_ destination: AppDestination) {
        switch destination {
        case .auth, .pop, .popToRoot, .dismissPresentation:
            open(destination)
            return
        default:
            break
        }

        guard allowsContentNavigation else {
            stashForAuthentication(destination)
            return
        }

        dismissPresentation()

        switch destination {
        case .tab(let tab):
            selectTab(tab)
        case .sheet, .fullScreen, .compose, .settingsStack:
            open(destination)
        case .home(let route):
            selectTab(.home)
            reconcileStacks(for: .home(route))
            let normalizedHome = Self.normalizedHomeRoute(route)
            if store.paths.home.last != normalizedHome {
                pushHome(normalizedHome)
            }
            bumpExternalEpoch(for: .home(normalizedHome))
        case .feed(let route):
            selectTab(.feed)
            reconcileStacks(for: .feed(route))
            let normalizedFeed = Self.normalizedFeedRoute(route)
            if store.paths.feed.last != normalizedFeed {
                pushFeed(normalizedFeed)
            }
            bumpExternalEpoch(for: .feed(normalizedFeed))
        case .messages(let route):
            selectTab(.messages)
            reconcileStacks(for: .messages(route))
            let normalizedRoute = Self.normalizedMessagesRoute(route)
            if store.paths.messages.last != normalizedRoute {
                pushMessages(normalizedRoute)
            }
            bumpExternalEpoch(for: .messages(normalizedRoute))
        case .profile(let route):
            selectTab(.profile)
            reconcileStacks(for: .profile(route))
            let normalizedProfile = Self.normalizedProfileRoute(route)
            if store.paths.profile.last != normalizedProfile {
                pushProfile(normalizedProfile)
            }
            bumpExternalEpoch(for: .profile(normalizedProfile))
        case .auth, .pop, .popToRoot, .dismissPresentation:
            break
        }
    }

    /// Explore Mode main tabs, remains ``SessionPhase/unauthenticated`` (no authenticated services).
    /// Stack pushes still run while ``AppLaunchController/isDemoExperienceActive`` is true.
    func markExploreExperience() {
        dismissPresentation()
        store.sessionPhase = .unauthenticated
        store.paths.resetAuth(to: .login)
        store.selectedTab = .home
        store.previousContentTab = .home
        store.paths.home = []
        store.paths.feed = []
        store.paths.messages = []
        store.paths.profile = []
        store.externalDestinationEpochs = [:]
        store.pendingAfterAuth = nil
        didEnterAuthenticatedShell = false
    }

    /// Marks the session authenticated and applies any pending deep link.
    func markAuthenticated(applyingDeferred snapshot: NavigationState? = nil) {
        if let snapshot {
            store.selectedTab = snapshot.selectedTab == .create ? snapshot.previousContentTab : snapshot.selectedTab
            store.previousContentTab = snapshot.previousContentTab
            store.paths.home = snapshot.homePath
            store.paths.feed = snapshot.feedPath
            store.paths.messages = snapshot.messagesPath
            store.paths.profile = snapshot.profilePath
        }
        store.sessionPhase = .authenticated
        didEnterAuthenticatedShell = true
        store.paths.resetAuth(to: .login)
        emit(.sessionPhaseChanged(.authenticated))
        DeepLinkLaunchTrace.event("shell.ready")
        if let pending = store.pendingAfterAuth {
            store.pendingAfterAuth = nil
            DeepLinkLaunchTrace.event("pending.consumed", detail: String(describing: pending.asAppDestination))
            openExternal(pending.asAppDestination)
            DeepLinkLaunchTrace.event("navigation.executed", detail: "pendingAfterAuth")
        } else if snapshot == nil, !store.restoresLastContentTab {
            store.selectedTab = .home
        }
    }

    /// Returns to the auth stack. Clears main presentations and all tab paths.
    func markUnauthenticated(
        clearPersistedNavigation: Bool = false,
        clearPendingAfterAuth: Bool = true
    ) {
        dismissPresentation()
        store.sessionPhase = .unauthenticated
        store.paths = NavigationPathStore()
        store.paths.resetAuth(to: .login)
        store.selectedTab = .home
        store.previousContentTab = .home
        store.externalDestinationEpochs = [:]
        if clearPendingAfterAuth {
            store.pendingAfterAuth = nil
        }
        didEnterAuthenticatedShell = false
        emit(.sessionPhaseChanged(.unauthenticated))
        if clearPersistedNavigation {
            // Caller clears restorer via NavigationEnvironment when appropriate.
        }
    }

    func selectTab(_ tab: TabIdentifier) {
        if tab == .create {
            invokeCreateAction(source: .tabSelection)
            return
        }
        let reselectedSameTab = store.selectedTab == tab
        if !reselectedSameTab {
            ExperienceHaptics.play(.selection)
        }
        store.rememberContentTabIfNeeded(tab)
        store.selectedTab = tab
        emit(.tabSelected(tab))
        if reselectedSameTab {
            scrollRootListToTopWhenTabReselected(tab)
        }
    }

    /// Tab reselect scroll-to-top, UIKit `scrollsToTop` is off on tab roots; scroll programmatically instead.
    private func scrollRootListToTopWhenTabReselected(_ tab: TabIdentifier) {
        switch tab {
        case .home:
            guard store.paths.home.isEmpty else { return }
            DashboardTabModelStore.scrollToTopWhenTabReselectedAtRoot()
        case .feed:
            guard store.paths.feed.isEmpty else { return }
            FeedTabModelStore.scrollToTopWhenTabReselectedAtRoot()
        default:
            break
        }
    }

    /// Create tab is an action, presents chooser and keeps content tab selected.
    func invokeCreateAction(source: CreateActionSource = .unknown) {
        if DemoProtectedNavigation.interceptComposeIfNeeded(.chooser) { return }
        CreateActionInvokeDiagnostics.recordInvoke(source: source)
        emit(.createActionInvoked)
        present(sheet: .composeChooser)
    }

    func openCompose(_ kind: ComposeKind) {
        if DemoProtectedNavigation.interceptComposeIfNeeded(kind) { return }
        switch kind {
        case .chooser:
            present(sheet: .composeChooser)
        case .trade:
            present(fullScreen: .addTrade)
        case .quickTrade:
            present(sheet: .quickTrade)
        case .importCSV:
            present(fullScreen: .importCSV)
        case .post:
            present(fullScreen: .newPost)
        case .achievement:
            present(fullScreen: .newAchievement)
        case .reel:
            present(fullScreen: .newReel)
        case .story:
            guard store.presentedFullScreen != .newStory else { return }
            present(fullScreen: .newStory)
        case .withdrawal:
            present(fullScreen: .withdrawal)
        }
    }

    /// Add Achievement with optional production prefill (e.g. after Record Payout).
    func openComposeAchievement() {
        openCompose(.achievement)
    }

    /// Full-screen native trade editor (web `InputTradeForm` edit mode).
    func editTrade(_ tradeID: TradeID) {
        present(fullScreen: .editTrade(tradeID))
    }

    func stashForAuthentication(_ destination: AppDestination) {
        store.pendingAfterAuth = PendingDestination(destination: destination)
        DeepLinkLaunchTrace.event("pending.queued", detail: String(describing: destination))
        // Do not demote sessionPhase. A queued link must not hide an authenticated shell.
    }

    /// Puts an already-restored session back on the shell after a deep link demoted navigation.
    /// No-ops until ``markAuthenticated`` has run, so cold start still waits for session restore.
    func restoreAuthenticatedShellAfterDeepLink() {
        guard didEnterAuthenticatedShell else { return }
        guard store.sessionPhase != .authenticated else { return }
        store.sessionPhase = .authenticated
        emit(.sessionPhaseChanged(.authenticated))
        DeepLinkLaunchTrace.event("shell.repaired")
        if let pending = store.pendingAfterAuth {
            store.pendingAfterAuth = nil
            DeepLinkLaunchTrace.event("pending.consumed", detail: String(describing: pending.asAppDestination))
            openExternal(pending.asAppDestination)
            DeepLinkLaunchTrace.event("navigation.executed", detail: "pendingAfterRepair")
        }
    }

    // MARK: - Stack ops (append-only; no tab switch)

    func pushHome(_ route: HomeRoute) {
        ensureAuthenticatedOrStash(.home(route))
        guard allowsContentNavigation else { return }
        if case .post(let postID) = route, postDetailLoadSources[postID] == nil {
            postDetailLoadSources[postID] = .profilePost
        }
        let pathBefore = store.paths.home.count
        store.paths.home.append(route)
        logNavigationEvent(
            action: "push",
            source: "pushHome",
            destination: String(describing: route),
            tab: .home,
            pathBefore: pathBefore,
            pathAfter: store.paths.home.count
        )
        emit(.pushed(tab: .home, description: String(describing: route)))
        ProductAnalyticsScreenTracking.trackHome(route)
    }

    func postDetailLoadSource(for postID: PostID) -> PostDetailLoadSource {
        postDetailLoadSources[postID] ?? .profilePost
    }

    func pushFeed(_ route: FeedRoute) {
        ensureAuthenticatedOrStash(.feed(route))
        guard allowsContentNavigation else { return }
        if case .room(let roomID) = route {
            InboxMarkReadCoordinator.shared.prepareOpenRoom(roomID)
        }
        if case .post(let postID) = route, postDetailLoadSources[postID] == nil {
            postDetailLoadSources[postID] = .feedPost
        }
        let pathBefore = store.paths.feed.count
        store.paths.feed.append(route)
        logNavigationEvent(
            action: "push",
            source: "pushFeed",
            destination: String(describing: route),
            tab: .feed,
            pathBefore: pathBefore,
            pathAfter: store.paths.feed.count
        )
        emit(.pushed(tab: .feed, description: String(describing: route)))
        ProductAnalyticsScreenTracking.trackFeed(route)
    }

    func pushMessages(_ route: MessagesRoute) {
        ensureAuthenticatedOrStash(.messages(route))
        guard allowsContentNavigation else { return }
        if case .sharedPost(let postID) = route, postDetailLoadSources[postID] == nil {
            postDetailLoadSources[postID] = .profilePost
        }
        switch route {
        case .thread(let conversationID):
#if DEBUG
            ConversationOpenTrace.navigationCommitted(conversationID: conversationID.rawValue)
#endif
            InboxMarkReadCoordinator.shared.prepareOpenConversation(conversationID)
        case .room(let roomID):
            InboxMarkReadCoordinator.shared.prepareOpenRoom(roomID)
        case .roomMembers, .roomInfo, .manageRoom, .roomSettings, .sharedTrade, .sharedPost, .sharedReel, .sharedAchievement, .profile, .followers, .following, .rooms, .settings,
            .tradingRulesAnalytics, .tradingRulesRuleDetail, .tradingRulesDayDetail,
            .tradingRulesTrends, .tradingRulesViolationHistory,
            .tradeAIHub, .tradeAIConversation:
            break
        }
        let pathBefore = store.paths.messages.count
        store.paths.messages.append(route)
        logNavigationEvent(
            action: "push",
            source: "pushMessages",
            destination: String(describing: route),
            tab: .messages,
            pathBefore: pathBefore,
            pathAfter: store.paths.messages.count
        )
        emit(.pushed(tab: .messages, description: String(describing: route)))
        ProductAnalyticsScreenTracking.trackMessages(route)
    }

    func pushProfile(_ route: ProfileRoute) {
        ensureAuthenticatedOrStash(.profile(route))
        guard allowsContentNavigation else { return }
        if case .post(let postID) = route, postDetailLoadSources[postID] == nil {
            postDetailLoadSources[postID] = .profilePost
        }
        if case .room(let roomID) = route {
            InboxMarkReadCoordinator.shared.prepareOpenRoom(roomID)
        }
        if store.paths.profile.last == route {
            logNavigationEvent(
                action: "pushSkippedDuplicate",
                source: "pushProfile",
                destination: String(describing: route),
                tab: .profile,
                pathBefore: store.paths.profile.count,
                pathAfter: store.paths.profile.count
            )
            return
        }
        let pathBefore = store.paths.profile.count
        store.paths.profile.append(route)
        logNavigationEvent(
            action: "push",
            source: "pushProfile",
            destination: String(describing: route),
            tab: .profile,
            pathBefore: pathBefore,
            pathAfter: store.paths.profile.count
        )
        emit(.pushed(tab: .profile, description: String(describing: route)))
        ProductAnalyticsScreenTracking.trackProfile(route)
    }

    func pushAdmin(_ route: AdminRoute) {
        pushProfile(.admin(route))
    }

    /// Open Settings home from Profile, idempotent; avoids duplicate `settings(.home)` frames.
    func pushProfileSettingsHome(source: String) {
        ensureAuthenticatedOrStash(.profile(.settings(.home)))
        guard allowsContentNavigation else { return }

        let home = ProfileRoute.settings(.home)
        let before = store.paths.profile
        #if DEBUG
        AppLog.navigation.debug(
            """
            settings.home.push source=\(source, privacy: .public) \
            pathBefore=\(Self.describeProfilePath(before), privacy: .public)
            """
        )
        #endif

        if before.last == home {
            #if DEBUG
            AppLog.navigation.debug("settings.home.push skipped reason=alreadyCurrent")
            #endif
            logNavigationEvent(
                action: "pushSkippedDuplicate",
                source: "pushProfileSettingsHome",
                destination: String(describing: home),
                tab: .profile,
                pathBefore: before.count,
                pathAfter: before.count
            )
            return
        }

        if let existingIndex = before.lastIndex(of: home) {
            store.paths.profile = Array(before.prefix(existingIndex + 1))
            #if DEBUG
            AppLog.navigation.debug(
                "settings.home.push truncated pathAfter=\(Self.describeProfilePath(self.store.paths.profile), privacy: .public)"
            )
            #endif
            return
        }

        pushProfile(home)
        #if DEBUG
        AppLog.navigation.debug(
            "settings.home.push appended pathAfter=\(Self.describeProfilePath(self.store.paths.profile), privacy: .public)"
        )
        #endif
    }

    /// Opens social trade detail on the active tab stack without switching tabs.
    func pushTradeDetail(_ tradeID: TradeID, cache: DetailPresentationCache) {
        pushSocialTrade(tradeID, cache: cache)
    }

    func pushSocialTrade(
        _ tradeID: TradeID,
        cache: DetailPresentationCache? = nil,
        preview: Trade? = nil
    ) {
        ExperienceHaptics.play(.selection)
        prepareSocialTradeOpen(tradeID: tradeID, cache: cache, preview: preview)
        switch store.selectedTab {
        case .home:
            pushHome(.socialTrade(tradeID))
        case .feed:
            pushFeed(.trade(tradeID))
        case .messages:
            pushMessages(.sharedTrade(tradeID))
        case .profile:
            pushProfile(.trade(tradeID))
        case .create:
            break
        }
    }

    /// Profile wall post opened from the Feed timeline (still `profile_posts`).
    func pushFeedProfilePost(_ postID: PostID) {
        postDetailLoadSources[postID] = .profilePost
        pushFeed(.post(postID))
    }

    func pushPostDetail(_ postID: PostID, loadSource: PostDetailLoadSource = .profilePost) {
        postDetailLoadSources[postID] = loadSource
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.post(postID))
        case .feed:
            pushFeed(.post(postID))
        case .messages:
            pushMessages(.sharedPost(postID))
        case .profile:
            pushProfile(.post(postID))
        case .create:
            break
        }
    }

    func pushReelDetail(_ reelID: ReelID) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.reel(reelID))
        case .feed:
            pushFeed(.reel(reelID))
        case .messages:
            pushMessages(.sharedReel(reelID))
        case .profile:
            pushProfile(.reel(reelID))
        case .create:
            break
        }
    }

    func pushAchievementDetail(_ achievementID: AchievementID) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.achievementDetail(achievementID))
        case .feed:
            pushFeed(.achievement(achievementID))
        case .messages:
            pushMessages(.sharedAchievement(achievementID))
        case .profile:
            pushProfile(.achievement(achievementID))
        case .create:
            break
        }
    }

    /// Trading Rules Analytics on the active tab stack (Settings often opens from Profile).
    func pushTradingRulesAnalytics() {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.tradingRulesAnalytics)
        case .feed:
            pushFeed(.tradingRulesAnalytics)
        case .messages:
            pushMessages(.tradingRulesAnalytics)
        case .profile:
            pushProfile(.tradingRulesAnalytics)
        case .create:
            break
        }
    }

    func pushTradingRulesRuleDetail(_ ruleIDRaw: String) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.tradingRulesRuleDetail(ruleIDRaw))
        case .feed:
            pushFeed(.tradingRulesRuleDetail(ruleIDRaw))
        case .messages:
            pushMessages(.tradingRulesRuleDetail(ruleIDRaw))
        case .profile:
            pushProfile(.tradingRulesRuleDetail(ruleIDRaw))
        case .create:
            break
        }
    }

    func pushTradingRulesDayDetail(_ dayKey: String) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.tradingRulesDayDetail(dayKey))
        case .feed:
            pushFeed(.tradingRulesDayDetail(dayKey))
        case .messages:
            pushMessages(.tradingRulesDayDetail(dayKey))
        case .profile:
            pushProfile(.tradingRulesDayDetail(dayKey))
        case .create:
            break
        }
    }

    func pushTradingRulesTrends() {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.tradingRulesTrends)
        case .feed:
            pushFeed(.tradingRulesTrends)
        case .messages:
            pushMessages(.tradingRulesTrends)
        case .profile:
            pushProfile(.tradingRulesTrends)
        case .create:
            break
        }
    }

    func pushTradingRulesViolationHistory() {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.tradingRulesViolationHistory)
        case .feed:
            pushFeed(.tradingRulesViolationHistory)
        case .messages:
            pushMessages(.tradingRulesViolationHistory)
        case .profile:
            pushProfile(.tradingRulesViolationHistory)
        case .create:
            break
        }
    }

    func pushOtherProfile(_ profileID: ProfileID) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.otherProfile(profileID))
        case .feed:
            pushFeed(.profile(profileID))
        case .messages:
            pushMessages(.profile(profileID))
        case .profile:
            pushProfile(.otherProfile(profileID))
        case .create:
            break
        }
    }

    /// Followers for the profile already on the active tab stack. Does not switch tabs.
    func pushFollowers(_ profileID: ProfileID) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.followers(profileID))
        case .feed:
            pushFeed(.followers(profileID))
        case .messages:
            pushMessages(.followers(profileID))
        case .profile:
            pushProfile(.followers(profileID))
        case .create:
            break
        }
    }

    /// Following for the profile already on the active tab stack. Does not switch tabs.
    func pushFollowing(_ profileID: ProfileID) {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.following(profileID))
        case .feed:
            pushFeed(.following(profileID))
        case .messages:
            pushMessages(.following(profileID))
        case .profile:
            pushProfile(.following(profileID))
        case .create:
            break
        }
    }

    /// Trade Rooms home for the stack that is already showing a profile.
    func pushTradeRoomsHome() {
        ExperienceHaptics.play(.selection)
        switch store.selectedTab {
        case .home:
            pushHome(.rooms)
        case .feed:
            pushFeed(.rooms)
        case .messages:
            pushMessages(.rooms)
        case .profile:
            pushProfile(.rooms)
        case .create:
            break
        }
    }

    func pushRoom(_ roomID: RoomID) {
        ExperienceHaptics.play(.selection)
        InboxMarkReadCoordinator.shared.prepareOpenRoom(roomID)
        switch store.selectedTab {
        case .home:
            pushHome(.room(roomID))
        case .feed:
            pushFeed(.room(roomID))
        case .messages:
            pushMessages(.room(roomID))
        case .profile:
            pushProfile(.room(roomID))
        case .create:
            break
        }
    }

    /// Swap the current Trade Room conversation route without popping to Your Rooms.
    func switchTradeRoom(to roomID: RoomID, host: TradeRoomNavigationHost) {
        let canonical = RoomNavigationFocusStore.shared.canonicalRoomID(roomID)
        ExperienceHaptics.play(.selection)
        InboxMarkReadCoordinator.shared.prepareOpenRoom(canonical)

        switch host {
        case .home:
            if replaceTopHomeRoom(with: canonical) { return }
            pushHome(.room(canonical))
        case .feed:
            if replaceTopFeedRoom(with: canonical) { return }
            pushFeed(.room(canonical))
        case .messages:
            if replaceTopMessagesRoom(with: canonical) { return }
            pushMessages(.room(canonical))
        case .profile:
            if replaceTopProfileRoom(with: canonical) { return }
            pushProfile(.room(canonical))
        }
    }

    @discardableResult
    private func replaceTopHomeRoom(with roomID: RoomID) -> Bool {
        guard case .room(let current) = store.paths.home.last else { return false }
        guard !RoomNavigationFocusStore.shared.sameRoom(current, roomID) else { return true }
        store.paths.home[store.paths.home.count - 1] = .room(roomID)
        return true
    }

    /// Replaces the top Home coach screen without popping (avoids revealing another coach under the stack).
    @discardableResult
    func replaceTopHomeCoach(with route: HomeRoute) -> Bool {
        guard Self.isCoachHomeRoute(route) else { return false }
        guard let last = store.paths.home.last, Self.isCoachHomeRoute(last) else { return false }
        guard last != route else { return true }
        store.paths.home[store.paths.home.count - 1] = route
        ProductAnalyticsScreenTracking.trackHome(route)
        return true
    }

    private static func isCoachHomeRoute(_ route: HomeRoute) -> Bool {
        switch route {
        case .psychologyCoach, .generalTradeCoach, .individualTradeAICoach, .tradeAIHub:
            return true
        default:
            return false
        }
    }

    @discardableResult
    private func replaceTopFeedRoom(with roomID: RoomID) -> Bool {
        guard case .room(let current) = store.paths.feed.last else { return false }
        guard !RoomNavigationFocusStore.shared.sameRoom(current, roomID) else { return true }
        store.paths.feed[store.paths.feed.count - 1] = .room(roomID)
        return true
    }

    @discardableResult
    private func replaceTopMessagesRoom(with roomID: RoomID) -> Bool {
        guard case .room(let current) = store.paths.messages.last else { return false }
        guard !RoomNavigationFocusStore.shared.sameRoom(current, roomID) else { return true }
        store.paths.messages[store.paths.messages.count - 1] = .room(roomID)
        return true
    }

    @discardableResult
    private func replaceTopProfileRoom(with roomID: RoomID) -> Bool {
        guard case .room(let current) = store.paths.profile.last else { return false }
        guard !RoomNavigationFocusStore.shared.sameRoom(current, roomID) else { return true }
        store.paths.profile[store.paths.profile.count - 1] = .room(roomID)
        return true
    }

    /// Push using an explicit tab stack (e.g. Trade Room host) without changing the selected tab.
    func pushSharedContent(
        _ reference: SharedContentReference,
        cache: DetailPresentationCache,
        host: TradeRoomNavigationHost
    ) {
        ExperienceHaptics.play(.selection)
        switch host {
        case .messages:
            pushSharedContentOnMessagesStack(reference, cache: cache)
        case .feed:
            pushSharedContentOnFeedStack(reference, cache: cache)
        case .profile:
            pushSharedContentOnProfileStack(reference, cache: cache)
        case .home:
            pushSharedContentOnHomeStack(reference, cache: cache)
        }
    }

    func pushSharedTrade(
        _ tradeID: TradeID,
        host: TradeRoomNavigationHost,
        cache: DetailPresentationCache? = nil,
        preview: Trade? = nil
    ) {
        ExperienceHaptics.play(.selection)
        prepareSocialTradeOpen(tradeID: tradeID, cache: cache, preview: preview)
        switch host {
        case .home:
            pushHome(.socialTrade(tradeID))
        case .feed:
            pushFeed(.trade(tradeID))
        case .messages:
            pushMessages(.sharedTrade(tradeID))
        case .profile:
            pushProfile(.trade(tradeID))
        }
    }

    private func pushSharedContentOnMessagesStack(_ reference: SharedContentReference, cache: DetailPresentationCache) {
        switch reference {
        case .feedPost(let postID):
            if let post = cache.post(id: postID), let tradeID = post.linkedTradeID {
                prepareSocialTradeOpen(
                    tradeID: tradeID,
                    cache: cache,
                    preview: socialTradePreview(from: cache, tradeID: tradeID)
                )
                pushMessages(.sharedTrade(tradeID))
            } else {
                pushPostDetail(postID, loadSource: .feedPost)
            }
        case .profilePost(let postID):
            pushPostDetail(postID, loadSource: .profilePost)
        case .achievementPost(let postID):
            pushMessages(.sharedAchievement(AchievementID(postID.rawValue)))
        case .reel(let reelID):
            pushMessages(.sharedReel(reelID))
        case .trade(let tradeID):
            prepareSocialTradeOpen(
                tradeID: tradeID,
                cache: cache,
                preview: socialTradePreview(from: cache, tradeID: tradeID)
            )
            pushMessages(.sharedTrade(tradeID))
        case .traderProfile(let profileID):
            pushOtherProfile(profileID)
        }
    }

    private func pushSharedContentOnFeedStack(_ reference: SharedContentReference, cache: DetailPresentationCache) {
        switch reference {
        case .feedPost(let postID):
            if let post = cache.post(id: postID), let tradeID = post.linkedTradeID {
                prepareSocialTradeOpen(
                    tradeID: tradeID,
                    cache: cache,
                    preview: socialTradePreview(from: cache, tradeID: tradeID)
                )
                pushFeed(.trade(tradeID))
            } else {
                pushPostDetail(postID, loadSource: .feedPost)
            }
        case .profilePost(let postID):
            pushFeedProfilePost(postID)
        case .achievementPost(let postID):
            pushFeed(.achievement(AchievementID(postID.rawValue)))
        case .reel(let reelID):
            pushFeed(.reel(reelID))
        case .trade(let tradeID):
            prepareSocialTradeOpen(
                tradeID: tradeID,
                cache: cache,
                preview: socialTradePreview(from: cache, tradeID: tradeID)
            )
            pushFeed(.trade(tradeID))
        case .traderProfile(let profileID):
            pushOtherProfile(profileID)
        }
    }

    private func pushSharedContentOnProfileStack(_ reference: SharedContentReference, cache: DetailPresentationCache) {
        switch reference {
        case .feedPost(let postID):
            if let post = cache.post(id: postID), let tradeID = post.linkedTradeID {
                prepareSocialTradeOpen(
                    tradeID: tradeID,
                    cache: cache,
                    preview: socialTradePreview(from: cache, tradeID: tradeID)
                )
                pushProfile(.trade(tradeID))
            } else {
                pushPostDetail(postID, loadSource: .feedPost)
            }
        case .profilePost(let postID):
            pushPostDetail(postID, loadSource: .profilePost)
        case .achievementPost(let postID):
            pushProfile(.achievement(AchievementID(postID.rawValue)))
        case .reel(let reelID):
            pushProfile(.reel(reelID))
        case .trade(let tradeID):
            prepareSocialTradeOpen(
                tradeID: tradeID,
                cache: cache,
                preview: socialTradePreview(from: cache, tradeID: tradeID)
            )
            pushProfile(.trade(tradeID))
        case .traderProfile(let profileID):
            pushOtherProfile(profileID)
        }
    }

    private func pushSharedContentOnHomeStack(_ reference: SharedContentReference, cache: DetailPresentationCache) {
        switch reference {
        case .feedPost(let postID):
            if let post = cache.post(id: postID), let tradeID = post.linkedTradeID {
                prepareSocialTradeOpen(
                    tradeID: tradeID,
                    cache: cache,
                    preview: socialTradePreview(from: cache, tradeID: tradeID)
                )
                pushHome(.socialTrade(tradeID))
            } else {
                pushPostDetail(postID, loadSource: .feedPost)
            }
        case .profilePost(let postID):
            pushPostDetail(postID, loadSource: .profilePost)
        case .achievementPost(let postID):
            pushHome(.achievementDetail(AchievementID(postID.rawValue)))
        case .reel(let reelID):
            pushHome(.reel(reelID))
        case .trade(let tradeID):
            prepareSocialTradeOpen(
                tradeID: tradeID,
                cache: cache,
                preview: socialTradePreview(from: cache, tradeID: tradeID)
            )
            pushHome(.socialTrade(tradeID))
        case .traderProfile(let profileID):
            pushOtherProfile(profileID)
        }
    }

    private func socialTradePreview(from cache: DetailPresentationCache, tradeID: TradeID) -> Trade? {
        cache.presentationSeed(id: tradeID)?.previewTrade ?? cache.previewTrade(id: tradeID)
    }

    func pop() {
        let tab = store.selectedTab
        guard tab.storesNavigationStack else { return }
        let pathBefore = pathCount(for: tab)
        store.paths.pop(tab)
        logNavigationEvent(
            action: "pop",
            source: "pop",
            destination: nil,
            tab: tab,
            pathBefore: pathBefore,
            pathAfter: pathCount(for: tab)
        )
        emit(.popped(tab: tab))
    }

    /// Owner deleted a journal trade, always land on Home → Trades (not the prior screen).
    func completeTradeDeletionNavigation() {
        presentOwnerTradesJournalRoot(source: "completeTradeDeletionNavigation")
    }

    /// Home tab → Trades journal list (used after first-trade coachmark and trade deletion).
    func presentOwnerTradesJournalRoot(source: String) {
        dismissPresentation()
        let pathBefore = store.paths.home.count
        if store.selectedTab != .home {
            store.rememberContentTabIfNeeded(.home)
            store.selectedTab = .home
            emit(.tabSelected(.home))
        }
        store.paths.home = [.trades]
        logNavigationEvent(
            action: "replace",
            source: source,
            destination: "trades",
            tab: .home,
            pathBefore: pathBefore,
            pathAfter: store.paths.home.count
        )
        emit(.poppedToRoot(.home))
    }

    func popToRoot(_ tab: TabIdentifier) {
        store.paths.popToRoot(tab)
        emit(.poppedToRoot(tab))
    }

    func present(sheet: SheetDestination) {
        if store.presentedSheet != sheet {
            ExperienceHaptics.play(.selection)
        }
        store.presentedSheet = sheet
        emit(.sheetPresented(sheet))
    }

    func present(fullScreen: FullScreenDestination) {
        if case .upgrade = fullScreen,
           !IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled
        {
            return
        }
        if store.presentedFullScreen != fullScreen {
            ExperienceHaptics.play(.selection)
        }
        store.presentedFullScreen = fullScreen
        emit(.fullScreenPresented(fullScreen))
    }

    func dismissPresentation() {
        store.presentedSheet = nil
        store.presentedFullScreen = nil
        emit(.presentationDismissed)
    }

    func dismissSheet() {
        store.presentedSheet = nil
        emit(.presentationDismissed)
    }

    func dismissFullScreen() {
        store.presentedFullScreen = nil
        emit(.presentationDismissed)
    }

    // MARK: - Auth stack

    func openAuth(_ route: AuthRoute) {
        store.sessionPhase = .unauthenticated
        if route == .login {
            store.paths.auth.removeAll()
        } else if store.paths.auth.last != route {
            store.paths.auth.append(route)
        }
        emit(.sessionPhaseChanged(.unauthenticated))
    }

    // MARK: - Private

    private func reconcileStacks(for destination: AppDestination) {
        store.paths.home = ExternalDestinationIdentity.droppingMatchedVisit(store.paths.home, destination: destination)
        store.paths.feed = ExternalDestinationIdentity.droppingMatchedVisit(store.paths.feed, destination: destination)
        store.paths.messages = ExternalDestinationIdentity.droppingMatchedVisit(store.paths.messages, destination: destination)
        store.paths.profile = ExternalDestinationIdentity.droppingMatchedVisit(store.paths.profile, destination: destination)
    }

    private func bumpExternalEpoch(for destination: AppDestination) {
        if let roomID = Self.roomID(forExternalEpoch: destination) {
            recordExternalRoomFocusPresentation(for: roomID)
        }
        for key in ExternalDestinationIdentity.epochKeys(for: destination) {
            let nextEpoch = (store.externalDestinationEpochs[key] ?? 0) + 1
            store.bumpExternalDestinationEpoch(key)
            let focusToken = store.externalRoomFocusTokens[key] ?? ""
            let presentation = store.externalDestinationIdentity(for: key)
            if key.hasPrefix("room:") {
                let roomKey = String(key.dropFirst("room:".count))
                let pending = RoomNavigationFocusStore.shared.pendingFocus(for: RoomID(roomKey))
                RoomNotificationNavigationTrace.event(
                    .init(
                        stage: "openExternal.epoch",
                        roomID: roomKey,
                        sectionID: pending?.channelID?.rawValue,
                        sectionName: pending?.channelName,
                        messageID: pending?.messageID?.rawValue,
                        destination: String(describing: destination),
                        presentationID: presentation,
                        epoch: nextEpoch,
                        focusToken: focusToken.isEmpty ? nil : focusToken
                    )
                )
            }
        }
    }

    private static func normalizedHomeRoute(_ route: HomeRoute) -> HomeRoute {
        switch route {
        case .room(let id):
            return .room(RoomNavigationFocusStore.shared.canonicalRoomID(id))
        default:
            return route
        }
    }

    private static func normalizedFeedRoute(_ route: FeedRoute) -> FeedRoute {
        switch route {
        case .room(let id):
            return .room(RoomNavigationFocusStore.shared.canonicalRoomID(id))
        default:
            return route
        }
    }

    private static func normalizedMessagesRoute(_ route: MessagesRoute) -> MessagesRoute {
        switch route {
        case .room(let id):
            return .room(RoomNavigationFocusStore.shared.canonicalRoomID(id))
        default:
            return route
        }
    }

    private static func normalizedProfileRoute(_ route: ProfileRoute) -> ProfileRoute {
        switch route {
        case .room(let id):
            return .room(RoomNavigationFocusStore.shared.canonicalRoomID(id))
        default:
            return route
        }
    }

    private func recordExternalRoomFocusPresentation(for roomID: RoomID) {
        guard let focus = RoomNavigationFocusStore.shared.pendingFocus(for: roomID) else { return }
        var parts: [String] = []
        if let channelID = focus.channelID {
            parts.append("c:\(channelID.rawValue)")
        }
        if let name = focus.channelName {
            parts.append("n:\(name)")
        }
        if let messageID = focus.messageID {
            parts.append("m:\(messageID.rawValue)")
        }
        let token = parts.joined(separator: "&")
        guard !token.isEmpty else { return }
        for key in RoomNavigationFocusStore.shared.epochKeys(forRoom: roomID) {
            store.recordExternalRoomFocusToken(routeEpochKey: key, token: token)
        }
    }

    private static func roomID(forExternalEpoch destination: AppDestination) -> RoomID? {
        switch destination {
        case .home(.room(let id)), .feed(.room(let id)), .messages(.room(let id)), .profile(.room(let id)):
            return id
        default:
            return nil
        }
    }

    /// Cold deep link / external settings URL, intentional Profile tab + constructed stack.
    private func openSettingsDeepLink(_ routes: [SettingsRoute]) {
        ensureAuthenticatedOrStash(.settingsStack(routes))
        guard allowsContentNavigation else { return }
        selectTab(.profile)
        store.paths.profile.removeAll()
        for route in routes {
            store.paths.profile.append(.settings(route))
        }
        emit(.pushed(tab: .profile, description: "settingsDeepLink:\(routes.map(\.rawValue).joined(separator: "/"))"))
    }

    /// Authenticated shells and Demo Mode may push. Logged-out visitors stash the destination for after sign-in.
    private var allowsContentNavigation: Bool {
        store.sessionPhase == .authenticated || AppLaunchController.shared.isDemoExperienceActive
    }

    private func ensureAuthenticatedOrStash(_ destination: AppDestination) {
        guard !allowsContentNavigation else { return }
        stashForAuthentication(destination)
    }

    private func pathCount(for tab: TabIdentifier) -> Int {
        switch tab {
        case .home: return store.paths.home.count
        case .feed: return store.paths.feed.count
        case .messages: return store.paths.messages.count
        case .profile: return store.paths.profile.count
        case .create: return 0
        }
    }

    private func prepareSocialTradeOpen(
        tradeID: TradeID,
        cache: DetailPresentationCache?,
        preview: Trade?
    ) {
        let resolvedPreview =
            preview
            ?? cache?.presentationSeed(id: tradeID)?.previewTrade
            ?? cache?.previewTrade(id: tradeID)
        if let resolvedPreview {
            SocialTradeOpenHandoff.stage(resolvedPreview, for: tradeID)
            cache?.ensurePresentationSeed(forPreview: resolvedPreview)
        }
        let seedAvailable = cache.map {
            $0.authoritativeDetail(id: tradeID) != nil
                || $0.presentationSeed(id: tradeID) != nil
                || $0.previewTrade(id: tradeID) != nil
        } ?? false
        #if DEBUG
        SharedTradeOpenDiagnostics.destinationCreated(
            tradeID: tradeID,
            seedAvailable: seedAvailable,
            handoffStaged: resolvedPreview != nil,
            cacheInstance: cache.map { ObjectIdentifier($0) }
        )
        #endif
    }

#if DEBUG
    private static func describeProfilePath(_ path: [ProfileRoute]) -> String {
        path.map { String(describing: $0) }.joined(separator: " → ")
    }

    private func logNavigationEvent(
        action: String,
        source: String,
        destination: String?,
        tab: TabIdentifier,
        pathBefore: Int,
        pathAfter: Int
    ) {
        AppLog.navigation.debug(
            """
            navigation.event action=\(action, privacy: .public) \
            source=\(source, privacy: .public) \
            destination=\(destination ?? "-", privacy: .public) \
            activeTab=\(self.store.selectedTab.rawValue, privacy: .public) \
            stackTab=\(tab.rawValue, privacy: .public) \
            pathBefore=\(pathBefore, privacy: .public) \
            pathAfter=\(pathAfter, privacy: .public)
            """
        )
    }
#else
    private func logNavigationEvent(
        action: String,
        source: String,
        destination: String?,
        tab: TabIdentifier,
        pathBefore: Int,
        pathAfter: Int
    ) {}
#endif

    private func emit(_ event: NavigationEvent) {
        switch event {
        case .tabSelected(let tab):
            AppLog.navigation.info("Tab selected: \(tab.rawValue, privacy: .public)")
        case .createActionInvoked:
            AppLog.navigation.info("Create action invoked")
        case .deepLinkFailed(let message), .notificationFailed(let message):
            AppLog.navigation.error("Navigation failed: \(message, privacy: .public)")
        default:
            AppLog.navigation.debug("\(String(describing: event), privacy: .public)")
        }
        eventHandler?(event)
    }

    /// After Settings → Trading Rules sample preview, restore the settings editor instead of a stale analytics route.
    func restoreTradingRulesSettingsAfterPreview(entryPoint: TraxsProPreviewEntryPoint?) {
        guard entryPoint == .tradingRulesSettingsGate else { return }
        store.paths.home = Self.truncateToTradingRulesSettings(store.paths.home)
        store.paths.feed = Self.truncateToTradingRulesSettings(store.paths.feed)
        store.paths.messages = Self.truncateToTradingRulesSettings(store.paths.messages)
        store.paths.profile = Self.truncateToTradingRulesSettings(store.paths.profile)
    }

    private static func truncateToTradingRulesSettings(_ path: [HomeRoute]) -> [HomeRoute] {
        var path = path
        while let last = path.last, isTradingRulesAnalyticsSurface(last) {
            path.removeLast()
        }
        if let idx = path.lastIndex(where: {
            if case .settings(.tradingAnalytics) = $0 { return true }
            return false
        }) {
            return Array(path.prefix(idx + 1))
        }
        return ensureTradingRulesSettingsDestination(path)
    }

    private static func truncateToTradingRulesSettings(_ path: [FeedRoute]) -> [FeedRoute] {
        var path = path
        while let last = path.last, isTradingRulesAnalyticsSurface(last) {
            path.removeLast()
        }
        if let idx = path.lastIndex(where: {
            if case .settings(.tradingAnalytics) = $0 { return true }
            return false
        }) {
            return Array(path.prefix(idx + 1))
        }
        return ensureTradingRulesSettingsDestination(path)
    }

    private static func truncateToTradingRulesSettings(_ path: [MessagesRoute]) -> [MessagesRoute] {
        var path = path
        while let last = path.last, isTradingRulesAnalyticsSurface(last) {
            path.removeLast()
        }
        if let idx = path.lastIndex(where: {
            if case .settings(.tradingAnalytics) = $0 { return true }
            return false
        }) {
            return Array(path.prefix(idx + 1))
        }
        return ensureTradingRulesSettingsDestination(path)
    }

    private static func truncateToTradingRulesSettings(_ path: [ProfileRoute]) -> [ProfileRoute] {
        var path = path
        while let last = path.last, isTradingRulesAnalyticsSurface(last) {
            path.removeLast()
        }
        if let idx = path.lastIndex(where: {
            if case .settings(.tradingAnalytics) = $0 { return true }
            return false
        }) {
            return Array(path.prefix(idx + 1))
        }
        return ensureTradingRulesSettingsDestination(path)
    }

    private static func ensureTradingRulesSettingsDestination(_ path: [HomeRoute]) -> [HomeRoute] {
        if let homeIdx = path.lastIndex(where: {
            if case .settings(.home) = $0 { return true }
            return false
        }) {
            var next = Array(path.prefix(homeIdx + 1))
            next.append(.settings(.tradingAnalytics))
            return next
        }
        guard path.isEmpty else { return path }
        return [.settings(.home), .settings(.tradingAnalytics)]
    }

    private static func ensureTradingRulesSettingsDestination(_ path: [FeedRoute]) -> [FeedRoute] {
        if let homeIdx = path.lastIndex(where: {
            if case .settings(.home) = $0 { return true }
            return false
        }) {
            var next = Array(path.prefix(homeIdx + 1))
            next.append(.settings(.tradingAnalytics))
            return next
        }
        guard path.isEmpty else { return path }
        return [.settings(.home), .settings(.tradingAnalytics)]
    }

    private static func ensureTradingRulesSettingsDestination(_ path: [MessagesRoute]) -> [MessagesRoute] {
        if let homeIdx = path.lastIndex(where: {
            if case .settings(.home) = $0 { return true }
            return false
        }) {
            var next = Array(path.prefix(homeIdx + 1))
            next.append(.settings(.tradingAnalytics))
            return next
        }
        guard path.isEmpty else { return path }
        return [.settings(.home), .settings(.tradingAnalytics)]
    }

    private static func ensureTradingRulesSettingsDestination(_ path: [ProfileRoute]) -> [ProfileRoute] {
        if let homeIdx = path.lastIndex(where: {
            if case .settings(.home) = $0 { return true }
            return false
        }) {
            var next = Array(path.prefix(homeIdx + 1))
            next.append(.settings(.tradingAnalytics))
            return next
        }
        guard path.isEmpty else { return path }
        return [.settings(.home), .settings(.tradingAnalytics)]
    }

    private static func isTradingRulesAnalyticsSurface(_ route: HomeRoute) -> Bool {
        switch route {
        case .tradingRulesAnalytics, .tradingRulesRuleDetail, .tradingRulesDayDetail,
             .tradingRulesTrends, .tradingRulesViolationHistory:
            return true
        default:
            return false
        }
    }

    private static func isTradingRulesAnalyticsSurface(_ route: FeedRoute) -> Bool {
        switch route {
        case .tradingRulesAnalytics, .tradingRulesRuleDetail, .tradingRulesDayDetail,
             .tradingRulesTrends, .tradingRulesViolationHistory:
            return true
        default:
            return false
        }
    }

    private static func isTradingRulesAnalyticsSurface(_ route: MessagesRoute) -> Bool {
        switch route {
        case .tradingRulesAnalytics, .tradingRulesRuleDetail, .tradingRulesDayDetail,
             .tradingRulesTrends, .tradingRulesViolationHistory:
            return true
        default:
            return false
        }
    }

    private static func isTradingRulesAnalyticsSurface(_ route: ProfileRoute) -> Bool {
        switch route {
        case .tradingRulesAnalytics, .tradingRulesRuleDetail, .tradingRulesDayDetail,
             .tradingRulesTrends, .tradingRulesViolationHistory:
            return true
        default:
            return false
        }
    }
}
