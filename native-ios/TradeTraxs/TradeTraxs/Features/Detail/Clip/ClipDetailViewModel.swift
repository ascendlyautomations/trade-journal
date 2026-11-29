import AVFoundation
import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
final class ClipDetailViewModel {
    enum Phase: Equatable {
        case loading
        case loaded
        case failed(DetailLoadFailurePresentation)
    }

    private(set) var phase: Phase = .loading
    private(set) var reel: Reel?
    private(set) var author: Profile?
    private(set) var authorAvatar: Image?
    private(set) var isOwner = false
    private(set) var isDeleting = false
    private(set) var deleteErrorMessage: String?
    /// Resolved from network embed / authoritative owner cache, never stale list seed alone.
    private(set) var resolvedLinkedTrade: Trade?
    private(set) var player: AVPlayer?
    private(set) var videoPresentation: VideoPresentationInfo?
    private(set) var didReachEnd = false

    let reelID: ReelID

    private let feed: any FeedRepository
    private let trades: any TradeRepository
    private let profiles: any ProfileRepository
    private let session: any SessionProviding
    private let storage: any ObjectStorageProviding
    private let imagePipeline: any ImagePipeline
    private let cache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator
    private var loadTask: Task<Void, Never>?
    private var loadGeneration: UInt64 = 0
    private var endObserver: NSObjectProtocol?
    private var consumptionTimeObserverToken: (player: AVPlayer, token: Any)?
    private var playerConfigurationGeneration: UInt64 = 0

    init(
        reelID: ReelID,
        feed: any FeedRepository,
        trades: any TradeRepository,
        profiles: any ProfileRepository,
        session: any SessionProviding,
        storage: any ObjectStorageProviding,
        imagePipeline: any ImagePipeline,
        cache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator
    ) {
        self.reelID = reelID
        self.feed = feed
        self.trades = trades
        self.profiles = profiles
        self.session = session
        self.storage = storage
        self.imagePipeline = imagePipeline
        self.cache = cache
        self.navigationCoordinator = navigationCoordinator
    }

    var authorDisplayName: String { DetailAuthorPresentation.displayName(for: author) }
    var authorUsername: String { DetailAuthorPresentation.username(for: author) }
    var authorInitials: String { DetailAuthorPresentation.initials(for: author) }

    func tearDown() {
        loadGeneration &+= 1
        loadTask?.cancel()
        loadTask = nil
        playerConfigurationGeneration &+= 1
        if let endObserver {
            NotificationCenter.default.removeObserver(endObserver)
            self.endObserver = nil
        }
        if let consumptionTimeObserverToken {
            consumptionTimeObserverToken.player.removeTimeObserver(consumptionTimeObserverToken.token)
            self.consumptionTimeObserverToken = nil
        }
        if let player {
            player.pause()
            ClipShortFormPlayerFactory.stopNetworkLoading(player)
            self.player = nil
        }
    }

    private var suspendedPlayback = false

    func suspendPlayback(reason: String) {
        guard let player else { return }
        suspendedPlayback = true
        player.pause()
        FeedVideoAudioSession.applyMute(true, to: player)
        ClipShortFormPlayerFactory.stopNetworkLoading(player)
        #if DEBUG
        print("[VIDEO_PLAYBACK] owner=clipDetail action=stop reason=\(reason)")
        #endif
    }

    /// Background and tab changes mute the player. Restore sound, and continue
    /// only when the clip had not already finished.
    func resumePlaybackAfterBackground() {
        guard suspendedPlayback, let player else { return }
        suspendedPlayback = false
        FeedVideoAudioSession.applyMute(false, to: player)
        guard !didReachEnd else { return }
        player.playImmediately(atRate: 1)
    }

    func loadIfNeeded() {
        guard loadTask == nil, phase != .loaded || reel == nil else { return }
        loadTask = Task { await performLoad() }
    }

