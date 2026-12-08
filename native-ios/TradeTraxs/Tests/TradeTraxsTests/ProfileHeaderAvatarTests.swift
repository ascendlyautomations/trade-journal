import XCTest
@testable import TradeTraxs

@MainActor
final class ProfileHeaderAvatarTests: XCTestCase {
    func testOpenProfilePictureViewerRequiresAvatarReference() {
        let context = makeHeaderContext(includeAvatar: false, activeStories: [])
        XCTAssertFalse(context.viewModel.showsProfilePictureViewer)
        context.viewModel.openProfilePictureViewer()
        XCTAssertFalse(context.viewModel.showsProfilePictureViewer)
    }

    func testOpenProfilePictureViewerPresentsWhenAvatarPresent() {
        let context = makeHeaderContext(includeAvatar: true, activeStories: [])
        context.viewModel.openProfilePictureViewer()
        XCTAssertTrue(context.viewModel.showsProfilePictureViewer)
    }

    func testOpenViewerStoryIgnoresExpiredStories() {
        let expired = Self.makeStory(
            authorID: ProfileID("dev.follower.ada"),
            createdAt: Date().addingTimeInterval(-25 * 60 * 60)
        )
        let context = makeHeaderContext(includeAvatar: true, activeStories: [expired])
        XCTAssertNil(context.store.activeStory)
        context.viewModel.openViewerStory(expired)
        XCTAssertNil(context.navigation.store.presentedFullScreen)
        XCTAssertFalse(context.viewModel.showsProfilePictureViewer)
    }

    func testActiveStoryRemainsForRecentStory() {
        let active = Self.makeStory(
            authorID: ProfileID("dev.follower.ada"),
            createdAt: Date().addingTimeInterval(-60)
        )
        let context = makeHeaderContext(includeAvatar: true, activeStories: [active])
        XCTAssertEqual(context.store.activeStory?.id, active.id)
    }

    // MARK: - Fixtures

    private struct HeaderTestContext {
        let store: ProfileContentStore
        let viewModel: ProfileHeaderViewModel
        let navigation: NavigationEnvironment
    }

    private func makeHeaderContext(includeAvatar: Bool, activeStories: [Story]) -> HeaderTestContext {
        let environment = CompositionRoot.bootstrapAppEnvironment()
        let profileID = ProfileID("dev.follower.ada")
        let store = ProfileContentStore(
            target: .profile(profileID),
            profiles: environment.data.profiles,
            rooms: environment.data.rooms,
            session: environment.data.session,
            imagePipeline: environment.data.imagePipeline,
            detailCache: environment.data.detailCache
        )

        var state = ProfileState()
        state.phase = .loaded
        state.profileID = profileID
        state.didBootstrap = true
        state.isOwner = false
        state.canViewTrades = true
        guard var profile = FollowListFixtures.profile(id: profileID) else {
            XCTFail("Missing fixture profile for \(profileID.rawValue)")
            return HeaderTestContext(
                store: store,
                viewModel: ProfileHeaderViewModel(
                    store: store,
                    messages: environment.data.messages,
                    session: environment.data.session,
                    navigationCoordinator: environment.navigation.coordinator,
                    detailCache: environment.data.detailCache
                ),
                navigation: environment.navigation
            )
        }
        if includeAvatar {
            profile.avatar = MediaReference(id: "https://example.com/avatar.jpg", kind: .image, altText: nil)
        } else {
            profile.avatar = nil
        }
        state.profile = profile
        state.activeStories = activeStories
        store.applyBootstrap(state)

        let viewModel = ProfileHeaderViewModel(
            store: store,
            messages: environment.data.messages,
            session: environment.data.session,
            navigationCoordinator: environment.navigation.coordinator,
            detailCache: environment.data.detailCache
        )
        return HeaderTestContext(store: store, viewModel: viewModel, navigation: environment.navigation)
    }

    private static func makeStory(authorID: ProfileID, createdAt: Date) -> Story {
        Story(
            id: StoryID(UUID().uuidString),
            authorProfileID: authorID,
            media: MediaReference(id: "https://example.com/story.jpg", kind: .image, altText: nil),
            expiresAt: createdAt.addingTimeInterval(24 * 60 * 60),
            createdAt: createdAt,
            viewerHasSeen: false
        )
    }
}