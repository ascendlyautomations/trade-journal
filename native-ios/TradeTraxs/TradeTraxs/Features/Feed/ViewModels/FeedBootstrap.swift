import Foundation

/// Coordinated Feed first-paint / page load, owned exclusively by ``FeedScreenViewModel``.
///
/// Timeline and stories run concurrently. Stories failure never fails the timeline
/// (same product behavior as before; ownership is now explicit).
/// Conforms to ``ScreenBootstrap`` via ``load`` → ``loadInitial``.
@MainActor
enum FeedBootstrap: ScreenBootstrap {
    struct Context {
        var feed: any FeedRepository
        var trades: any TradeRepository
        var profiles: any ProfileRepository
        var achievements: any AchievementRepository
        var session: any SessionProviding
        var detailCache: DetailPresentationCache
        var scope: FeedScope
        var contentFilter: FeedContentFilter = .all
        var cursor: String?
        var limit: Int = 20
    }

    struct PageResult {
        var viewerID: ProfileID?
        var entries: [FeedTimelineEntry]
        var stories: [Story]
        var nextCursor: String?
        var usedDevelopmentFixtures: Bool
    }

    /// ``ScreenBootstrap`` entry, same as ``loadInitial``.
    static func load(_ context: Context) async throws -> PageResult {
        try await loadInitial(context)
    }

    /// Initial bootstrap or pull-to-refresh / scope change (resetting page).
    static func loadInitial(_ context: Context) async throws -> PageResult {
        let viewer = await context.session.currentUserID.map { ProfileID($0.rawValue) }

        if let viewer, viewer == DemoExperienceSupport.profileID {
            DemoGraph.seedFeedCache(context.detailCache, viewerID: viewer)
            if context.scope == .following {
                FeedStoriesCatalogStore.shared.replace(
                    catalog: DemoGraph.stories(viewerID: viewer),
                    viewerID: viewer,
                    isFullCatalog: true
                )
            }
            return PageResult(
                viewerID: viewer,
                entries: DemoGraph.feedEntries(viewerID: viewer),
                stories: context.scope == .following ? DemoGraph.stories(viewerID: viewer) : [],
                nextCursor: nil,
                usedDevelopmentFixtures: true
            )
        }

        if let viewer,
           DemoExperienceSupport.usesLocalBundledSocialData(viewer)
        {
            FeedFixtures.seedDetailCache(context.detailCache, viewerID: viewer)
            if context.scope == .following {
            FeedStoriesCatalogStore.shared.replace(
                catalog: FeedFixtures.stories(viewerID: viewer),
                viewerID: viewer,
                isFullCatalog: true
            )
            }
            return PageResult(
                viewerID: viewer,
                entries: FeedFixtures.timeline(viewerID: viewer),
                stories: context.scope == .following ? FeedFixtures.stories(viewerID: viewer) : [],
                nextCursor: nil,
                usedDevelopmentFixtures: true
            )
        }

        // Concurrent: timeline + stories (Following only). Stories must not block / fail timeline.
        async let timelineTask = loadTimeline(context)
        async let storiesTask = loadStories(viewer: viewer, context: context)

        let timeline = try await timelineTask
        let stories = await storiesTask

        return PageResult(
            viewerID: viewer,
            entries: timeline.entries,
            stories: stories,
            nextCursor: timeline.nextCursor,
            usedDevelopmentFixtures: false
        )
    }

    /// Pagination, timeline only (stories already on screen).
    static func loadMore(_ context: Context) async throws -> PageResult {
        let viewer = await context.session.currentUserID.map { ProfileID($0.rawValue) }
        let timeline = try await loadTimeline(context)
        return PageResult(
            viewerID: viewer,
            entries: timeline.entries,
            stories: [],
            nextCursor: timeline.nextCursor,
            usedDevelopmentFixtures: false
        )
    }

    // MARK: - Timeline

    private struct TimelinePage {
        var entries: [FeedTimelineEntry]
        var nextCursor: String?
    }

