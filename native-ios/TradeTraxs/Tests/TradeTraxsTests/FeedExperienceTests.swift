import SwiftUI
import XCTest
@testable import TradeTraxs

@MainActor
final class FeedExperienceTests: XCTestCase {
    func testFeedFilterBarScrollCoordinatorThresholds() {
        let coordinator = FeedFilterBarScrollCoordinator()
        coordinator.processContentOffset(0)
        XCTAssertTrue(coordinator.isVisible)

        coordinator.processContentOffset(200)
        XCTAssertFalse(coordinator.isVisible)

        coordinator.processContentOffset(240)
        XCTAssertFalse(coordinator.isVisible)

        coordinator.processContentOffset(200)
        coordinator.processContentOffset(125)
        XCTAssertTrue(coordinator.isVisible)

        coordinator.processContentOffset(10)
        XCTAssertTrue(coordinator.isVisible)
    }

    func testFeedListScrollPresentationRetainedAcrossStore() {
        FeedTabModelStore.clearForTesting()
        let navigation = NavigationCoordinator(store: NavigationStore())
        let viewModel = FeedScreenViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: navigation
        )
        viewModel.rememberListScrollOffset(420)
        viewModel.rememberClipsActiveEntryID("clip-a")

        let returned = FeedTabModelStore.presentation(
            retainsTabPresentation: true,
            makeViewModel: { viewModel },
            makePlayback: { FeedVideoPlaybackCoordinator(storage: FeedStubObjectStorage()) }
        ).0

        XCTAssertEqual(returned.retainedListScrollOffset, 420)
        XCTAssertEqual(returned.retainedClipsActiveEntryID, "clip-a")

        let anchor = FeedTabModelStore.listScrollAnchor(restoredOffset: returned.retainedListScrollOffset)
        anchor.applyRetainedOffset(420)
        XCTAssertEqual(anchor.offset, 420)
        viewModel.rememberListScrollOffset(512)
        XCTAssertEqual(viewModel.retainedListScrollOffset, 512)

