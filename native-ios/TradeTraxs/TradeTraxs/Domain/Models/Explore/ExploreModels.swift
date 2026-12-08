import Foundation

/// Ranked public trader for Explore discovery (not a separate social graph entity).
nonisolated struct ExploreTraderSuggestion: Hashable, Codable, Sendable, Identifiable {
    var id: ProfileID { profile.id }
    var profile: Profile
    var followerCount: Int
    var score: Int
    /// Identity line from real profile fields (type / style / market), never invented reasons.
    var identityLine: String?
}

/// Public Trade Room surfaced for discovery.
nonisolated struct ExploreRoomSuggestion: Hashable, Codable, Sendable, Identifiable {
    var id: RoomID
    var name: String
    var slug: String
    var description: String?
    /// Active members from discovery RPC or batch hydration. Nil until loaded.
    var memberCount: Int?
    var imageURL: String?
    var ownerProfileID: ProfileID?
    var ownerUsername: String?
    var ownerDisplayName: String?
    var ownerAvatarURL: String?
    /// Active members the viewer follows, used for Suggested ranking badge.
    var followedMemberCount: Int?
    /// Authoritative backend classification, never inferred from room name in UI.
    var roomKind: TradeRoomKind
    /// Primary discovery category (`rooms.category`), same enum as create/edit.
    var category: TradeRoomCategory?
    /// Discovery/search labels from backend (`rooms.discovery_tags`).
    var discoveryTags: [String]
    /// Search RPC may include membership; discovery excludes joined rooms server-side.
    var isJoined: Bool?
    /// Authoritative viewer relationship from Trade Rooms RPC (`rooms.owner_user_id = auth.uid()`).
    var isOwner: Bool?
    /// Authoritative active membership (`room_members.left_at IS NULL`).
    var isMember: Bool?
    /// `rooms.join_policy`, open vs approval (request to join).
    var joinPolicy: TradeRoomJoinPolicy
    /// Viewer row in `room_join_requests` when present.
    var viewerJoinRequestState: TradeRoomJoinRequestState?
    /// Viewer favorite, `room_members.is_favorited`.
    var isFavorited: Bool?

    init(
        id: RoomID,
        name: String,
        slug: String,
        description: String? = nil,
        memberCount: Int? = nil,
        imageURL: String? = nil,
        ownerProfileID: ProfileID? = nil,
        ownerUsername: String? = nil,
        ownerDisplayName: String? = nil,
        ownerAvatarURL: String? = nil,
        followedMemberCount: Int? = nil,
        roomKind: TradeRoomKind = .community,
        category: TradeRoomCategory? = nil,
        discoveryTags: [String] = [],
        isJoined: Bool? = nil,
        isOwner: Bool? = nil,
        isMember: Bool? = nil,
        joinPolicy: TradeRoomJoinPolicy = .open,
        viewerJoinRequestState: TradeRoomJoinRequestState? = nil,
        isFavorited: Bool? = nil
    ) {
        self.id = id
        self.name = name
        self.slug = slug
        self.description = description
        self.memberCount = memberCount
        self.imageURL = imageURL
        self.ownerProfileID = ownerProfileID
        self.ownerUsername = ownerUsername
        self.ownerDisplayName = ownerDisplayName
        self.ownerAvatarURL = ownerAvatarURL
        self.followedMemberCount = followedMemberCount
        self.roomKind = roomKind
        self.category = category
        self.discoveryTags = discoveryTags
        self.isJoined = isJoined
        self.isOwner = isOwner
        self.isMember = isMember
        self.joinPolicy = joinPolicy
        self.viewerJoinRequestState = viewerJoinRequestState
        self.isFavorited = isFavorited
    }

    /// Prefer authoritative RPC flags; fall back to legacy joined marker only when RPC omitted fields.
    var viewerIsOwner: Bool {
        isOwner == true
    }

    var viewerIsMember: Bool {
        isMember == true || isJoined == true
    }

    var viewerIsFavorited: Bool {
        isFavorited == true
    }

    var requiresJoinRequest: Bool {
        joinPolicy == .approval
    }

    var isOfficial: Bool { roomKind == .official }

    var tagsLine: String? {
        let trimmed = discoveryTags
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        guard !trimmed.isEmpty else { return nil }
        return trimmed.prefix(3).joined(separator: " · ")
    }

    /// Web `resolveRoomAvatarUrl` parity, room image first, storage path or HTTPS preserved.
    var imageReference: MediaReference? {
        guard let raw = imageURL?.trimmingCharacters(in: .whitespacesAndNewlines),
              !raw.isEmpty
        else { return nil }
        return MediaReference(id: raw, kind: .image, altText: nil)
    }

    var ownerDisplayLabel: String? {
        let username = ownerUsername?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let username, !username.isEmpty { return "@\(username)" }
        let name = ownerDisplayName?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let name, !name.isEmpty { return name }
        return nil
    }

    /// Patches discovery/search card fields from authoritative room metadata.
    mutating func applyMetadata(from room: TradeRoom) {
        name = room.name
        slug = room.slug
        description = room.description
        if let count = room.memberCount {
            memberCount = count
        }
        imageURL = room.image?.id
        discoveryTags = room.discoveryTags
        joinPolicy = room.joinPolicy
        roomKind = room.roomKind
        category = room.category
    }

    /// Maps authoritative member-room state into the shared discovery row model.
    static func fromMembership(
        room: TradeRoom,
        ownerName: String?,
        ownerUsername: String?,
        viewerID: ProfileID?,
        isOwner: Bool? = nil,
        isMember: Bool? = nil
    ) -> ExploreRoomSuggestion {
        let resolvedOwner: Bool?
        if let isOwner {
            resolvedOwner = isOwner
        } else if let viewerID {
            resolvedOwner = room.ownerProfileID == viewerID
        } else {
            resolvedOwner = nil
        }
        return ExploreRoomSuggestion(
            id: room.id,
            name: room.name,
            slug: room.slug,
            description: room.description,
            memberCount: room.memberCount,
            imageURL: room.image?.id,
            ownerProfileID: room.ownerProfileID,
            ownerUsername: ownerUsername,
            ownerDisplayName: ownerName,
            ownerAvatarURL: nil,
            followedMemberCount: nil,
            roomKind: room.roomKind,
            category: room.category,
            discoveryTags: room.discoveryTags,
            isJoined: true,
            isOwner: resolvedOwner,
            isMember: isMember ?? true,
            joinPolicy: room.joinPolicy,
            viewerJoinRequestState: nil
        )
    }
}

