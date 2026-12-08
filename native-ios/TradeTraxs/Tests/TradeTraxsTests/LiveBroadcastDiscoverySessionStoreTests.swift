import XCTest
@testable import TradeTraxs

@MainActor
final class LiveBroadcastDiscoverySessionStoreTests: XCTestCase {
    private let viewer = ProfileID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    private let followed = ProfileID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
    private let other = ProfileID("cccccccc-cccc-cccc-cccc-cccccccccccc")

    override func setUp() {
        super.setUp()
        LiveBroadcastDiscoverySessionStore.shared.invalidate()
        FeedBlockedAuthorsFilter.shared.clear()
    }

    override func tearDown() {
        LiveBroadcastDiscoverySessionStore.shared.invalidate()
        FeedBlockedAuthorsFilter.shared.clear()
        super.tearDown()
    }

    func testFollowingFilterRespectsFollowGraphAndBlocks() async {
        let store = LiveBroadcastDiscoverySessionStore.shared
        store.configure(explore: StubExploreRepository(live: sampleRows()))
        await awaitRefresh(store)

        FeedBlockedAuthorsFilter.shared.noteBlock(peerID: followed)

        let following = store.followingDiscoverableItems(
            followingIDs: [followed, other],
            viewerID: viewer
        )
        XCTAssertEqual(following.map(\.broadcasterProfileID), [other])
    }

    func testGlobalItemsDedupesByBroadcaster() async {
        let store = LiveBroadcastDiscoverySessionStore.shared
        store.configure(explore: StubExploreRepository(live: sampleRowsWithDuplicateBroadcaster()))
        await awaitRefresh(store)

        let ids = store.globalDiscoverableItems().map(\.broadcasterProfileID)
        XCTAssertEqual(Set(ids).count, ids.count)
    }

    private func sampleRows() -> [ExploreLiveTraderNow] {
        [
            makeRow(profile: followed, session: "live-1", room: "room-1"),
            makeRow(profile: other, session: "live-2", room: "room-2"),
        ]
    }

    private func sampleRowsWithDuplicateBroadcaster() -> [ExploreLiveTraderNow] {
        [
            makeRow(profile: followed, session: "live-1", room: "room-1"),
            makeRow(profile: followed, session: "live-1-dup", room: "room-1b"),
        ]
    }

    private func makeRow(profile: ProfileID, session: String, room: String) -> ExploreLiveTraderNow {
        ExploreLiveTraderNow(
            broadcastSessionId: session,
            roomID: RoomID(room),
            roomSlug: nil,
            roomName: "Room",
            broadcasterProfileID: profile,
            broadcasterDisplayName: nil,
            broadcasterUsername: nil,
            broadcasterAvatarURL: nil,
            viewerCount: nil,
            startedAt: "2026-01-01T00:00:00Z",
            videoSource: "obs",
            streamTitle: nil
        )
    }

    private func awaitRefresh(_ store: LiveBroadcastDiscoverySessionStore) async {
        await store.refresh(viewerID: viewer, force: true)
    }
}

private struct StubExploreRepository: ExploreRepository {
    let live: [ExploreLiveTraderNow]

    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] { [] }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = (suggestedCursor, popularCursor, category)
        return TradeRoomsFixtures.homeBootstrap(scope: scope)
    }

    func liveTradersNow(limit: Int) async throws -> [ExploreLiveTraderNow] {
        _ = limit
        return live
    }
}