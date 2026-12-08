import Foundation
import Observation
import OSLog
import SwiftUI

/// Screen-facing façade over ``ProfileContentStore`` for the unified Profile header.
@Observable
@MainActor
final class ProfileHeaderViewModel {
    private let store: ProfileContentStore
    private let messages: any MessageRepository
    private let session: any SessionProviding
    private let navigationCoordinator: NavigationCoordinator
    private let detailCache: DetailPresentationCache

    var shareTarget: SharedContentShareTarget?
    var showsProfilePictureViewer = false
    var profilePictureViewerReference: MediaReference?
    var pendingUnfollowConfirm = false
    var showsBlockConfirmation = false
    private(set) var isOpeningMessage = false
    private(set) var blockStatus: DmBlockStatus?
    private(set) var isUpdatingBlock = false
    var blockErrorMessage: String?

    init(
        store: ProfileContentStore,
        messages: any MessageRepository,
        session: any SessionProviding,
        navigationCoordinator: NavigationCoordinator,
        detailCache: DetailPresentationCache
    ) {
        self.store = store
        self.messages = messages
        self.session = session
        self.navigationCoordinator = navigationCoordinator
        self.detailCache = detailCache
    }

    var phase: ProfileContentStore.Phase { store.phase }
    var profile: Profile? { store.profile }
    var stats: ProfileStats? { store.stats }
    var avatarImage: Image? { store.avatarImage }
    var initials: String { store.initials }
    var errorMessage: String? { store.errorMessage }
    var isLoading: Bool { store.phase == .loading && store.profile == nil }
    var isOwner: Bool { store.isOwner }
    var isFollowing: Bool { store.isFollowing }
    var hasTradeRoom: Bool { store.hasTradeRoom }
    var ownedTradeRoom: TradeRoom? { store.ownedTradeRoom }

    var actionMode: ProfileActionRow.Mode {
        if store.isOwner, ExploreModeSupport.isActive {
            return .guestShowcase
        }
        if store.isOwner {
            return .owner(hasTradeRoom: store.hasTradeRoom)
        }
        return .visitor(
            isFollowing: store.isFollowing,
            isRequested: store.isRequested,
            showsTradeRoom: store.canShowVisitorTradeRoomCTA,
            isPrivate: store.profile?.isPrivate == true
        )
    }