    func refresh() async {
        loadTask?.cancel()
        await performLoad(forceNetwork: true)
    }

    func replay() {
        guard let player else { return }
        ExperienceHaptics.play(.selection)
        suspendedPlayback = false
        didReachEnd = false
        FeedVideoAudioSession.applyMute(false, to: player)
        player.seek(to: .zero)
        player.playImmediately(atRate: 1)
    }

    func clearDeleteError() {
        deleteErrorMessage = nil
    }

    func deleteReel() async -> Bool {
        guard isOwner, !isDeleting else { return false }
        isDeleting = true
        deleteErrorMessage = nil
        defer { isDeleting = false }
        do {
            if let viewer = await session.currentUserID,
               viewer.rawValue.hasPrefix("dev.")
            {
                // Local development, mutate caches only.
            } else {
                try await feed.deleteReel(id: reelID)
            }
            tearDown()
            cache.removeReel(id: reelID)
            OwnerProfileOptimisticStore.shared.noteReelDeleted(id: reelID)
            ExperienceHaptics.play(.success)
            navigationCoordinator.pop()
            return true
        } catch {
            deleteErrorMessage = ProfileSectionSupport.message(for: error)
            ExperienceHaptics.play(.warning)
            return false
        }
    }

    func handleJournalMutation() {
        guard let reel else { return }
        switch TradeJournalMutationStore.shared.latest {
        case .deleted(let id, _) where reel.linkedTradeID == id:
            resolvedLinkedTrade = nil
            self.reel = LinkedReelTradeVisibility.reconcileOrphanedReelLink(
                reel: reel,
                cache: cache,
                serverTradeLinkRemoved: true
            )
        case .updated(let trade) where reel.linkedTradeID == trade.id:
            Task { await refresh() }
        default:
            break
        }
    }

    private func performLoad(forceNetwork: Bool = false, bumpGeneration: Bool = true) async {
        if bumpGeneration {
            loadGeneration &+= 1
        }
        let generation = loadGeneration

        if !forceNetwork, let seed = cache.reel(id: reelID) {
            await apply(seed, embeddedTrade: nil, generation: generation)
            guard generation == loadGeneration, !Task.isCancelled else {
                loadTask = nil
                return
            }
            if seed.linkedTradeID != nil, resolvedLinkedTrade == nil {
                await performLoad(forceNetwork: true, bumpGeneration: false)
                return
            }
            loadTask = nil
            return
        }

        if reel == nil {
            phase = .loading
        }

        do {
            let result = try await feed.reel(id: reelID)
            guard generation == loadGeneration, !Task.isCancelled else { return }
            cache.seed(result.reel)
            if let embeddedTrade = result.embeddedTrade {
                cache.seed(embeddedTrade)
            }
            await apply(result.reel, embeddedTrade: result.embeddedTrade, generation: generation)
        } catch {
            guard generation == loadGeneration, !Task.isCancelled else { return }
            if reel == nil {
                phase = .failed(
                    DetailLoadFailureSupport.presentation(for: error, content: .clip)
                )
            }
        }
        loadTask = nil
    }

    private func apply(_ loaded: Reel, embeddedTrade: Trade?, generation: UInt64) async {
        let userID = await session.currentUserID
        let viewerProfile = userID.map { ProfileID($0.rawValue) }
        let reconciled = LinkedReelTradeVisibility.reconcileOrphanedReelLink(
            reel: loaded,
            cache: cache,
            serverTradeLinkRemoved: loaded.linkedTradeID == nil
        )
        if reconciled.id == loaded.id {
            cache.seed(reconciled)
        }

        guard generation == loadGeneration, !Task.isCancelled else { return }

        resolvedLinkedTrade = await LinkedClipTradeHydration.resolveLinkedTradeForClipDetail(
            reel: reconciled,
            embeddedTrade: embeddedTrade,
            cache: cache,
            repository: trades,
            viewerID: viewerProfile
        )
        reel = reconciled
        phase = .loaded
        isOwner = userID?.rawValue == loaded.authorProfileID.rawValue
        if let cached = cache.profile(id: loaded.authorProfileID) {
            author = cached
        } else {
            author = try? await SessionProfileStore.shared.profiles(
                ids: [loaded.authorProfileID],
                detailCache: cache,
                repository: profiles
            ).first
        }
        guard generation == loadGeneration, !Task.isCancelled else { return }
        authorAvatar = await DetailAuthorPresentation.loadAvatar(
            for: author,
            imagePipeline: imagePipeline
        )
        guard generation == loadGeneration, !Task.isCancelled else { return }
        configurePlayer(for: reconciled)
    }

