import Foundation
import Observation
import UIKit

/// Resolves session bootstrap onboarding state before the authenticated shell appears.
@Observable
@MainActor
final class ProfileOnboardingGateStore: SessionBootstrapRefreshObserving {
    enum Phase: Equatable, Sendable {
        case idle
        case resolving
        case required(ProfileOnboardingSnapshot)
        case brokerOnboarding
        case planSelection
        case complete
        /// Transient connectivity while authoritative bootstrap is still pending (session preserved).
        case connectivityBlocked(String)
        case failed(String)

        /// Onboarding or the main shell is ready. Creating Account must not cover that screen.
        var presentsAuthenticatedDestination: Bool {
            switch self {
            case .required, .brokerOnboarding, .planSelection, .complete:
                return true
            case .idle, .resolving, .connectivityBlocked, .failed:
                return false
            }
        }
    }

    private(set) var phase: Phase = .idle
    private(set) var snapshot: ProfileOnboardingSnapshot?

    private let profiles: any ProfileRepository
    private let session: any SessionProviding
    private let rpc: (any RPCClient)?
    private let detailCache: DetailPresentationCache?
    private let realtimeHub: RealtimeHub?
    private let profileStore: CurrentUserProfileStore

    private var resolveTask: Task<Void, Never>?
    private var connectivityRetryTask: Task<Void, Never>?
    private var loadGeneration: UInt64 = 0
    /// True until the first successful gate resolve for this authenticated session.
    private var requiresAuthoritativeResolve = true
    /// Cancelled resolves must not leave the root on splash. One automatic retry, then failure UI.
    private var cancelledResolveRetries = 0

    init(
        profiles: any ProfileRepository,
        session: any SessionProviding,
        rpc: (any RPCClient)?,
        detailCache: DetailPresentationCache?,
        realtimeHub: RealtimeHub?,
        profileStore: CurrentUserProfileStore
    ) {
        self.profiles = profiles
        self.session = session
        self.rpc = rpc
        self.detailCache = detailCache
        self.realtimeHub = realtimeHub
        self.profileStore = profileStore
        SessionBootstrapLoader.refreshCommitObserver = self
    }

    var needsOnboarding: Bool {
        switch phase {
        case .required, .brokerOnboarding, .planSelection:
            return true
        default:
            return false
        }
    }

    func reset() {
        resolveTask?.cancel()
        connectivityRetryTask?.cancel()
        resolveTask = nil
        connectivityRetryTask = nil
        phase = .idle
        snapshot = nil
        loadGeneration &+= 1
        requiresAuthoritativeResolve = true
        cancelledResolveRetries = 0
        OAuthProfileOnboardingNameStore.resetAll()
    }

    /// Explore / Demo Mode, skip onboarding gates without touching Supabase auth.
    func markCompleteForDemoExperience() {
        resolveTask?.cancel()
        resolveTask = nil
        phase = .complete
        snapshot = nil
        requiresAuthoritativeResolve = false
    }

    func resolveIfNeeded(forceNetwork: Bool = false) {
        if resolveTask != nil { return }
        if case .complete = phase, !forceNetwork { return }
        if case .connectivityBlocked = phase, !forceNetwork { return }

        let generation: UInt64
        loadGeneration += 1
        generation = loadGeneration
        resolveTask = Task { [weak self] in
            await self?.performResolve(forceNetwork: forceNetwork, generation: generation)
            await MainActor.run {
                guard let self else { return }
                self.resolveTask = nil
                // A cancelled resolve used to stick on `.idle` because the SwiftUI task id
                // does not change. Retry once, then show the existing failure screen.
                if case .idle = self.phase, self.cancelledResolveRetries == 1 {
                    self.resolveIfNeeded(forceNetwork: forceNetwork)
                }
            }
        }
    }

    func markCompleted(
        with profile: Profile,
        snapshot: ProfileOnboardingSnapshot,
        avatarPreview: UIImage? = nil
    ) {
        self.snapshot = snapshot
        OAuthProfileOnboardingNameStore.discard(for: UserID(snapshot.profileID.rawValue))
        var profile = profile
        if let avatarURL = SessionBootstrapStore.normalizedAvatarURL(session: snapshot.avatarURL, viewer: nil),
           profile.avatar?.id != avatarURL {
            profile.avatar = MediaReference(id: avatarURL, kind: .image, altText: nil)
        }
        profileStore.applyBootstrapResult(profile: profile, stats: profileStore.stats)
        if let avatarPreview, let avatarID = profile.avatar?.id {
            profileStore.installLocalAvatar(avatarPreview, avatarID: avatarID)
        }
        SessionBootstrapStore.shared.applyOnboardingCompletion(
            profile: profile,
            snapshot: snapshot
        )
        GettingStartedRefreshCenter.noteProfileOnboardingCompleted()
        BrokerOnboardingPersistence.markPending(snapshot.profileID)
        PostAuthOnboardingProgress.activateFunnel(for: snapshot.profileID)
        phase = .brokerOnboarding
    }

