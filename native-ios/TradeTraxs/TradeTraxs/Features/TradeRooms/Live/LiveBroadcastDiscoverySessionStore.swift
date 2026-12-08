import Foundation
import Observation

/// Session-scoped discoverable live broadcasts (`GET /api/explore/live-traders`), shared by Feed, Explore, and Profile.
@MainActor
@Observable
final class LiveBroadcastDiscoverySessionStore {
    static let shared = LiveBroadcastDiscoverySessionStore()

    private(set) var items: [ExploreLiveTraderNow] = []
    private(set) var isLoading = false
    private(set) var lastError: String?

    private var explore: (any ExploreRepository)?
    private var loadGeneration: UInt64 = 0
    private var sessionEpoch: UInt64 = 0
    private var lastSuccessfulFetch: Date?
    private var boundViewerID: ProfileID?

    private var discoveryPresenceCount = 0
    private var isApplicationActive = true
    private var periodicRefreshTask: Task<Void, Never>?
    private var debouncedRefreshTask: Task<Void, Never>?

    private let fetchLimit = 24
    /// Ad-hoc `refreshIfStale` cadence (tab switch, foreground, etc.).
    private let minRefreshInterval: TimeInterval = 45
    /// Single shared poll while a discovery surface is visible and the app is active.
    private let periodicRefreshInterval: TimeInterval = 30

    private init() {}

    func configure(explore: any ExploreRepository) {
        self.explore = explore
        reconcilePeriodicRefresh()
    }

    /// Drops viewer-scoped discovery rows and in-flight work. Keeps ``explore`` so fetches work after account changes.
    func invalidate() {
        sessionEpoch &+= 1
        loadGeneration &+= 1
        debouncedRefreshTask?.cancel()
        debouncedRefreshTask = nil
        stopPeriodicRefresh()
        discoveryPresenceCount = 0
        items = []
        isLoading = false
        lastError = nil
        lastSuccessfulFetch = nil
        boundViewerID = nil
    }

    /// Call when Feed tab, Explore, or Profile header becomes visible to the user.
    func beginDiscoveryPresence() {
        discoveryPresenceCount += 1
        reconcilePeriodicRefresh()
        refreshIfStale(force: false)
    }

    /// Pair with ``beginDiscoveryPresence()`` when the surface hides.
    func endDiscoveryPresence() {
        discoveryPresenceCount = max(0, discoveryPresenceCount - 1)
        reconcilePeriodicRefresh()
    }

    func noteApplicationActive(_ active: Bool) {
        isApplicationActive = active
        if !active {
            stopPeriodicRefresh()
            return
        }
        reconcilePeriodicRefresh()
        if discoveryPresenceCount > 0 {
            refreshIfStale(force: true)
        }
    }

    /// Debounced authoritative list refresh (e.g. from per-room `room_live_broadcasts` signals).
    func scheduleDebouncedAuthoritativeRefresh() {
        debouncedRefreshTask?.cancel()
        debouncedRefreshTask = Task {
            try? await Task.sleep(nanoseconds: BroadcastSessionSyncPolicy.realtimeEventDebounceNanoseconds)
            guard !Task.isCancelled else { return }
            await refresh(force: true)
        }
    }

    func liveTrader(for profileID: ProfileID) -> ExploreLiveTraderNow? {
        items.first { $0.broadcasterProfileID == profileID }
    }

    func globalDiscoverableItems() -> [ExploreLiveTraderNow] {
        dedupedByBroadcaster(FeedBlockedAuthorsFilter.shared.filterLiveTraders(items))
    }

    func followingDiscoverableItems(followingIDs: Set<ProfileID>, viewerID: ProfileID?) -> [ExploreLiveTraderNow] {
        guard let viewerID else { return [] }
        let blocked = FeedBlockedAuthorsFilter.shared
        return dedupedByBroadcaster(
            items.filter {
                $0.broadcasterProfileID != viewerID
                    && followingIDs.contains($0.broadcasterProfileID)
                    && !blocked.contains($0.broadcasterProfileID)
            }
        )
    }