/// Single-call Trade Rooms home bootstrap, Your Rooms + Suggested + Popular.
nonisolated struct TradeRoomsHomeBootstrap: Hashable, Sendable {
    var viewerID: ProfileID?
    var scope: TradeRoomDiscoveryScope
    var yourRooms: [ExploreRoomSuggestion]
    var suggested: [ExploreRoomSuggestion]
    var popular: [ExploreRoomSuggestion]
    var suggestedNextCursor: String?
    var popularNextCursor: String?
}

/// Trade Rooms home chips (All / Favorites / Joined / Popular) and RPC scopes (`official` / `community` for bootstrap only).
nonisolated enum TradeRoomDiscoveryScope: String, CaseIterable, Hashable, Sendable, Identifiable {
    case all
    case official
    case community
    case yourRooms = "your_rooms"
    /// Home tab, Popular discovery only (uses `all` RPC scope).
    case popular
    /// Joined rooms the viewer has favorited (`room_members.is_favorited`).
    case favorites

    var id: String { rawValue }

    /// Trade Rooms home scope chips, fixed order; selection is always by enum case, not index.
    static let homeToggleOrder: [TradeRoomDiscoveryScope] = [
        .all, .popular, .yourRooms, .favorites,
    ]

    /// Maps legacy or internal scopes to a visible home chip (Official tab removed from home).
    static func normalizedHomeScope(_ scope: TradeRoomDiscoveryScope) -> TradeRoomDiscoveryScope {
        switch scope {
        case .official, .community:
            return .all
        default:
            return scope
        }
    }

    var title: String {
        switch self {
        case .all: return "All"
        case .official: return "Official"
        case .community: return "Community"
        case .yourRooms: return "Joined"
        case .popular: return "Popular"
        case .favorites: return "★"
        }
    }

    var usesCompactTabLabel: Bool {
        self == .favorites
    }

    /// Value sent to `rpc_v1_trade_rooms_home_bootstrap` (`all` | `official` | `community`).
    var rpcValue: String {
        switch self {
        case .yourRooms, .popular, .favorites: return "all"
        default: return rawValue
        }
    }

    /// Scope key for bootstrap cache coalescing.
    /// Popular and Your Rooms both request the `all` payload, so they share that cache.
    var bootstrapCacheScope: TradeRoomDiscoveryScope {
        switch self {
        case .popular, .yourRooms, .favorites: return .all
        default: return self
        }
    }

    var showsSuggestedDiscovery: Bool {
        false
    }

    var showsPopularDiscovery: Bool {
        false
    }

    /// All tab, one member-count-ordered list (`popular` rows from home bootstrap RPC).
    var showsAllScopeUnifiedDiscoveryList: Bool {
        self == .all
    }

    /// Popular tab, single member-ordered list (Popular uses RPC `popular` rows).
    var showsUnifiedDiscoveryList: Bool {
        self == .official || self == .popular
    }

    var unifiedDiscoveryEmptyMessage: String {
        switch self {
        case .popular:
            return TradeRoomDiscoveryMode.popular.emptyMessage
        case .official:
            return "No official Trade Rooms available yet."
        default:
            return ""
        }
    }

    var showsYourRoomsDiscovery: Bool {
        self == .yourRooms
    }

    var showsFavoritesDiscovery: Bool {
        self == .favorites
    }

    /// All / Popular, show category dropdown and apply category filtering.
    var showsDiscoveryCategoryFilter: Bool {
        self == .all || self == .popular
    }

    /// When true, show Suggested and/or Popular discovery lists (not membership rows).
    var showsDiscoverableLists: Bool {
        showsSuggestedDiscovery
            || showsPopularDiscovery
            || showsAllScopeUnifiedDiscoveryList
            || showsUnifiedDiscoveryList
    }

    var allScopeDiscoveryEmptyMessage: String {
        TradeRoomDiscoveryMode.popular.emptyMessage
    }
}