    private func configurePlayer(for reel: Reel) {
        guard let url = MediaURLResolver.url(
            for: reel.video,
            bucket: .reels,
            storage: storage
        ) else {
            return
        }

        if let endObserver {
            NotificationCenter.default.removeObserver(endObserver)
            self.endObserver = nil
        }
        if let consumptionTimeObserverToken {
            consumptionTimeObserverToken.player.removeTimeObserver(consumptionTimeObserverToken.token)
            self.consumptionTimeObserverToken = nil
        }
        if let player {
            player.pause()
            ClipShortFormPlayerFactory.stopNetworkLoading(player)
            self.player = nil
        }

        playerConfigurationGeneration &+= 1
        let configurationGeneration = playerConfigurationGeneration

        Task { @MainActor [weak self] in
            guard let self else { return }
            let resolved = await ClipVideoDeliveryService.shared.playbackURL(
                remoteURL: url,
                clipID: reel.id.rawValue,
                role: .detail
            )
            ClipVideoDeliveryTelemetry.record(.clipStart)
            let bufferSeconds = ClipPlaybackBufferConfiguration.make(
                for: ClipPlaybackLiveNetworkPosture().currentPosture()
            ).activeForwardBufferSeconds
            let built = ClipShortFormPlayerFactory.makePlayer(
                url: resolved.url,
                forwardBufferSeconds: bufferSeconds
            )
            guard self.playerConfigurationGeneration == configurationGeneration else {
                ClipShortFormPlayerFactory.stopNetworkLoading(built.player)
                return
            }
            let item = built.item
            let newPlayer = built.player
            self.player = newPlayer
            self.didReachEnd = false
            #if DEBUG
            MediaEgressTracker.installVideoAccessLog(
                on: item,
                mediaID: reel.id.rawValue,
                surface: "detail"
            )
            #endif

            self.endObserver = NotificationCenter.default.addObserver(
                forName: .AVPlayerItemDidPlayToEndTime,
                object: item,
                queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.didReachEnd = true
                    ClipVideoDeliveryTelemetry.record(.clipCompletedView)
                }
            }

            let interval = CMTime(seconds: 0.5, preferredTimescale: 600)
            let duration = reel.durationSeconds.map(Double.init)
            let consumptionToken = newPlayer.addPeriodicTimeObserver(forInterval: interval, queue: .main) { time in
                let watched = max(0, time.seconds)
                Task {
                    await ClipVideoDeliveryService.shared.updateConsumption(
                        clipID: reel.id.rawValue,
                        remoteURL: url,
                        watchedSeconds: watched,
                        durationSeconds: duration
                    )
                }
            }
            self.consumptionTimeObserverToken = (newPlayer, consumptionToken)

            FeedVideoAudioSession.applyMute(false, to: newPlayer)
            newPlayer.playImmediately(atRate: 1)
            #if DEBUG
            print("[VIDEO_PLAYBACK] owner=clipDetail action=play")
            #endif

            if let info = await VideoPresentationInfo.load(url: resolved.url) {
                self.videoPresentation = info
                VideoPresentationProbe.log(
                    surface: .clipsPager,
                    info: info
                )
            }
        }
    }
}