        viewModel.resetScrollPresentation()
        XCTAssertNil(viewModel.retainedListScrollOffset)
        XCTAssertNil(viewModel.retainedClipsActiveEntryID)
        XCTAssertEqual(viewModel.listScrollPresentationEpoch, 1)
        FeedTabModelStore.clearForTesting()
    }

    func testFeedContentFilterSwipeNeighborsFollowStripOrder() {
        XCTAssertEqual(FeedContentFilter.all.adjacentFilter(offset: 1), .trades)
        XCTAssertEqual(FeedContentFilter.trades.adjacentFilter(offset: 1), .clips)
        XCTAssertEqual(FeedContentFilter.clips.adjacentFilter(offset: 1), .posts)
        XCTAssertEqual(FeedContentFilter.posts.adjacentFilter(offset: 1), .achievements)
        XCTAssertNil(FeedContentFilter.achievements.adjacentFilter(offset: 1))

        XCTAssertEqual(FeedContentFilter.achievements.adjacentFilter(offset: -1), .posts)
        XCTAssertEqual(FeedContentFilter.posts.adjacentFilter(offset: -1), .clips)
        XCTAssertEqual(FeedContentFilter.clips.adjacentFilter(offset: -1), .trades)
        XCTAssertEqual(FeedContentFilter.trades.adjacentFilter(offset: -1), .all)
        XCTAssertNil(FeedContentFilter.all.adjacentFilter(offset: -1))
    }

    func testFixturesIncludeAllContentKindsSortedDescending() {
        let entries = FeedFixtures.timeline()
        XCTAssertFalse(entries.isEmpty)
        XCTAssertTrue(entries.contains { if case .trade = $0 { return true }; return false })
        XCTAssertTrue(entries.contains { if case .post = $0 { return true }; return false })
        XCTAssertTrue(entries.contains { if case .clip = $0 { return true }; return false })
        XCTAssertTrue(entries.contains { if case .achievement = $0 { return true }; return false })

        let dates = entries.map(\.createdAt)
        XCTAssertEqual(dates, dates.sorted(by: >))
    }

    func testFeedSessionStoreResolvedEntriesUsesSiblingFilterCache() {
        FeedSessionStore.shared.invalidate()
        let viewer = ProfileID("viewer-feed-cache")
        let allKey = FeedSessionStore.cacheKey(viewerID: viewer, scope: .following, contentFilter: .all, cursor: nil)
        let entries = FeedFixtures.timeline(viewerID: viewer)
        FeedSessionStore.shared.save(
            FeedSessionStore.Snapshot(
                cacheKey: allKey,
                entries: entries,
                stories: [],
                nextCursor: nil,
                loadedAt: Date()
            )
        )

        let postsResolved = FeedSessionStore.shared.resolvedEntries(
            viewerID: viewer,
            scope: .following,
            contentFilter: .posts
        )
        XCTAssertEqual(postsResolved.source, .siblingFilterCache)
        XCTAssertFalse(postsResolved.entries.isEmpty)
        XCTAssertTrue(postsResolved.entries.allSatisfy { $0.matches(filter: .posts) })

        let exactResolved = FeedSessionStore.shared.resolvedEntries(
            viewerID: viewer,
            scope: .following,
            contentFilter: .all
        )
        XCTAssertEqual(exactResolved.source, .exactFilterCache)
        FeedSessionStore.shared.invalidate()
    }

    func testFixturesResolveLinkedTradeAndClipAttachments() {
        let cache = DetailPresentationCache()
        FeedFixtures.seedDetailCache(cache)
        let entries = FeedFixtures.timeline()
        let postWithTrade = entries.first {
            guard case .post(_, let post) = $0 else { return false }
            return post.linkedTradeID != nil
        }
        XCTAssertNotNil(postWithTrade)
        if let postWithTrade {
            XCTAssertNotNil(FeedLinkedContentResolver.linkedTrade(for: postWithTrade, cache: cache))
        }

        let tradeWithClip = entries.first {
            if case .trade = $0 { return true }
            return false
        }
        XCTAssertNotNil(tradeWithClip)
        if let tradeWithClip {
            XCTAssertNotNil(FeedLinkedContentResolver.linkedReel(for: tradeWithClip, cache: cache))
        }

        let clipWithTrade = entries.first {
            if case .clip = $0 { return true }
            return false
        }
        XCTAssertNotNil(clipWithTrade)
        if let clipWithTrade {
            XCTAssertNotNil(FeedLinkedContentResolver.linkedTrade(for: clipWithTrade, cache: cache))
        }
    }

    func testContentFilterMatchesKinds() {
        let entries = FeedFixtures.timeline()
        XCTAssertEqual(entries.filter { $0.matches(filter: .all) }.count, entries.count)
        XCTAssertFalse(entries.filter { $0.matches(filter: .trades) }.isEmpty)
        XCTAssertFalse(entries.filter { $0.matches(filter: .posts) }.isEmpty)
        XCTAssertFalse(entries.filter { $0.matches(filter: .clips) }.isEmpty)
        XCTAssertFalse(entries.filter { $0.matches(filter: .achievements) }.isEmpty)
        XCTAssertTrue(entries.filter { $0.matches(filter: .trades) }.allSatisfy {
            if case .trade = $0 { return true }
            return false
        })
    }

    func testContentFilterUsesCompactSFSymbols() {
        XCTAssertEqual(FeedContentFilter.all.icon.systemName, "circle.grid.2x2.fill")
        XCTAssertEqual(FeedContentFilter.trades.icon.systemName, "chart.line.uptrend.xyaxis")
        XCTAssertEqual(FeedContentFilter.posts.icon.systemName, "text.bubble")
        XCTAssertEqual(FeedContentFilter.clips.icon.systemName, "play.rectangle")
        XCTAssertEqual(FeedContentFilter.achievements.icon.systemName, "trophy")
    }

    func testClipsFilterMapsToReelsRpcValue() {
        XCTAssertEqual(FeedContentFilter.clips.rpcValue, "reels")
        XCTAssertEqual(FeedContentFilter.all.rpcValue, "all")
        XCTAssertEqual(FeedContentFilter.trades.rpcValue, "trades")
    }

    func testFeedDefaultScopeFromFollowingCount() {
        XCTAssertEqual(FeedScope.defaultForFollowingCount(0), .global)
        XCTAssertEqual(FeedScope.defaultForFollowingCount(4), .global)
        XCTAssertEqual(FeedScope.defaultForFollowingCount(5), .following)
        XCTAssertEqual(FeedScope.defaultForFollowingCount(20), .following)
    }

    func testFeedRowsSplitMediaVersusTextLayouts() {
        let entries = FeedFixtures.timeline()
        XCTAssertTrue(entries.contains { $0.hasDisplayMedia })
        XCTAssertTrue(entries.contains { !$0.hasDisplayMedia })
        XCTAssertTrue(entries.contains {
            guard case .post(_, let post) = $0 else { return false }
            return post.media.isEmpty && !$0.hasDisplayMedia
        })
    }

    func testViewModelLoadsLocalFixturesAndFilters() async {
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let navigationStore = NavigationStore()
        let coordinator = NavigationCoordinator(store: navigationStore)
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertFalse(viewModel.entries.isEmpty)
        XCTAssertFalse(viewModel.visibleEntries.isEmpty)
        XCTAssertEqual(viewModel.scope, .global)

        viewModel.setContentFilter(.clips)
        XCTAssertTrue(viewModel.visibleEntries.allSatisfy {
            if case .clip = $0 { return true }
            return false
        })

        viewModel.setContentFilter(.trades)
        XCTAssertFalse(viewModel.visibleEntries.isEmpty)
        // Authenticate so NavigationCoordinator will accept feed pushes.
        navigationStore.sessionPhase = .authenticated
        viewModel.open(viewModel.visibleEntries[0])
        XCTAssertFalse(navigationStore.paths.feed.isEmpty)
    }

    func testAuthorsResolvedFromCacheWithoutProfileRepository() async {
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let navigationStore = NavigationStore()
        let coordinator = NavigationCoordinator(store: navigationStore)
        let profiles = FeedCountingProfileRepository()
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: profiles,
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(profiles.profileCallCount, 0)
        for entry in viewModel.entries {
            let author = viewModel.author(for: entry.authorProfileID)
            XCTAssertNotNil(author)
            XCTAssertNotNil(author?.avatar)
        }
    }

    func testOpenStoryPresentsFullScreenViewer() async throws {
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let navigationStore = NavigationStore()
        let coordinator = NavigationCoordinator(store: navigationStore)
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        navigationStore.sessionPhase = .authenticated

        let story = try XCTUnwrap(viewModel.stories.first)
        viewModel.openStory(story)
        XCTAssertEqual(navigationStore.presentedFullScreen, .storyViewer(story.id, .feedCarousel))
        XCTAssertNotNil(cache.story(id: story.id))
    }

    func testApplyStoryDeletedRemovesStoryFromStripAndCache() async throws {
        let cache = DetailPresentationCache()
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore())
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded && !viewModel.stories.isEmpty }

        let story = try XCTUnwrap(viewModel.stories.first)
        XCTAssertNotNil(cache.story(id: story.id))

        viewModel.applyStoryDeleted(story.id)

        XCTAssertFalse(viewModel.stories.contains { $0.id == story.id })
        XCTAssertNil(cache.story(id: story.id))
    }

    func testStoryViewerOwnerDetection() async throws {
        let cache = DetailPresentationCache()
        FeedStoriesCatalogStore.shared.invalidate()
        let stories = FeedFixtures.stories(viewerID: FeedFixtures.viewerID)
        cache.seed(stories: stories)

        let ownStory = try XCTUnwrap(stories.first { $0.authorProfileID == FeedFixtures.viewerID })
        let otherStory = try XCTUnwrap(stories.first { $0.authorProfileID != FeedFixtures.viewerID })

        let ownViewer = FeedStoryViewerViewModel(
            storyID: ownStory.id,
            feed: FeedStubFeedRepository(),
            messages: FeedStubMessageRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            cache: cache,
            objectStorage: FeedStubObjectStorage(),
            onDismiss: {}
        )
        await ownViewer.loadIfNeeded()
        XCTAssertTrue(ownViewer.isOwner)
        XCTAssertFalse(ownViewer.playback.autoAdvanceEnabled)

        let otherViewer = FeedStoryViewerViewModel(
            storyID: otherStory.id,
            feed: FeedStubFeedRepository(),
            messages: FeedStubMessageRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            cache: cache,
            objectStorage: FeedStubObjectStorage(),
            onDismiss: {}
        )
        await otherViewer.loadIfNeeded()
        XCTAssertFalse(otherViewer.isOwner)
        XCTAssertTrue(otherViewer.playback.autoAdvanceEnabled)
    }

    func testStoryPhotoDisplayDurationIsFifteenSeconds() {
        XCTAssertEqual(StoryPlaybackController.imageDuration, 15)
    }

    func testStoryFixturesIncludeUnreadRingState() {
        let stories = FeedFixtures.stories()
        XCTAssertGreaterThanOrEqual(stories.count, 3)
        XCTAssertTrue(stories.contains { !$0.viewerHasSeen })
        XCTAssertTrue(stories.contains { $0.viewerHasSeen })
    }

    func testActiveStorySemanticsMatchesWeb24HourWindow() {
        let now = Date()
        let fresh = Story(
            id: StoryID("s1"),
            authorProfileID: ProfileID("a"),
            media: MediaReference(id: "https://example.com/a.jpg", kind: .image, altText: nil),
            expiresAt: now.addingTimeInterval(3_600),
            createdAt: now.addingTimeInterval(-3_600),
            viewerHasSeen: false
        )
        let expired = Story(
            id: StoryID("s2"),
            authorProfileID: ProfileID("b"),
            media: MediaReference(id: "https://example.com/b.jpg", kind: .image, altText: nil),
            expiresAt: now,
            createdAt: now.addingTimeInterval(-86_400),
            viewerHasSeen: false
        )
        XCTAssertTrue(ActiveStorySemantics.isActive(createdAt: fresh.createdAt, now: now))
        XCTAssertFalse(ActiveStorySemantics.isActive(createdAt: expired.createdAt, now: now))
        let active = ActiveStorySemantics.filterActive([fresh, expired], now: now)
        XCTAssertEqual(active.map(\.id), [fresh.id])
    }

    func testActiveStoryStripGroupsByAuthorNewestFirst() {
        let now = Date()
        let viewer = ProfileID("viewer")
        let olderMine = Story(
            id: StoryID("mine-old"),
            authorProfileID: viewer,
            media: MediaReference(id: "m1", kind: .image, altText: nil),
            expiresAt: now.addingTimeInterval(86_400),
            createdAt: now.addingTimeInterval(-2_000),
            viewerHasSeen: false
        )
        let newerMine = Story(
            id: StoryID("mine-new"),
            authorProfileID: viewer,
            media: MediaReference(id: "m2", kind: .image, altText: nil),
            expiresAt: now.addingTimeInterval(86_400),
            createdAt: now.addingTimeInterval(-100),
            viewerHasSeen: false
        )
        let other = Story(
            id: StoryID("other"),
            authorProfileID: ProfileID("other"),
            media: MediaReference(id: "o1", kind: .image, altText: nil),
            expiresAt: now.addingTimeInterval(86_400),
            createdAt: now.addingTimeInterval(-500),
            viewerHasSeen: false
        )
        let strip = ActiveStorySemantics.stripStories(
            from: [olderMine, other, newerMine],
            viewerID: viewer
        )
        XCTAssertEqual(strip.map(\.id.rawValue), ["mine-new", "other"])
    }

    func testFeedScopeSessionStoreSharedAcrossContentFilters() async {
        let userID = UserID(FeedFixtures.viewerID.rawValue)
        FeedScopeSessionStore.shared.invalidate()
        FeedScopePreferenceStore.clearSavedScope(for: userID)
        FeedSessionStore.shared.invalidate()
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let coordinator = NavigationCoordinator(store: NavigationStore())
        let viewModel = FeedScreenViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        viewModel.setScope(.following)
        await waitFor { viewModel.scope == .following && viewModel.isQueryReloadInProgress == false }

        viewModel.setContentFilter(.trades)
        await waitFor { viewModel.contentFilter == .trades && viewModel.isQueryReloadInProgress == false }
        XCTAssertEqual(viewModel.scope, .following)

        viewModel.setContentFilter(.posts)
        await waitFor { viewModel.contentFilter == .posts && viewModel.isQueryReloadInProgress == false }
        XCTAssertEqual(viewModel.scope, .following)

        viewModel.setScope(.global)
        await waitFor { viewModel.scope == .global && viewModel.isQueryReloadInProgress == false }

        viewModel.setContentFilter(.clips)
        await waitFor { viewModel.contentFilter == .clips && viewModel.isQueryReloadInProgress == false }
        XCTAssertEqual(viewModel.scope, .global)

        FeedScopeSessionStore.shared.invalidate()
        FeedScopePreferenceStore.clearSavedScope(for: userID)
    }

    func testScopeAndContentFilterRemainIndependent() async {
        let userID = UserID(FeedFixtures.viewerID.rawValue)
        FeedScopeSessionStore.shared.invalidate()
        FeedScopePreferenceStore.clearSavedScope(for: userID)
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let navigationStore = NavigationStore()
        let coordinator = NavigationCoordinator(store: navigationStore)
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertEqual(viewModel.scope, .following)
        viewModel.setScope(.global)
        XCTAssertEqual(viewModel.scope, .global)
        viewModel.setContentFilter(.posts)
        XCTAssertEqual(viewModel.contentFilter, .posts)
        XCTAssertTrue(viewModel.visibleEntries.allSatisfy {
            if case .post = $0 { return true }
            return false
        })
    }

    /// Production path (non-`dev.` session) — hydrate from web-shaped FeedItems with profiles embed.
    func testProductionFeedHydratesAuthorsAndAllContentKindsWithoutProfileNPlusOne() async throws {
        let cache = DetailPresentationCache()
        let engagement = EngagementStore(repository: FeedStubInteractionRepository())
        let navigationStore = NavigationStore()
        let coordinator = NavigationCoordinator(store: navigationStore)
        let profiles = FeedCountingProfileRepository()
        let viewerUUID = "e432738b-47bd-439b-9c2a-0a7236a3feed"
        let viewModel = FeedViewModel(
            feed: FeedWebShapedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: profiles,
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: viewerUUID),
            detailCache: cache,
            engagementStore: engagement,
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: coordinator
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(profiles.profileCallCount, 0)
        XCTAssertFalse(viewModel.entries.filter { if case .trade = $0 { return true }; return false }.isEmpty)
        XCTAssertFalse(viewModel.entries.filter { if case .post = $0 { return true }; return false }.isEmpty)
        XCTAssertFalse(viewModel.entries.filter { if case .clip = $0 { return true }; return false }.isEmpty)
        XCTAssertFalse(viewModel.entries.filter { if case .achievement = $0 { return true }; return false }.isEmpty)

        viewModel.setContentFilter(.posts)
        XCTAssertFalse(viewModel.visibleEntries.isEmpty)
        viewModel.setContentFilter(.clips)
        XCTAssertFalse(viewModel.visibleEntries.isEmpty)
        viewModel.setContentFilter(.achievements)
        XCTAssertFalse(viewModel.visibleEntries.isEmpty)

        for entry in viewModel.entries {
            let author = try XCTUnwrap(viewModel.author(for: entry.authorProfileID))
            XCTAssertNotEqual(author.displayName, entry.authorProfileID.rawValue)
            XCTAssertFalse(author.username.isEmpty)
            XCTAssertNotNil(author.avatar)
        }
    }

    // MARK: - Feed Bootstrap V1 (screen ownership)

    func testBootstrapLoadsTimelineAndStoriesIntoFeedState() async throws {
        let cache = DetailPresentationCache()
        let page = try await FeedBootstrap.loadInitial(
            .init(
                feed: FeedStubFeedRepository(),
                trades: FeedStubTradeRepository(),
                profiles: FeedStubProfileRepository(),
                achievements: FeedStubAchievementRepository(),
                session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
                detailCache: cache,
                scope: .following
            )
        )

        XCTAssertTrue(page.usedDevelopmentFixtures)
        XCTAssertFalse(page.entries.isEmpty)
        XCTAssertFalse(page.stories.isEmpty)
        XCTAssertNil(page.nextCursor)
    }

    func testScreenViewModelBootstrapPublishesFeedStateOnce() async {
        let viewModel = FeedScreenViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore())
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.state.didBootstrap && viewModel.phase == .loaded }

        XCTAssertTrue(viewModel.state.didBootstrap)
        XCTAssertEqual(viewModel.entries.count, viewModel.state.entries.count)
        XCTAssertEqual(viewModel.scope, .global)

        let entryCount = viewModel.entries.count
        viewModel.loadIfNeeded()
        try? await Task.sleep(nanoseconds: 50_000_000)
        XCTAssertEqual(viewModel.entries.count, entryCount)
    }

    func testFailedInitialBootstrapSettlesUntilExplicitRefresh() async {
        FeedSessionStore.shared.invalidate()
        BackendV2FeatureFlags.setFlagForTests(.feed, enabled: true)
        defer { BackendV2FeatureFlags.resetFlagsForTests() }
        FeedLoadProbe.resetForTesting()

        let rpc = CountingFailingFeedRPCClient(
            message: "42501 permission denied for table trades"
        )
        let viewModel = FeedScreenViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: "viewer-feed-failure-loop"),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            rpc: rpc
        )

        viewModel.loadIfNeeded()
        await waitFor {
            viewModel.state.didBootstrap && viewModel.phase != .idle && viewModel.phase != .loading
        }

        if case .failed = viewModel.phase {
        } else {
            XCTFail("Expected failed phase, got \(viewModel.phase)")
        }
        let callsAfterFailure = rpc.callCount
        XCTAssertEqual(callsAfterFailure, 1)
        XCTAssertEqual(FeedLoadProbe.recordedTriggers, [.initial])

        viewModel.loadIfNeeded()
        try? await Task.sleep(nanoseconds: 80_000_000)
        XCTAssertEqual(rpc.callCount, callsAfterFailure)
        XCTAssertEqual(FeedLoadProbe.recordedTriggers, [.initial])
        if case .failed = viewModel.phase {
        } else {
            XCTFail("Expected failed phase to remain, got \(viewModel.phase)")
        }

        await viewModel.refresh()
        XCTAssertEqual(rpc.callCount, callsAfterFailure + 1)
        XCTAssertEqual(FeedLoadProbe.recordedTriggers, [.initial, .pullRefresh])
        XCTAssertTrue(viewModel.state.didBootstrap)
        if case .failed = viewModel.phase {
        } else {
            XCTFail("Expected refresh failure to stay failed, got \(viewModel.phase)")
        }
    }

    func testGlobalScopeBootstrapClearsStories() async {
        let viewModel = FeedScreenViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore())
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.state.didBootstrap && viewModel.phase == .loaded }

        viewModel.setScope(.following)
        await waitFor { viewModel.scope == .following && !viewModel.stories.isEmpty }

        viewModel.setScope(.global)
        await waitFor {
            viewModel.scope == .global
                && viewModel.phase == .loaded
                && !viewModel.isRefreshing
                && viewModel.stories.isEmpty
        }
        XCTAssertTrue(viewModel.stories.isEmpty)
    }

    func testFilterChangeSuppressesConcurrentPagination() async {
        FeedLoadProbe.resetForTesting()
        let viewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore())
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        guard let lastID = viewModel.visibleEntries.last?.id else {
            XCTFail("Expected loaded feed rows")
            return
        }

        viewModel.testing_setPagination(nextCursor: "page-2", hasMore: true)
        FeedLoadProbe.resetForTesting()

        viewModel.setContentFilter(.posts)
        await viewModel.loadMoreIfNeeded(currentID: lastID)
        await waitFor { !viewModel.testing_isQueryReloadInProgress() }

        XCTAssertEqual(
            FeedLoadProbe.recordedTriggers,
            [.contentFilterChanged],
            "Pagination must not start while a filter reload is in flight"
        )
    }

    func testFeedViewModelAliasIsFeedScreenViewModel() {
        let screen: FeedScreenViewModel = FeedViewModel(
            feed: FeedStubFeedRepository(),
            trades: FeedStubTradeRepository(),
            profiles: FeedStubProfileRepository(),
            achievements: FeedStubAchievementRepository(),
            session: FeedStubSession(userID: FeedFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            engagementStore: EngagementStore(repository: FeedStubInteractionRepository()),
            vaultStore: VaultStore.testInstance(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore())
        )
        XCTAssertTrue(type(of: screen) == FeedScreenViewModel.self)
    }

    func testDeleteOnlyStoryDismissesViewer() async {
        let me = ProfileID("dev.story-owner")
        let only = storySlide(id: "only", author: me, age: -60)
        var dismissed = false
        let viewer = seededViewer(stories: [only], open: only.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        XCTAssertEqual(viewer.phase, .loaded)
        let deleted = await viewer.deleteStory()
        XCTAssertTrue(deleted)
        XCTAssertTrue(dismissed)
    }

    func testDeleteFirstOfMultipleStoriesShowsNext() async {
        let me = ProfileID("dev.story-owner")
        let first = storySlide(id: "first", author: me, age: -180)
        let second = storySlide(id: "second", author: me, age: -60)
        var dismissed = false
        let viewer = seededViewer(stories: [first, second], open: first.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        XCTAssertEqual(viewer.story?.id, first.id)
        let deleted = await viewer.deleteStory()
        XCTAssertTrue(deleted)
        XCTAssertFalse(dismissed)
        XCTAssertEqual(viewer.phase, .loaded)
        XCTAssertEqual(viewer.story?.id, second.id)
    }

    func testDeleteLastStoryForAuthorAdvancesToNextAuthor() async {
        let me = ProfileID("dev.story-owner")
        let other = ProfileID("dev.story-next")
        let mine = storySlide(id: "mine", author: me, age: -60)
        let theirs = storySlide(id: "theirs", author: other, age: -120)
        var dismissed = false
        let viewer = seededViewer(stories: [mine, theirs], open: mine.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        let deleted = await viewer.deleteStory()
        XCTAssertTrue(deleted)
        XCTAssertFalse(dismissed)
        XCTAssertEqual(viewer.story?.id, theirs.id)
    }

    func testDeleteFromAnotherDeviceDismissesWhenNothingFollows() async {
        let me = ProfileID("user.real-story")
        let only = storySlide(id: "remote", author: me, age: -60)
        var dismissed = false
        let viewer = seededViewer(stories: [only], open: only.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        XCTAssertEqual(viewer.phase, .loaded)
        await viewer.revalidateVisibleStory()
        XCTAssertTrue(dismissed)
    }

    func testStoryExpirationWhileViewingDismissesOrAdvances() async {
        let me = ProfileID("dev.story-owner")
        let other = ProfileID("dev.story-next")
        let mine = storySlide(id: "aging", author: me, age: -60)
        let theirs = storySlide(id: "still", author: other, age: -30)
        var dismissed = false
        let viewer = seededViewer(stories: [mine, theirs], open: mine.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        let expiry = mine.createdAt.addingTimeInterval(ActiveStorySemantics.window)
        await viewer.absorbExpiredStories(now: expiry)
        XCTAssertFalse(dismissed)
        XCTAssertEqual(viewer.story?.id, theirs.id)

        await viewer.absorbExpiredStories(now: theirs.createdAt.addingTimeInterval(ActiveStorySemantics.window))
        XCTAssertTrue(dismissed)
    }

    func testExpiredStoryCannotBeReopened() async {
        let me = ProfileID("dev.story-owner")
        let expired = storySlide(id: "old", author: me, age: -(25 * 60 * 60))
        var dismissed = false
        let viewer = seededViewer(stories: [expired], open: expired.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        XCTAssertTrue(dismissed)
        XCTAssertNotEqual(viewer.phase, .loaded)
    }

    func testContentMutationRemovesStoryAndAdvances() async {
        let me = ProfileID("dev.story-owner")
        let first = storySlide(id: "keep-watch", author: me, age: -180)
        let second = storySlide(id: "after", author: me, age: -60)
        var dismissed = false
        let viewer = seededViewer(stories: [first, second], open: first.id, viewer: me) {
            dismissed = true
        }
        await viewer.loadIfNeeded()
        ContentMutationStore.shared.noteStoryDeleted(first.id)
        await viewer.absorbRemovedStory(first.id)
        XCTAssertFalse(dismissed)
        XCTAssertEqual(viewer.story?.id, second.id)
    }

    private func storySlide(id: String, author: ProfileID, age: TimeInterval) -> Story {
        let created = Date().addingTimeInterval(age)
        return Story(
            id: StoryID(id),
            authorProfileID: author,
            media: MediaReference(id: "media-\(id)", kind: .image, altText: nil),
            expiresAt: created.addingTimeInterval(ActiveStorySemantics.window),
            createdAt: created,
            viewerHasSeen: false
        )
    }

    private func seededViewer(
        stories: [Story],
        open storyID: StoryID,
        viewer: ProfileID,
        onDismiss: @escaping () -> Void
    ) -> FeedStoryViewerViewModel {
        FeedStoriesCatalogStore.shared.invalidate()
        ContentMutationStore.shared.invalidate()
        FeedStoriesCatalogStore.shared.replace(catalog: stories, viewerID: viewer, isFullCatalog: true)
        return FeedStoryViewerViewModel(
            storyID: storyID,
            feed: FeedStubFeedRepository(),
            messages: FeedStubMessageRepository(),
            session: FeedStubSession(userID: viewer.rawValue),
            cache: DetailPresentationCache(),
            objectStorage: FeedStubObjectStorage(),
            onDismiss: onDismiss
        )
    }

    private func waitFor(
        timeout: TimeInterval = 1.0,
        _ condition: @escaping () -> Bool
    ) async {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if condition() { return }
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
        XCTFail("Condition not met before timeout")
    }
}

// MARK: - Stubs

private struct FeedStubSession: SessionProviding {
    let userID: String?
    var currentUserID: UserID? {
        get async {
            guard let userID else { return nil }
            return UserID(userID)
        }
    }

    var accessToken: String? {
        get async { userID == nil ? nil : "test-token" }
    }
}

/// Returns web-parity mixed kinds with `profiles(...)` author fields already on each item.
private struct FeedWebShapedStubFeedRepository: FeedRepository {
    func feed(scope: FeedScope, contentFilter: FeedContentFilter, page: PageRequest) async throws -> FeedPageResult {
        _ = scope
        _ = page
        let peer = ProfileID("dev.follower.ada")
        let trade = ProfileTradeFixtures.samples(owner: peer)[0]
        let post = ProfilePostFixtures.samples(owner: peer)[0]
        let clip = ProfileClipFixtures.samples(owner: peer)[0]
        let achievement = ProfileAchievementFixtures.samples(owner: peer)[0]
        let items = [
            FeedFixtures.feedItem(
                id: "web-trade-\(trade.id.rawValue)",
                kind: .trade,
                authorProfileID: trade.ownerProfileID,
                createdAt: trade.createdAt,
                tradeID: trade.id,
                caption: trade.publicCaption,
                mediaURL: trade.thumbnail?.id
            ),
            FeedFixtures.feedItem(
                id: "web-post-\(post.id.rawValue)",
                kind: .post,
                authorProfileID: post.authorProfileID,
                createdAt: post.createdAt,
                postID: post.id,
                caption: post.body,
                mediaURL: post.media.first?.id
            ),
            FeedFixtures.feedItem(
                id: "web-reel-\(clip.id.rawValue)",
                kind: .reel,
                authorProfileID: clip.authorProfileID,
                createdAt: clip.createdAt,
                reelID: clip.id,
                caption: clip.caption,
                mediaURL: clip.thumbnail?.id ?? clip.video.id
            ),
            FeedFixtures.feedItem(
                id: "web-ach-\(achievement.id.rawValue)",
                kind: .achievement,
                authorProfileID: achievement.ownerProfileID,
                createdAt: achievement.achievedAt,
                achievementID: achievement.id,
                caption: achievement.title,
                mediaURL: achievement.image?.id
            ),
        ]
        return FeedPageResult(items: items, nextCursor: nil, embeddedTrades: [])
    }

    func post(id: PostID) async throws -> Post {
        ProfilePostFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func posts(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        CursorPage(items: [], nextCursor: nil)
    }

    func createPost(_ post: Post) async throws -> Post { post }
    func deletePost(id: PostID) async throws {}
    func comments(for postID: PostID, page: PageRequest) async throws -> CursorPage<Comment> {
        CursorPage(items: [], nextCursor: nil)
    }

    func addComment(_ comment: Comment) async throws -> Comment { comment }
    func setReaction(on item: FeedItem, kind: ReactionKind, isActive: Bool) async throws {}
    func stories(for viewer: ProfileID) async throws -> [Story] { [] }
    func createStory(userID: ProfileID, imageURL: String) async throws -> Story {
        Story(
            id: StoryID("stub-story"),
            authorProfileID: userID,
            media: MediaReference(id: imageURL, kind: .image, altText: nil),
            expiresAt: Date().addingTimeInterval(ActiveStorySemantics.window),
            createdAt: Date(),
            viewerHasSeen: false
        )
    }
    func deleteStory(id: StoryID) async throws {}
    func reel(id: ReelID) async throws -> ReelLoadResult {
        ReelLoadResult(reel: ProfileClipFixtures.samples(owner: FeedFixtures.viewerID)[0], embeddedTrade: nil)
    }

    func reels(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Reel> {
        CursorPage(items: [], nextCursor: nil)
    }

    func profileReels(for profileID: ProfileID) async throws -> ProfileReelsResult {
        ProfileReelsResult(reels: [], embeddedTrades: [])
    }
    func createReel(_ reel: Reel) async throws -> Reel { reel }
}

private struct FeedStubFeedRepository: FeedRepository {
    func feed(scope: FeedScope, contentFilter: FeedContentFilter, page: PageRequest) async throws -> FeedPageResult {
        FeedPageResult(items: [], nextCursor: nil, embeddedTrades: [])
    }

    func post(id: PostID) async throws -> Post {
        ProfilePostFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func posts(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        CursorPage(items: [], nextCursor: nil)
    }

    func createPost(_ post: Post) async throws -> Post { post }
    func deletePost(id: PostID) async throws {}
    func comments(for postID: PostID, page: PageRequest) async throws -> CursorPage<Comment> {
        CursorPage(items: [], nextCursor: nil)
    }

    func addComment(_ comment: Comment) async throws -> Comment { comment }
    func setReaction(on item: FeedItem, kind: ReactionKind, isActive: Bool) async throws {}
    func stories(for viewer: ProfileID) async throws -> [Story] { [] }
    func createStory(userID: ProfileID, imageURL: String) async throws -> Story {
        Story(
            id: StoryID("stub-story"),
            authorProfileID: userID,
            media: MediaReference(id: imageURL, kind: .image, altText: nil),
            expiresAt: Date().addingTimeInterval(ActiveStorySemantics.window),
            createdAt: Date(),
            viewerHasSeen: false
        )
    }
    func deleteStory(id: StoryID) async throws {}
    func reel(id: ReelID) async throws -> ReelLoadResult {
        ReelLoadResult(reel: ProfileClipFixtures.samples(owner: FeedFixtures.viewerID)[0], embeddedTrade: nil)
    }

    func reels(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Reel> {
        CursorPage(items: [], nextCursor: nil)
    }

    func profileReels(for profileID: ProfileID) async throws -> ProfileReelsResult {
        ProfileReelsResult(reels: [], embeddedTrades: [])
    }
    func createReel(_ reel: Reel) async throws -> Reel { reel }
}

private struct FeedStubTradeRepository: TradeRepository {
    func trade(id: TradeID) async throws -> Trade {
        ProfileTradeFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        ProfileTradeFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }
    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        TradeStatistics(
            tradeCount: 0,
            winCount: 0,
            lossCount: 0,
            totalPnL: Money(amount: 0),
            averagePnL: Money(amount: 0),
            averageRiskReward: nil,
            winRate: 0
        )
    }

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] { [] }
}

/// Counts `profile(id:)` calls so tests can assert the feed never N+1 fetches authors.
private final class FeedCountingProfileRepository: ProfileRepository, @unchecked Sendable {
    private(set) var profileCallCount = 0
    private let base = FeedStubProfileRepository()

    func currentUser() async throws -> User { try await base.currentUser() }

    func profile(id: ProfileID) async throws -> Profile {
        profileCallCount += 1
        return try await base.profile(id: id)
    }

    func profile(username: String) async throws -> Profile { try await base.profile(username: username) }
    func updateProfile(_ profile: Profile) async throws -> Profile { try await base.updateProfile(profile) }
    func stats(for profileID: ProfileID) async throws -> ProfileStats { try await base.stats(for: profileID) }
    func wallPosts(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        try await base.wallPosts(for: profileID, page: page)
    }
    func wallPost(id: PostID) async throws -> Post { try await base.wallPost(id: id) }
    func followState(from viewer: ProfileID, to target: ProfileID) async throws -> FollowState {
        try await base.followState(from: viewer, to: target)
    }
    func follow(from viewer: ProfileID, to target: ProfileID) async throws {
        try await base.follow(from: viewer, to: target)
    }
    func unfollow(from viewer: ProfileID, to target: ProfileID) async throws {
        try await base.unfollow(from: viewer, to: target)
    }
    func followers(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        try await base.followers(of: profileID, page: page)
    }
    func following(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        try await base.following(of: profileID, page: page)
    }
    func creator(for profileID: ProfileID) async throws -> Creator? {
        try await base.creator(for: profileID)
    }
}

private struct FeedStubProfileRepository: ProfileRepository {
    func currentUser() async throws -> User {
        User(id: UserID(FeedFixtures.viewerID.rawValue), email: nil, createdAt: .now)
    }

    func profile(id: ProfileID) async throws -> Profile {
        FollowListFixtures.profile(id: id) ?? Profile(
            id: id,
            userID: UserID(id.rawValue),
            username: id.rawValue,
            displayName: id.rawValue,
            bio: nil,
            avatar: nil,
            traderType: nil,
            tradingStyle: nil,
            primaryMarket: nil,
            startedTradingAt: nil,
            isPrivate: false,
            isCreator: false,
            createdAt: .now
        )
    }

    func profile(username: String) async throws -> Profile {
        try await profile(id: ProfileID(username))
    }

    func updateProfile(_ profile: Profile) async throws -> Profile { profile }

    func stats(for profileID: ProfileID) async throws -> ProfileStats {
        ProfileStats(
            profileID: profileID,
            followerCount: 0,
            followingCount: 0,
            postCount: 0,
            tradeCount: 0,
            publicTradeCount: 0
        )
    }

    func wallPosts(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        CursorPage(items: [], nextCursor: nil)
    }

    func wallPost(id: PostID) async throws -> Post {
        ProfilePostFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func followState(from viewer: ProfileID, to target: ProfileID) async throws -> FollowState { .none }
    func follow(from viewer: ProfileID, to target: ProfileID) async throws {}
    func unfollow(from viewer: ProfileID, to target: ProfileID) async throws {}
    func followers(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func following(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func creator(for profileID: ProfileID) async throws -> Creator? { nil }
}

private struct FeedStubAchievementRepository: AchievementRepository {
    func achievements(
        for profileID: ProfileID,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Achievement> {
        CursorPage(items: [], nextCursor: nil)
    }

    func achievement(id: AchievementID) async throws -> Achievement {
        ProfileAchievementFixtures.samples(owner: FeedFixtures.viewerID)[0]
    }

    func save(_ achievement: Achievement, metadata: JSONValue?) async throws -> Achievement { achievement }

    func withdrawalAchievementLinks(for profileID: ProfileID) async throws -> [WithdrawalAchievementLinkRow] {
        []
    }
}

private struct FeedStubMessageRepository: MessageRepository {
    func conversations(page: PageRequest) async throws -> ConversationListResult {
        ConversationListResult(items: [], nextCursor: nil, embeddedProfiles: [])
    }

    func conversation(id: ConversationID) async throws -> Conversation {
        throw AppError.notImplemented(feature: "conversation")
    }

    func messages(in conversationID: ConversationID, page: PageRequest) async throws -> CursorPage<Message> {
        CursorPage(items: [], nextCursor: nil)
    }

    func send(_ message: Message) async throws -> Message { message }
    func markRead(conversationID: ConversationID) async throws {}
    func markUnread(conversationID: ConversationID) async throws {}
    func createConversation(participantIDs: [ProfileID]) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createConversation")
    }

    func findExistingDirectConversationID(viewerID: ProfileID, recipientID: ProfileID) async throws -> ConversationID? {
        nil
    }

    func usersHaveActiveBlock(viewerID: ProfileID, otherID: ProfileID) async -> Bool { false }

    func createDirectConversation(viewerID: ProfileID, recipient: Profile) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createDirectConversation")
    }

    func createGroupConversation(viewerID: ProfileID, recipients: [Profile], name: String?) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createGroupConversation")
    }

    func deleteConversation(id: ConversationID) async throws {}
    func deleteMessageForEveryone(_ messageID: MessageID, in conversationID: ConversationID) async throws {}
    func setConversationNotificationsEnabled(conversationID: ConversationID, enabled: Bool) async throws {}
    func fetchActiveBlockPeerIDs() async throws -> Set<ProfileID> { [] }
}

private struct FeedStubObjectStorage: ObjectStorageProviding {
    func upload(bucket: String, path: String, data: Data, contentType: String, cacheControl: String?) async throws -> String {
        path
    }

    func download(bucket: String, path: String) async throws -> Data { Data() }
    func delete(bucket: String, path: String) async throws {}
    func publicURL(bucket: String, path: String) -> URL? {
        URL(string: "https://example.com/\(path)")
    }

    func signedURL(bucket: String, path: String, expiresIn: Int) async throws -> URL {
        try await ObjectStorageTestSupport.signedURL(
            bucket: bucket,
            path: path,
            publicURL: publicURL(bucket: bucket, path: path)
        )
    }
}

private struct FeedStubInteractionRepository: InteractionRepository {
    func engagement(for targets: [InteractionTarget]) async throws -> [InteractionTarget: EngagementSnapshot] {
        Dictionary(uniqueKeysWithValues: targets.map { ($0, .empty) })
    }

    func setLiked(_ liked: Bool, on target: InteractionTarget) async throws {}
    func comments(
        for target: InteractionTarget,
        order: CommentSortOrder
    ) async throws -> [InteractionComment] { [] }

    func addComment(
        body: String,
        parentID: CommentID?,
        sharedTradeID: TradeID?,
        on target: InteractionTarget
    ) async throws -> InteractionComment {
        InteractionComment(
            id: CommentID(UUID().uuidString),
            target: target,
            authorProfileID: FeedFixtures.viewerID,
            authorUsername: nil,
            body: body,
            sharedTradeID: sharedTradeID,
            parentCommentID: parentID,
            createdAt: .now,
            isPinned: false
        )
    }

    func deleteComment(id: CommentID, on target: InteractionTarget) async throws {}

    func commentLikeMeta(
        for commentIDs: [CommentID],
        source: CommentLikeSource
    ) async throws -> [CommentID: CommentLikeSnapshot] {
        Dictionary(uniqueKeysWithValues: commentIDs.map { ($0, .empty) })
    }

    func setCommentLiked(
        _ liked: Bool,
        commentID: CommentID,
        source: CommentLikeSource
    ) async throws {}

    func setCommentPinned(
        _ pinned: Bool,
        commentID: CommentID,
        on target: InteractionTarget
    ) async throws {}
}

private final class CountingFailingFeedRPCClient: RPCClient, @unchecked Sendable {
    let message: String
    private let lock = NSLock()
    private var calls = 0

    init(message: String) {
        self.message = message
    }

    var callCount: Int {
        lock.lock()
        defer { lock.unlock() }
        return calls
    }

    func call(functionName: String, parameters: [String: String]) async throws -> Data {
        record()
        throw BackendV2RPCError.transport(message)
    }

    func call(functionName: String, jsonBody: Data) async throws -> Data {
        record()
        throw BackendV2RPCError.transport(message)
    }

    private func record() {
        lock.lock()
        calls += 1
        lock.unlock()
    }
}