    private static func loadTimeline(_ context: Context) async throws -> TimelinePage {
        var page = PageRequest(limit: context.limit)
        page.cursor = context.cursor
        let result = try await context.feed.feed(
            scope: context.scope,
            contentFilter: context.contentFilter,
            page: page
        )
        if !result.embeddedTrades.isEmpty {
            context.detailCache.seed(trades: result.embeddedTrades)
        }
        let hydrated = await hydrate(
            result.items,
            feed: context.feed,
            trades: context.trades,
            profiles: context.profiles,
            achievements: context.achievements,
            detailCache: context.detailCache
        )
        return TimelinePage(
            entries: FeedSupport.sortDescending(hydrated),
            nextCursor: result.nextCursor
        )
    }

    private static func loadStories(viewer: ProfileID?, context: Context) async -> [Story] {
        guard let viewer else { return [] }
        guard context.scope == .following else {
            #if DEBUG
            StoriesLoadProbe.record(stage: "scope", detail: "skipped, global mode")
            #endif
            return []
        }

        do {
            let loaded = try await context.feed.allActiveStories(for: viewer)
            context.detailCache.seed(stories: loaded)
            await hydrateStoryAuthors(
                loaded,
                profiles: context.profiles,
                detailCache: context.detailCache
            )
            FeedStoriesCatalogStore.shared.replace(catalog: loaded, viewerID: viewer, isFullCatalog: true)
            #if DEBUG
            let strip = ActiveStorySemantics.stripStories(from: loaded, viewerID: viewer)
            StoriesLoadProbe.record(stage: "ui", detail: "assigned strip=\(strip.count) catalog=\(loaded.count)")
            #endif
            return loaded
        } catch {
            #if DEBUG
            StoriesLoadProbe.record(stage: "error", detail: String(describing: error))
            #endif
            return []
        }
    }

    private static func hydrateStoryAuthors(
        _ loaded: [Story],
        profiles: any ProfileRepository,
        detailCache: DetailPresentationCache
    ) async {
        let unique = Array(Set(loaded.map(\.authorProfileID)))
        guard !unique.isEmpty else { return }
        for authorID in unique {
            if let fixture = FollowListFixtures.profile(id: authorID) {
                detailCache.seed(fixture)
            }
        }
        _ = try? await SessionProfileStore.shared.profiles(
            ids: unique,
            detailCache: detailCache,
            repository: profiles
        )
    }

    // MARK: - Hydration (unchanged query semantics)

    /// Builds timeline entries from RPC-seeded cache, no network (V2 bootstrap path).
    static func buildEntriesFromSeededItems(
        _ items: [FeedItem],
        detailCache: DetailPresentationCache
    ) -> [FeedTimelineEntry] {
        for item in items {
            seedAuthor(from: item, detailCache: detailCache)
        }
        var result: [FeedTimelineEntry] = []
        result.reserveCapacity(items.count)
        for item in items {
            if let entry = buildEntryFromItemSync(item, detailCache: detailCache) {
                result.append(entry)
            }
        }
        return result
    }