/// Trade Rooms home discovery modes, all backed by `rpc_v1_trade_rooms_home_bootstrap` / discovery RPC.
nonisolated enum TradeRoomDiscoveryMode: String, CaseIterable, Hashable, Sendable, Identifiable {
    case yourRooms = "your_rooms"
    case suggested
    case popular

    var id: String { rawValue }

    var title: String {
        switch self {
        case .yourRooms: return "Your Rooms"
        case .suggested: return "Suggested"
        case .popular: return "Popular"
        }
    }

    var usesDiscoveryRPC: Bool { true }

    var rpcValue: String { rawValue }

    var emptyMessage: String {
        switch self {
        case .yourRooms: return "You haven't joined any rooms yet."
        case .suggested: return "No suggested rooms yet."
        case .popular: return "No public Trade Rooms to discover yet."
        }
    }
}

/// Public live broadcast surfaced on Explore (`GET /api/explore/live-traders`).
nonisolated struct ExploreLiveTraderNow: Hashable, Sendable, Identifiable {
    var id: String { broadcastSessionId }

    var broadcastSessionId: String
    var roomID: RoomID
    var roomSlug: String?
    var roomName: String
    var broadcasterProfileID: ProfileID
    var broadcasterDisplayName: String?
    var broadcasterUsername: String?
    var broadcasterAvatarURL: String?
    var viewerCount: Int?
    var startedAt: String
    var videoSource: String
    var streamTitle: String?
}