    var shareURL: URL? {
        let username = profile?.username.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !username.isEmpty,
              let encoded = username.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)
        else { return nil }
        return URL(string: "https://www.tradetraxs.com/profile/\(encoded)")
    }

    var shareText: String {
        guard let profile else { return "TradeTraxs" }
        return "\(profile.displayName) (@\(profile.username)) on TradeTraxs"
    }

    var blockedByMe: Bool {
        blockStatus?.blockedByMe == true
    }

    var isMessagingBlocked: Bool {
        blockStatus?.isMessagingBlocked == true
    }

    var canMessage: Bool {
        !store.isOwner && !isMessagingBlocked
    }

    var blockConfirmationTitle: String {
        let username = profile?.username ?? "this user"
        return blockedByMe ? "Unblock @\(username)?" : "Block @\(username)?"
    }

    var blockConfirmationMessage: String {
        if blockedByMe {
            return "They'll be able to message you again and their content will reappear where applicable."
        }
        return "They won't be able to message or interact with you and their content will be hidden where applicable."
    }

    /// Screen owns bootstrap, kept for API compatibility; no independent load.
    func onAppear() {
        guard !store.isOwner else { return }
        Task { await refreshBlockStatus() }
    }

    /// Header retry is wired by ``ProfileScreenViewModel/retryBootstrap`` via the view.
    var onRetryBootstrap: (() -> Void)?

    func retry() {
        ExperienceHaptics.play(.selection)
        if let onRetryBootstrap {
            onRetryBootstrap()
        } else {
            store.refresh()
        }
    }

    func openSettings() {
        ExperienceHaptics.play(.selection)
        #if DEBUG
        AppLog.navigation.debug("settings.toolbar.tapped source=profileHeader")
        #endif
        navigationCoordinator.pushProfileSettingsHome(source: "profileHeader")
    }

    func openEditProfile() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.pushProfile(.settings(.profile))
    }

    func exitGuestToCreateAccount() {
        ExperienceHaptics.play(.selection)
        AppLaunchController.shared.exitDemoExplore(authIntent: .createAccount)
    }

    func presentShare() {
        guard let profile = store.profile else { return }
        ExperienceHaptics.play(.selection)
        detailCache.seed(profile)
        shareTarget = SharedContentShareTarget.trader(profile: profile)
    }

    func openFollowers() {
        guard let profileID = store.resolvedProfileID ?? store.profile?.id else { return }
        navigationCoordinator.pushFollowers(profileID)
    }

    func openFollowing() {
        guard let profileID = store.resolvedProfileID ?? store.profile?.id else { return }
        navigationCoordinator.pushFollowing(profileID)
    }

    func followAction() {
        if store.isFollowing {
            pendingUnfollowConfirm = true
            return
        }
        Task { await store.toggleFollow() }
    }

    func confirmUnfollow() async {
        pendingUnfollowConfirm = false
        if store.isFollowing {
            await store.toggleFollow()
        }
    }

    func openMessage() {
        guard canMessage, !isOpeningMessage else { return }
        Task { await openOrCreateConversation() }
    }

    func requestBlockToggle() {
        showsBlockConfirmation = true
    }

    func confirmBlockToggle() async {
        showsBlockConfirmation = false
        guard let targetID = store.resolvedProfileID ?? store.profile?.id else { return }
        guard !isUpdatingBlock else { return }
        isUpdatingBlock = true
        defer { isUpdatingBlock = false }
        do {
            blockErrorMessage = nil
            let status = try await UserBlockCoordinator.shared.setBlocked(
                otherID: targetID,
                conversationID: nil,
                blocked: !blockedByMe,
                peerUsername: store.profile?.username,
                messages: messages
            )
            blockStatus = status
            ExperienceHaptics.play(.success)
        } catch {
            blockErrorMessage = UserFacingError.message(for: error)
            ExperienceHaptics.play(.warning)
        }
    }

    func refreshBlockStatus() async {
        guard !store.isOwner,
              let targetID = store.resolvedProfileID ?? store.profile?.id
        else { return }
        blockStatus = await UserBlockCoordinator.shared.loadStatus(
            otherID: targetID,
            messages: messages
        )
    }

    func openTradeRoom() {
        guard let room = store.ownedTradeRoom else { return }
        navigationCoordinator.pushRoom(room.id)
    }

    func createTradeRoom() {
        TradeRoomCreationIntent.shared.requestCreateFromProfile()
        navigationCoordinator.pushTradeRoomsHome()
    }

    func openCreateStory() {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.openCompose(.story)
    }

    func openProfilePictureViewer(
        avatar: MediaReference? = nil,
        playSelectionHaptic: Bool = true
    ) {
        let resolved = avatar ?? store.profile?.avatar
        guard let resolved,
              !resolved.id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        else { return }
        if playSelectionHaptic {
            ExperienceHaptics.play(.selection)
        }
        profilePictureViewerReference = resolved
        showsProfilePictureViewer = true
    }

    struct ProfileLivePresentation: Equatable {
        var isLive: Bool
        var item: ExploreLiveTraderNow?
        var ownBroadcastRoomID: RoomID?
    }

    func profileLivePresentation() -> ProfileLivePresentation {
        guard let profile = store.profile else {
            return ProfileLivePresentation(isLive: false, item: nil, ownBroadcastRoomID: nil)
        }
        if store.isOwner {
            let obs = TradeRoomObsBroadcastController.shared
            if obs.phase == .livePublic, let roomID = obs.hostContextRoomID {
                let item = LiveBroadcastDiscoverySessionStore.shared.liveTrader(for: profile.id)
                return ProfileLivePresentation(isLive: true, item: item, ownBroadcastRoomID: roomID)
            }
        }
        if let item = LiveBroadcastDiscoverySessionStore.shared.liveTrader(for: profile.id) {
            return ProfileLivePresentation(isLive: true, item: item, ownBroadcastRoomID: nil)
        }
        return ProfileLivePresentation(isLive: false, item: nil, ownBroadcastRoomID: nil)
    }

    func refreshLiveDiscoveryIfNeeded() {
        LiveBroadcastDiscoverySessionStore.shared.refreshIfStale(
            viewerID: store.resolvedProfileID
        )
    }

    func openProfileLive() {
        let live = profileLivePresentation()
        if store.isOwner, let roomID = live.ownBroadcastRoomID {
            LiveBroadcastDiscoveryNavigation.openOwnActiveBroadcast(
                roomID: roomID,
                navigationCoordinator: navigationCoordinator
            )
            return
        }
        guard let item = live.item else { return }
        LiveBroadcastDiscoveryNavigation.watch(item, navigationCoordinator: navigationCoordinator)
    }

    func openViewerStory(_ story: Story) {
        guard ActiveStorySemantics.isActive(createdAt: story.createdAt) else { return }
        ExperienceHaptics.play(.selection)
        if let viewerID = FeedStoriesCatalogStore.shared.viewerID {
            StoryViewerViewRecords.shared.rebindIfNeeded(viewerID: viewerID)
        }
        if let profile = store.profile {
            detailCache.seed(profile)
        }
        let authorID = story.authorProfileID
        let catalogViewer = FeedStoriesCatalogStore.shared.viewerID
            ?? store.resolvedProfileID
            ?? authorID
        detailCache.seed(stories: store.activeStories)
        FeedStoriesCatalogStore.shared.replace(
            catalog: store.activeStories,
            viewerID: catalogViewer,
            isFullCatalog: false
        )
        let slides = ActiveStorySemantics.chronologicallyOrderedActive(
            store.activeStories.filter { $0.authorProfileID == authorID }
        )
        let entryID = ActiveStorySemantics.preferredEntryStoryID(
            in: slides.isEmpty ? [story] : slides,
            hasViewed: { StoryViewerViewRecords.shared.hasViewed($0) }
        ) ?? story.id
        if let entry = slides.first(where: { $0.id == entryID }) ?? slides.first {
            detailCache.seed(entry)
        } else {
            detailCache.seed(story)
        }
        navigationCoordinator.present(
            fullScreen: .storyViewer(entryID, .profile(authorID: authorID))
        )
    }

    // MARK: - Private

    private func openOrCreateConversation() async {
        guard let targetID = store.resolvedProfileID ?? store.profile?.id else { return }
        guard let profile = store.profile else { return }
        guard let viewerRaw = await session.currentUserID?.rawValue else { return }
        let viewerID = ProfileID(viewerRaw)

        isOpeningMessage = true
        defer { isOpeningMessage = false }

        if targetID.rawValue.hasPrefix("dev.") || viewerID.rawValue.hasPrefix("dev.") {
            let suffix = targetID.rawValue.replacingOccurrences(of: "dev.follower.", with: "")
            navigationCoordinator.open(.messages(.thread(ConversationID("dev-dm-\(suffix)"))))
            return
        }

        do {
            let result = try await ConversationCreationCoordinator.shared.openDirectConversation(
                viewerID: viewerID,
                recipient: profile,
                messages: messages,
                detailCache: detailCache,
                inboxStore: MessagesInboxStore.shared
            )
            navigationCoordinator.open(.messages(.thread(result.conversation.id)))
        } catch {
            ExperienceHaptics.play(.warning)
        }
    }
}