    func markBrokerOnboardingFinished() {
        if let profileID = snapshot?.profileID {
            BrokerOnboardingPersistence.markFinished(profileID)
            PostAuthOnboardingProgress.markBrokerFinished(for: profileID)
            phase = phaseAfterBroker(for: profileID)
        } else {
            phase = .complete
        }
    }

    func markPlanSelectionFinished() {
        guard let profileID = snapshot?.profileID else {
            phase = .complete
            return
        }
        PostAuthOnboardingProgress.markPlanFinished(for: profileID)
        phase = .complete
        NativeIosOnboardingSync.recordPlanAcknowledged(
            userID: profileID.rawValue,
            rpc: rpc
        )
        PostOnboardingWelcomeCoordinator.shared.presentAfterPlanIfNeeded(userID: profileID.rawValue)
    }

    func shouldResumePlanSelection(profileID: ProfileID) -> Bool {
        PostAuthOnboardingPolicy.shouldPresentPlanSelection(
            profileID: profileID,
            accountCreatedAt: profileStore.profile?.createdAt
        )
    }

    private func phaseAfterBroker(for profileID: ProfileID) -> Phase {
        if shouldResumePlanSelection(profileID: profileID) {
            return .planSelection
        }
        return .complete
    }

    /// Re-attempt authoritative bootstrap when connectivity returns (returning users only).
    func noteAppBecameActive() {
        guard case .connectivityBlocked = phase else { return }
        scheduleConnectivityRetry(after: 0.5)
    }

    private func scheduleConnectivityRetry(after delaySeconds: TimeInterval) {
        connectivityRetryTask?.cancel()
        connectivityRetryTask = Task { [weak self] in
            let nanos = UInt64(max(0, delaySeconds) * 1_000_000_000)
            if nanos > 0 {
                try? await Task.sleep(nanoseconds: nanos)
            }
            guard !Task.isCancelled else { return }
            await MainActor.run {
                self?.resolveIfNeeded(forceNetwork: true)
            }
        }
    }

    private func performResolve(forceNetwork: Bool, generation: UInt64) async {
        #if DEBUG
        if requiresAuthoritativeResolve {
            ColdLaunchSummaryProbe.markLaunchStarted()
        }
        #endif
        guard let userID = await session.currentUserID else {
            phase = .failed("Sign in to continue.")
            return
        }

        if await isDevelopmentBypassSession() {
            phase = .complete
            requiresAuthoritativeResolve = false
            return
        }

        let profileID = ProfileID(userID.rawValue)
        let uid = userID.rawValue
        let cacheInspection = SessionWarmStartProbe.inspectSessionDiskCache(viewerID: uid)
        let sessionDiskUsable = BackendV2BootstrapDiskCache.hasRenderableSession(viewerID: uid)
        let cacheWarmPath = !forceNetwork && sessionDiskUsable
        SessionWarmStartProbe.log(cacheInspection, userID: uid, forceNetwork: forceNetwork)
        if cacheWarmPath {
            SessionWarmStartProbe.warmStartTrace("cacheValidated")
            _ = applyPhaseFromSessionDiskCache(profileID: profileID, uid: uid)
        }

        if forceNetwork, case .connectivityBlocked = phase {
            phase = .resolving
        }

        if !cacheWarmPath {
            await SessionNetworkGate.shared.awaitReady()
            phase = .resolving
        }

        do {
            let onboardingSnapshot: ProfileOnboardingSnapshot
            let profile: Profile
            var sessionBootstrapPath: BackendV2BootstrapPath?
            var sessionBootstrapRpcCount = 0

            if BackendV2FeatureFlags.isEnabled(.session), let rpc {
                if cacheWarmPath {
                    SessionWarmStartProbe.warmStartTrace("cacheApplyStarted")
                }
                let result = try await SessionBootstrapLoader.load(
                    viewerID: profileID,
                    rpc: rpc,
                    profiles: profiles,
                    detailCache: detailCache,
                    forceNetwork: forceNetwork,
                    loadGeneration: generation,
                    currentGeneration: { [weak self] in self?.loadGeneration ?? generation }
                )
                profile = result.profile
                onboardingSnapshot = result.onboardingSnapshot
                sessionBootstrapPath = result.path
                sessionBootstrapRpcCount = result.rpcRequestCount
                profileStore.applyBootstrapResult(profile: profile, stats: result.stats)

                if result.rpcRequestCount == 0 {
                    SessionWarmStartProbe.warmStartTrace("cacheApplyCompleted")
                    SessionWarmStartProbe.warmStartTrace("shellReleaseStarted")
                    SessionWarmStartProbe.logShellRenderedFromCache(true, userID: uid)
                    SessionWarmStartProbe.warmStartTrace("shellReleased")
                    #if DEBUG
                    ColdLaunchSummaryProbe.markLaunchSource("disk")
                    ColdLaunchSummaryProbe.markAuthenticatedShell()
                    #endif
                } else {
                    #if DEBUG
                    ColdLaunchSummaryProbe.markLaunchSource("network")
                    #endif
                }
            } else {
                onboardingSnapshot = try await profiles.onboardingSnapshot(
                    for: profileID,
                    authoritative: forceNetwork
                )
                profile = try await profiles.profile(id: profileID)
                let stats = try await profiles.stats(for: profileID)
                profileStore.applyBootstrapResult(profile: profile, stats: stats)
            }

            guard generation == loadGeneration, !Task.isCancelled else {
                if generation == loadGeneration {
                    abandonCancelledResolve()
                }
                return
            }

            snapshot = onboardingSnapshot
            cancelledResolveRetries = 0
            if sessionBootstrapPath == .cache_display_only {
                requiresAuthoritativeResolve = true
            } else if sessionBootstrapRpcCount > 0 || forceNetwork {
                requiresAuthoritativeResolve = false
            } else {
                requiresAuthoritativeResolve = false
            }
            if ProfileOnboardingPolicy.profileNeedsOnboarding(onboardingSnapshot) {
                phase = .required(onboardingSnapshot)
            } else {
                phase = brokerOnboardingPhase(for: profileID)
            }
            if let session = SessionBootstrapStore.shared.last?.data.session_profile {
                await NativeIosOnboardingSync.reconcile(session: session, rpc: rpc)
            }
            _ = profile
        } catch is CancellationError {
            if generation == loadGeneration {
                abandonCancelledResolve()
            }
        } catch {
            let message = UserFacingError.message(for: error)
            if requiresAuthoritativeResolve,
               ProfileOnboardingErrorMapping.isTransientConnectivityFailure(error)
            {
                switch phase {
                case .complete, .required, .brokerOnboarding, .planSelection:
                    scheduleConnectivityRetry(after: 8)
                default:
                    phase = .connectivityBlocked(message)
                    scheduleConnectivityRetry(after: 8)
                }
            } else if case .complete = phase, sessionDiskUsable {
                scheduleConnectivityRetry(after: 8)
            } else {
                phase = .failed(message)
            }
        }
    }