    /// Shared Feed carousel (Global + Following): public discoverable lives from ``GET /api/explore/live-traders``.
    ///
    /// **Joined-room limitation:** The production endpoint only returns **public** broadcasts from non-private rooms.
    /// Member-only / preparing visibility streams are not returned; client membership cannot surface broadcasts the BFF omits.
    /// Joined rooms affect ordering (member-room lives first), not eligibility beyond the public list.
    func feedCarouselDiscoverableItems(
        joinedRoomIDs: Set<RoomID>,
        viewerID: ProfileID?
    ) -> [ExploreLiveTraderNow] {
        let blocked = FeedBlockedAuthorsFilter.shared
        var eligible = dedupedByBroadcaster(
            items.filter {
                !blocked.contains($0.broadcasterProfileID)
                    && $0.broadcasterProfileID != viewerID
            }
        )
        guard !joinedRoomIDs.isEmpty else { return eligible }
        let joined = eligible.filter { joinedRoomIDs.contains($0.roomID) }
        let remainder = eligible.filter { !joinedRoomIDs.contains($0.roomID) }
        eligible = joined + remainder
        return eligible
    }

    func refreshIfStale(viewerID: ProfileID? = nil, force: Bool = false) {
        Task {
            await refresh(viewerID: viewerID, force: force)
        }
    }

    func refresh(viewerID: ProfileID? = nil, force: Bool = false) async {
        if let userID = viewerID {
            boundViewerID = userID
        }
        if !force,
           let lastSuccessfulFetch,
           Date().timeIntervalSince(lastSuccessfulFetch) < minRefreshInterval,
           !items.isEmpty
        {
            return
        }
        if isLoading, !force { return }
        loadGeneration &+= 1
        let generation = loadGeneration
        await load(generation: generation)
    }

    private func reconcilePeriodicRefresh() {
        let shouldRun = discoveryPresenceCount > 0
            && isApplicationActive
            && explore != nil
        if shouldRun {
            startPeriodicRefreshIfNeeded()
        } else {
            stopPeriodicRefresh()
        }
    }

    private func startPeriodicRefreshIfNeeded() {
        guard periodicRefreshTask == nil else { return }
        periodicRefreshTask = Task {
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: UInt64(periodicRefreshInterval * 1_000_000_000))
                guard !Task.isCancelled else { return }
                guard discoveryPresenceCount > 0, isApplicationActive else { continue }
                await refresh(force: true)
            }
        }
    }

    private func stopPeriodicRefresh() {
        periodicRefreshTask?.cancel()
        periodicRefreshTask = nil
    }

    private func load(generation: UInt64) async {
        guard let explore else { return }
        let epochAtStart = sessionEpoch
        let viewerAtStart = boundViewerID
        isLoading = true
        defer {
            isLoading = false
        }
        do {
            let fetched = try await explore.liveTradersNow(limit: fetchLimit)
            guard appliesLoadedSnapshot(
                generation: generation,
                epochAtStart: epochAtStart,
                viewerAtStart: viewerAtStart
            ) else { return }
            items = dedupedByBroadcaster(fetched)
            lastSuccessfulFetch = Date()
            lastError = nil
        } catch {
            guard appliesLoadedSnapshot(
                generation: generation,
                epochAtStart: epochAtStart,
                viewerAtStart: viewerAtStart
            ) else { return }
            guard !shouldSuppressError(error) else { return }
            lastError = Self.userFacingMessage(for: error)
        }
    }

    private static func userFacingMessage(for error: Error) -> String {
        if case AppError.transport(let network) = error {
            switch network {
            case .unauthorized:
                return "Sign in to see who is live."
            case .forbidden:
                return "Couldn't load live traders."
            case .server(_, let message):
                if let message, !message.isEmpty { return message }
                return "Couldn't load live traders."
            default:
                break
            }
        }
        return "Couldn't load live traders."
    }

    private func appliesLoadedSnapshot(
        generation: UInt64,
        epochAtStart: UInt64,
        viewerAtStart: ProfileID?
    ) -> Bool {
        guard generation == loadGeneration else { return false }
        guard epochAtStart == sessionEpoch else { return false }
        guard !Task.isCancelled else { return false }
        if viewerAtStart != boundViewerID { return false }
        return true
    }

    private func dedupedByBroadcaster(_ rows: [ExploreLiveTraderNow]) -> [ExploreLiveTraderNow] {
        var seen = Set<ProfileID>()
        var output: [ExploreLiveTraderNow] = []
        for row in rows {
            guard seen.insert(row.broadcasterProfileID).inserted else { continue }
            output.append(row)
        }
        return output
    }

    private func shouldSuppressError(_ error: Error) -> Bool {
        if Task.isCancelled { return true }
        if error is CancellationError { return true }
        if case AppError.cancelled = error { return true }
        if case AppError.transport(let network) = error, network == .cancelled { return true }
        if let network = error as? NetworkError, network == .cancelled { return true }
        return false
    }
}