    /// Cache + inline embed stubs only, never awaits network.
    static func buildEntryFromItemSync(
        _ item: FeedItem,
        detailCache: DetailPresentationCache
    ) -> FeedTimelineEntry? {
        switch item.kind {
        case .trade:
            guard let tradeID = item.tradeID,
                  let summary = detailCache.tradeSummary(id: tradeID)
            else { return nil }
            return .trade(item, summary)

        case .post:
            guard let postID = item.postID else { return nil }
            if let cached = detailCache.post(id: postID) {
                return .post(item, Self.postKeepingRoomShare(cached, item: item, detailCache: detailCache))
            }
            if item.caption != nil || item.mediaURL != nil || item.roomShare != nil {
                let post = Self.wallPost(from: item, id: postID)
                detailCache.seed(post)
                return .post(item, post)
            }
            return nil

        case .reel:
            guard let reelID = item.reelID else { return nil }
            if let cached = detailCache.reel(id: reelID) {
                return .clip(item, cached)
            }
            if let media = item.mediaURL?.trimmingCharacters(in: .whitespacesAndNewlines),
               !media.isEmpty
            {
                let reel = Reel(
                    id: reelID,
                    authorProfileID: item.authorProfileID,
                    video: MediaReference(id: media, kind: .video, altText: nil),
                    thumbnail: MediaReference(id: media, kind: .image, altText: nil),
                    caption: item.caption,
                    visibility: .public,
                    linkedTradeID: item.tradeID,
                    durationSeconds: nil,
                    createdAt: item.createdAt
                )
                detailCache.seed(reel)
                return .clip(item, reel)
            }
            return nil

        case .achievement:
            guard let achievementID = item.achievementID else { return nil }
            if let cached = detailCache.achievement(id: achievementID),
               !AchievementHydrationSupport.needsFeedRowHydration(cached)
            {
                return .achievement(item, cached)
            }
            if item.caption != nil || item.mediaURL != nil {
                let image: MediaReference? = {
                    guard let url = item.mediaURL?.trimmingCharacters(in: .whitespacesAndNewlines),
                          !url.isEmpty else { return nil }
                    return ContentImagePresentation.mediaReference(
                        url: url,
                        crop: item.imageCrop
                    )
                }()
                let achievement = Achievement(
                    id: achievementID,
                    ownerProfileID: item.authorProfileID,
                    kind: .milestone,
                    title: item.caption ?? "Achievement",
                    description: nil,
                    tier: .bronze,
                    value: nil,
                    valueText: nil,
                    firm: nil,
                    accountID: nil,
                    image: image,
                    isPublic: true,
                    isFeatured: false,
                    sortOrder: 0,
                    achievedAt: item.createdAt
                )
                // Do not seed cache: background hydration fetches full achievement rows (value_numeric).
                return .achievement(item, achievement)
            }
            return nil

        case .story:
            return nil
        }
    }

    /// Inserts/upgrades hydrated rows without reordering the authoritative feed item list.
    static func mergeHydratedEntries(
        existing: [FeedTimelineEntry],
        hydrated: [FeedTimelineEntry],
        feedItemOrder: [String]
    ) -> [FeedTimelineEntry] {
        var byID = Dictionary(uniqueKeysWithValues: existing.map { ($0.id, $0) })
        for entry in hydrated {
            byID[entry.id] = entry
        }
        guard !feedItemOrder.isEmpty else {
            return FeedSupport.sortDescending(Array(byID.values))
        }
        var ordered: [FeedTimelineEntry] = []
        ordered.reserveCapacity(feedItemOrder.count)
        for id in feedItemOrder {
            if let entry = byID[id] {
                ordered.append(entry)
            }
        }
        return ordered
    }

    /// Preserves server bootstrap row order (v2 rank pages).
    static func entriesInBootstrapOrder(
        _ entries: [FeedTimelineEntry],
        feedItemOrder: [String]
    ) -> [FeedTimelineEntry] {
        guard !feedItemOrder.isEmpty else { return FeedSupport.sortDescending(entries) }
        let byID = Dictionary(uniqueKeysWithValues: entries.map { ($0.id, $0) })
        return feedItemOrder.compactMap { byID[$0] }
    }

    private static func linkedTradeSummarySufficientForClipOverlay(_ summary: TradeSummary) -> Bool {
        guard summary.exitAt != nil else { return false }
        return summary.realizedRr != nil || summary.points != nil
    }

