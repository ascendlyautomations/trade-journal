import Foundation

/// Single navigation path for opening a discoverable livestream from Feed, Explore, or Profile.
@MainActor
enum LiveBroadcastDiscoveryNavigation {
    static func watch(_ item: ExploreLiveTraderNow, navigationCoordinator: NavigationCoordinator) {
        let roomTitle = {
            let custom = item.streamTitle?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return custom.isEmpty ? item.roomName : custom
        }()
        guard RoomBroadcastCoordinator.shared.beginPendingWatchJoin(
            roomID: item.roomID,
            roomTitle: roomTitle
        ) != nil else {
            return
        }
        ExperienceHaptics.play(.selection)
        if let slug = item.roomSlug?.trimmingCharacters(in: .whitespacesAndNewlines), !slug.isEmpty {
            RoomNavigationFocusStore.shared.registerRoomAlias([item.roomID, RoomID(slug)])
        }
        RoomNavigationFocusStore.shared.seed(
            roomID: item.roomID,
            sectionID: nil,
            messageID: nil,
            openLiveBroadcast: true
        )
        navigationCoordinator.open(.feed(.room(item.roomID)))
    }

    /// Owner's active broadcast — return to the hosting room, not viewer join.
    static func openOwnActiveBroadcast(
        roomID: RoomID,
        navigationCoordinator: NavigationCoordinator
    ) {
        ExperienceHaptics.play(.selection)
        navigationCoordinator.open(.feed(.room(roomID)))
    }
}