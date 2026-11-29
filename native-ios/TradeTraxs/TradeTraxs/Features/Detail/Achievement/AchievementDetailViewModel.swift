import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
final class AchievementDetailViewModel {
    enum Phase: Equatable {
        case loading
        case loaded
        case failed(DetailLoadFailurePresentation)
    }

    private(set) var phase: Phase = .loading
    private(set) var achievement: Achievement?
    private(set) var author: Profile?
    private(set) var authorAvatar: Image?
    private(set) var isOwner = false
    private(set) var isDeleting = false
    private(set) var deleteErrorMessage: String?
    private(set) var hydratedPostPublishedAt: Date?

    let achievementID: AchievementID

    private let achievements: any AchievementRepository
    private let profiles: any ProfileRepository
    private let session: any SessionProviding
    private let imagePipeline: any ImagePipeline
    private let cache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator
    private var loadTask: Task<Void, Never>?

    init(
        achievementID: AchievementID,
        achievements: any AchievementRepository,
        profiles: any ProfileRepository,
        session: any SessionProviding,
        imagePipeline: any ImagePipeline,
        cache: DetailPresentationCache,
        navigationCoordinator: NavigationCoordinator
    ) {
        self.achievementID = achievementID
        self.achievements = achievements
        self.profiles = profiles
        self.session = session
        self.imagePipeline = imagePipeline
        self.cache = cache
        self.navigationCoordinator = navigationCoordinator
    }

    var authorDisplayName: String { DetailAuthorPresentation.displayName(for: author) }
    var authorUsername: String { DetailAuthorPresentation.username(for: author) }
    var authorInitials: String { DetailAuthorPresentation.initials(for: author) }

    /// Feed-parity author subline (`@username · 1d`), `achievement_posts.created_at` only.
    var feedPostPublishedAt: Date? {
        if let achievement {
            if let date = cache.feedPostPublishedAt(forAchievement: achievement.id) {
                return date
            }
        }
        if let date = cache.feedPostPublishedAt(forAchievement: achievementID) {
            return date
        }
        return hydratedPostPublishedAt
    }

    func loadIfNeeded() {
        guard loadTask == nil, phase != .loaded || achievement == nil else { return }
        loadTask = Task { await performLoad() }
    }

    func refresh() async {
        loadTask?.cancel()
        await performLoad(forceNetwork: true)
    }

    func clearDeleteError() {
        deleteErrorMessage = nil
    }

    func deleteAchievement() async -> Bool {
        guard isOwner, !isDeleting, let achievement else { return false }
        isDeleting = true
        deleteErrorMessage = nil
        defer { isDeleting = false }
        do {
            try await OwnerAchievementDeletionService.deleteOwnedAchievement(
                achievementID: achievement.id,
                owner: achievement.ownerProfileID,
                previous: achievement,
                achievements: achievements,
                session: session,
                detailCache: cache
            )
            ExperienceHaptics.play(.success)
            navigationCoordinator.pop()
            return true
        } catch {
            deleteErrorMessage = ProfileSectionSupport.message(for: error)
            ExperienceHaptics.play(.warning)
            return false
        }
    }

    func openAuthor() {
        guard let profileID = achievement?.ownerProfileID else { return }
        navigationCoordinator.pushOtherProfile(profileID)
    }

    private func performLoad(forceNetwork: Bool = false) async {
        if !forceNetwork, let seed = cache.achievement(id: achievementID),
           !AchievementHydrationSupport.needsFeedRowHydration(seed)
        {
            achievement = seed
            phase = .loaded
            await loadAuthor(for: seed.ownerProfileID)
            await hydrateFeedPostPublishedAt(for: seed)
            loadTask = nil
            return
        }

        if achievementID.rawValue.hasPrefix("dev-") {
            let userID = await session.currentUserID
            let demoActive = AppLaunchController.shared.isDemoExperienceActive
            if case .viewer(let owner) = SessionViewerIdentity.resolve(
                userID: userID,
                demoExperienceActive: demoActive
            ), ProfileSectionSupport.isLocalDevelopmentProfile(owner) {
                let latestUserID = await session.currentUserID
                guard SessionViewerIdentity.shouldCommit(
                    resolved: owner,
                    userID: latestUserID,
                    demoExperienceActive: AppLaunchController.shared.isDemoExperienceActive
                ) else {
                    if let latestUserID, ProfileID(latestUserID.rawValue) != owner {
                        await performLoad(forceNetwork: forceNetwork)
                    } else {
                        phase = .failed(
                            DetailLoadFailurePresentation(
                                title: "Couldn't load achievement",
                                message: SessionViewerIdentity.sessionUnavailableMessage,
                                isRetryable: false
                            )
                        )
                    }
                    loadTask = nil
                    return
                }
                if let fixture = ProfileAchievementFixtures.samples(owner: owner)
                    .first(where: { $0.id == achievementID })
                {
                    cache.seed(fixture)
                    achievement = fixture
                    phase = .loaded
                    await loadAuthor(for: fixture.ownerProfileID)
                    await hydrateFeedPostPublishedAt(for: fixture)
                    loadTask = nil
                    return
                }
            } else {
                phase = .failed(
                    DetailLoadFailurePresentation(
                        title: "Couldn't load achievement",
                        message: SessionViewerIdentity.sessionUnavailableMessage,
                        isRetryable: false
                    )
                )
                loadTask = nil
                return
            }
        }

        if achievement == nil {
            phase = .loading
        }

        do {
            let loaded = try await achievements.achievement(id: achievementID)
            guard !Task.isCancelled else { return }
            cache.seed(loaded)
            achievement = loaded
            phase = .loaded
            await loadAuthor(for: loaded.ownerProfileID)
            await hydrateFeedPostPublishedAt(for: loaded)
        } catch {
            guard !Task.isCancelled else { return }
            if achievement == nil {
                phase = .failed(
                    DetailLoadFailureSupport.presentation(for: error, content: .achievement)
                )
            }
        }
        loadTask = nil
    }

    private func loadAuthor(for profileID: ProfileID) async {
        let userID = await session.currentUserID
        isOwner = userID?.rawValue == profileID.rawValue
        if let cached = cache.profile(id: profileID) {
            author = cached
        } else {
            author = try? await SessionProfileStore.shared.profiles(
                ids: [profileID],
                detailCache: cache,
                repository: profiles
            ).first
        }
        authorAvatar = await DetailAuthorPresentation.loadAvatar(
            for: author,
            imagePipeline: imagePipeline
        )
    }

    private func hydrateFeedPostPublishedAt(for achievement: Achievement) async {
        if cache.feedPostPublishedAt(forAchievement: achievement.id) != nil
            || cache.feedPostPublishedAt(forAchievement: achievementID) != nil
        {
            hydratedPostPublishedAt = feedPostPublishedAt
            return
        }

        var resolved: Date?
        if let created = try? await achievements.achievementFeedPostCreatedAt(
            for: achievement.id
        ) {
            resolved = created
        }
        if resolved == nil, achievementID != achievement.id {
            resolved = try? await achievements.achievementFeedPostCreatedAt(for: achievementID)
        }

        guard let resolved else { return }

        cache.seedFeedPostPublishedAt(resolved, forAchievement: achievement.id)
        if achievementID != achievement.id {
            cache.seedFeedPostPublishedAt(resolved, forAchievement: achievementID)
        }
        hydratedPostPublishedAt = resolved
    }
}