    static func hydrate(
        _ items: [FeedItem],
        feed: any FeedRepository,
        trades: any TradeRepository,
        profiles: any ProfileRepository,
        achievements: any AchievementRepository,
        detailCache: DetailPresentationCache
    ) async -> [FeedTimelineEntry] {
        for item in items {
            seedAuthor(from: item, detailCache: detailCache)
        }

        let tradeIDs = items.compactMap { item -> TradeID? in
            guard item.kind == .trade, let id = item.tradeID else { return nil }
            return detailCache.tradeSummary(id: id) == nil ? id : nil
        }
        let linkedTradeIDs = items.compactMap { item -> TradeID? in
            guard item.kind == .reel, let id = item.tradeID else { return nil }
            return detailCache.tradeSummary(id: id) == nil ? id : nil
        }
        let incompleteLinkedTradeIDs = items.compactMap { item -> TradeID? in
            guard item.kind == .reel, let id = item.tradeID,
                  let summary = detailCache.tradeSummary(id: id)
            else { return nil }
            return linkedTradeSummarySufficientForClipOverlay(summary) ? nil : id
        }
        let missingTradeIDs = Array(Set(tradeIDs + linkedTradeIDs + incompleteLinkedTradeIDs))
        if !missingTradeIDs.isEmpty {
            _ = try? await SessionTradeEntityStore.shared.trades(
                ids: missingTradeIDs,
                detailCache: detailCache,
                repository: trades
            )
        }

        var result: [FeedTimelineEntry] = []
        result.reserveCapacity(items.count)
        for item in items {
            if let entry = await hydrateOne(
                item,
                feed: feed,
                trades: trades,
                profiles: profiles,
                achievements: achievements,
                detailCache: detailCache
            ) {
                result.append(entry)
            }
        }
        return result
    }

    /// Seeds author profiles from feed embeds (list + realtime). Never N+1 `profile(id:)`.
    static func seedAuthor(from item: FeedItem, detailCache: DetailPresentationCache) {
        if let username = item.authorUsername?.trimmingCharacters(in: .whitespacesAndNewlines),
           !username.isEmpty
        {
            let display = item.authorDisplayName?
                .trimmingCharacters(in: .whitespacesAndNewlines)
            let avatarURL = item.authorAvatarURL?
                .trimmingCharacters(in: .whitespacesAndNewlines)
            let existing = detailCache.profile(id: item.authorProfileID)
            detailCache.seed(
                Profile(
                    id: item.authorProfileID,
                    userID: existing?.userID ?? UserID(item.authorProfileID.rawValue),
                    username: username,
                    displayName: (display?.isEmpty == false) ? display! : username,
                    bio: existing?.bio,
                    avatar: {
                        if let avatarURL, !avatarURL.isEmpty {
                            return MediaReference(id: avatarURL, kind: .image, altText: nil)
                        }
                        return existing?.avatar
                    }(),
                    traderType: existing?.traderType,
                    tradingStyle: existing?.tradingStyle,
                    primaryMarket: existing?.primaryMarket,
                    startedTradingAt: existing?.startedTradingAt,
                    isPrivate: existing?.isPrivate ?? false,
                    isCreator: existing?.isCreator ?? false,
                    createdAt: existing?.createdAt ?? item.createdAt
                )
            )
            return
        }
        if detailCache.profile(id: item.authorProfileID) != nil { return }
        if let fixture = FollowListFixtures.profile(id: item.authorProfileID) {
            detailCache.seed(fixture)
        }
    }