    @discardableResult
    private func applyPhaseFromSessionDiskCache(profileID: ProfileID, uid: String) -> Bool {
        guard let cached = BackendV2BootstrapDiskCache.loadSession(viewerID: uid) else { return false }
        do {
            var cachedBootstrap = cached.bootstrap
            SessionBootstrapStore.shared.reconcileAdoptedAvatar(
                &cachedBootstrap,
                serverAuthoritative: false
            )
            let applied = try SessionBootstrapApplier.mapApplied(cachedBootstrap, expectedViewerID: uid)
            snapshot = applied.onboardingSnapshot
            let stats = profileStore.stats?.profileID == applied.profile.id
                ? (profileStore.stats ?? applied.stats)
                : applied.stats
            profileStore.applyBootstrapResult(profile: applied.profile, stats: stats)
            if ProfileOnboardingPolicy.profileNeedsOnboarding(applied.onboardingSnapshot) {
                phase = .required(applied.onboardingSnapshot)
            } else {
                phase = brokerOnboardingPhase(for: profileID)
                if cached.freshness == .displayOnly {
                    requiresAuthoritativeResolve = true
                }
            }
            NativeIosOnboardingSync.mergeSessionProfileLocally(cachedBootstrap.data.session_profile)
            return true
        } catch {
            return false
        }
    }

    func sessionBootstrapDidCommitNetworkRefresh(_ result: SessionBootstrapLoadResult) async {
        profileStore.applyBootstrapResult(profile: result.profile, stats: result.stats)
        snapshot = result.onboardingSnapshot
        if let session = SessionBootstrapStore.shared.last?.data.session_profile {
            await NativeIosOnboardingSync.reconcile(session: session, rpc: rpc)
        }
        if ProfileOnboardingPolicy.profileNeedsOnboarding(result.onboardingSnapshot) {
            if case .complete = phase {
                phase = .required(result.onboardingSnapshot)
            }
        } else if case .required = phase {
            if let profileID = snapshot?.profileID {
                phase = brokerOnboardingPhase(for: profileID)
            } else {
                phase = .complete
            }
        }
    }

    private func abandonCancelledResolve() {
        switch phase {
        case .complete, .required, .brokerOnboarding, .planSelection, .connectivityBlocked, .failed:
            return
        case .idle, .resolving:
            break
        }
        cancelledResolveRetries += 1
        if cancelledResolveRetries <= 1 {
            phase = .idle
        } else {
            phase = .failed("Couldn't finish opening TradeTraxs.")
        }
    }

    private func brokerOnboardingPhase(for profileID: ProfileID) -> Phase {
        switch BrokerOnboardingPersistence.status(for: profileID) {
        case .pending:
            return .brokerOnboarding
        case .finished:
            return phaseAfterBroker(for: profileID)
        case .unknown:
            BrokerOnboardingPersistence.grandfatherExistingProfileIfNeeded(profileID)
            return .complete
        }
    }

    private func isDevelopmentBypassSession() async -> Bool {
        guard let userID = await session.currentUserID else { return false }
        return userID.rawValue.hasPrefix("dev.")
    }

}