/// BFF envelope for `GET /api/explore/live-traders`, decoded with `SupabaseTransport` default keys.
nonisolated struct ExploreLiveTradersNowEnvelope: Decodable, Sendable {
    var items: [ExploreLiveTraderNowAPIRow]?
    var error: String?
}

nonisolated struct ExploreLiveTraderNowAPIRow: Decodable, Sendable {
    var broadcastSessionId: String
    var roomId: String
    var roomSlug: String?
    var roomName: String
    var broadcasterUserId: String
    var broadcasterDisplayName: String?
    var broadcasterUsername: String?
    var broadcasterAvatarUrl: String?
    var viewerCount: Int?
    var startedAt: String
    var videoSource: String?
    var streamTitle: String?

    enum CodingKeys: String, CodingKey {
        case broadcastSessionId
        case roomId
        case roomSlug
        case roomName
        case broadcasterUserId
        case broadcasterDisplayName
        case broadcasterUsername
        case broadcasterAvatarUrl
        case viewerCount
        case startedAt
        case videoSource
        case streamTitle
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        broadcastSessionId = try container.decode(String.self, forKey: .broadcastSessionId)
        roomId = try container.decode(String.self, forKey: .roomId)
        roomSlug = try container.decodeIfPresent(String.self, forKey: .roomSlug)
        roomName = try container.decode(String.self, forKey: .roomName)
        broadcasterUserId = try container.decode(String.self, forKey: .broadcasterUserId)
        broadcasterDisplayName = try container.decodeIfPresent(String.self, forKey: .broadcasterDisplayName)
        broadcasterUsername = try container.decodeIfPresent(String.self, forKey: .broadcasterUsername)
        broadcasterAvatarUrl = try container.decodeIfPresent(String.self, forKey: .broadcasterAvatarUrl)
        startedAt = try container.decode(String.self, forKey: .startedAt)
        videoSource = try container.decodeIfPresent(String.self, forKey: .videoSource)
        streamTitle = try container.decodeIfPresent(String.self, forKey: .streamTitle)
        if let count = try? container.decodeIfPresent(Int.self, forKey: .viewerCount) {
            viewerCount = count
        } else if let count = try? container.decodeIfPresent(Double.self, forKey: .viewerCount) {
            viewerCount = Int(count)
        } else {
            viewerCount = nil
        }
    }

    func toDomain() -> ExploreLiveTraderNow {
        ExploreLiveTraderNow(
            broadcastSessionId: broadcastSessionId,
            roomID: RoomID(roomId),
            roomSlug: roomSlug,
            roomName: roomName,
            broadcasterProfileID: ProfileID(broadcasterUserId),
            broadcasterDisplayName: broadcasterDisplayName,
            broadcasterUsername: broadcasterUsername,
            broadcasterAvatarURL: broadcasterAvatarUrl,
            viewerCount: viewerCount,
            startedAt: startedAt,
            videoSource: {
                let trimmed = videoSource?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                return trimmed.isEmpty ? "camera" : trimmed
            }(),
            streamTitle: {
                let trimmed = streamTitle?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                return trimmed.isEmpty ? nil : trimmed
            }()
        )
    }
}

nonisolated struct ExploreSocialCounts: Hashable, Sendable {
    var followers: [ProfileID: Int]
    var following: [ProfileID: Int]

    static let empty = ExploreSocialCounts(followers: [:], following: [:])
}

nonisolated struct ExploreSearchBundle: Hashable, Sendable {
    var people: [ExploreTraderSuggestion]
    var rooms: [ExploreRoomSuggestion]
}