    static func hydrateOne(
        _ item: FeedItem,
        feed: any FeedRepository,
        trades: any TradeRepository,
        profiles: any ProfileRepository,
        achievements: any AchievementRepository,
        detailCache: DetailPresentationCache
    ) async -> FeedTimelineEntry? {
        switch item.kind {
        case .trade:
            guard let tradeID = item.tradeID else { return nil }
            if let cached = detailCache.tradeSummary(id: tradeID) {
                return .trade(item, cached)
            }
            if let trade = try? await trades.trade(id: tradeID) {
                let summary = TradeSummaryMapper.summary(fromPartialListTrade: trade)
                detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(fromListTrade: trade))
                return .trade(item, summary)
            }
            return nil

        case .post:
            guard let postID = item.postID else { return nil }
            if let cached = detailCache.post(id: postID) {
                return .post(item, postKeepingRoomShare(cached, item: item, detailCache: detailCache))
            }
            if item.caption != nil || item.mediaURL != nil || item.roomShare != nil {
                let post = wallPost(from: item, id: postID)
                detailCache.seed(post)
                return .post(item, post)
            }
            if let post = try? await profiles.wallPost(id: postID) {
                detailCache.seed(post)
                return .post(item, post)
            }
            return nil

        case .reel:
            guard let reelID = item.reelID else { return nil }
            if let cached = detailCache.reel(id: reelID) {
                return .clip(item, cached)
            }
            if let media = item.mediaURL?.trimmingCharacters(in: .whitespacesAndNewlines),
               !media.isEmpty
            {
                let reel = Reel(
                    id: reelID,
                    authorProfileID: item.authorProfileID,
                    video: MediaReference(id: media, kind: .video, altText: nil),
                    thumbnail: MediaReference(id: media, kind: .image, altText: nil),
                    caption: item.caption,
                    visibility: .public,
                    linkedTradeID: item.tradeID,
                    durationSeconds: nil,
                    createdAt: item.createdAt
                )
                detailCache.seed(reel)
                return .clip(item, reel)
            }
            if let reel = try? await feed.reel(id: reelID) {
                detailCache.seed(reel.reel)
                if let embeddedTrade = reel.embeddedTrade {
                    detailCache.seed(embeddedTrade)
                }
                return .clip(item, reel.reel)
            }
            return nil

        case .achievement:
            guard let achievementID = item.achievementID else { return nil }
            if let cached = detailCache.achievement(id: achievementID),
               !AchievementHydrationSupport.needsFeedRowHydration(cached)
            {
                return .achievement(item, cached)
            }
            if let achievement = try? await achievements.achievement(id: achievementID) {
                detailCache.seed(achievement, achievementPostID: PostID(item.id))
                return .achievement(item, achievement)
            }
            if item.caption != nil || item.mediaURL != nil {
                let image: MediaReference? = {
                    guard let url = item.mediaURL?.trimmingCharacters(in: .whitespacesAndNewlines),
                          !url.isEmpty else { return nil }
                    return ContentImagePresentation.mediaReference(
                        url: url,
                        crop: item.imageCrop
                    )
                }()
                let achievement = Achievement(
                    id: achievementID,
                    ownerProfileID: item.authorProfileID,
                    kind: .milestone,
                    title: item.caption ?? "Achievement",
                    description: nil,
                    tier: .bronze,
                    value: nil,
                    valueText: nil,
                    firm: nil,
                    accountID: nil,
                    image: image,
                    isPublic: true,
                    isFeatured: false,
                    sortOrder: 0,
                    achievedAt: item.createdAt
                )
                return .achievement(item, achievement)
            }
            return nil

        case .story:
            return nil
        }
    }

    private static func wallPost(from item: FeedItem, id: PostID) -> Post {
        let media: [MediaReference] = {
            guard let url = item.mediaURL?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !url.isEmpty else { return [] }
            if let reference = ContentImagePresentation.mediaReference(
                url: url,
                crop: item.imageCrop
            ) {
                return [reference]
            }
            return [MediaReference(id: url, kind: .image, altText: nil)]
        }()
        return Post(
            id: id,
            authorProfileID: item.authorProfileID,
            body: item.caption ?? "",
            media: media,
            visibility: .public,
            linkedTradeID: item.tradeID,
            isPinned: false,
            createdAt: item.createdAt,
            updatedAt: item.createdAt,
            roomShare: item.roomShare
        )
    }

    /// A cached wall post from before room columns were mapped still needs the snapshot on the item.
    private static func postKeepingRoomShare(
        _ cached: Post,
        item: FeedItem,
        detailCache: DetailPresentationCache
    ) -> Post {
        guard cached.roomShare == nil, let share = item.roomShare else { return cached }
        var updated = cached
        updated.roomShare = share
        detailCache.seed(updated)
        return updated
    }
}
