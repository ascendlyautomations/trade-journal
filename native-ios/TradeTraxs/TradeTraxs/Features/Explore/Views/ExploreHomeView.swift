import SwiftUI
import UIKit

/// Discovery surface pushed from Feed, not a Global Feed clone.
struct ExploreHomeView: View {
    @State private var viewModel: ExploreViewModel
    private let imagePipeline: any ImagePipeline
    @Bindable private var followCoordinator = FollowMutationCoordinator.shared
    @Bindable private var joinCoordinator = TradeRoomJoinActionCoordinator.shared
    @Bindable private var membershipStore = TradeRoomMembershipStore.shared
    @Bindable private var broadcastCoordinator = RoomBroadcastCoordinator.shared

    @Environment(\.themeColors) private var colors
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator
    ) {
        _viewModel = State(
            initialValue: ExploreViewModel(
                explore: data.explore,
                search: data.search,
                profiles: data.profiles,
                rooms: data.rooms,
                session: data.session,
                detailCache: data.detailCache,
                navigationCoordinator: navigationCoordinator,
                rpc: data.rpc,
                messages: data.messages
            )
        )
        self.imagePipeline = data.imagePipeline
    }

    init(viewModel: ExploreViewModel, imagePipeline: any ImagePipeline) {
        _viewModel = State(initialValue: viewModel)
        self.imagePipeline = imagePipeline
    }

    var body: some View {
        Group {
            if viewModel.isSearching {
                searchContent
            } else {
                discoveryContent
            }
        }
        .experienceScreenBackground()
        .experienceNavigationTitle("Explore")
        .searchable(
            text: $viewModel.searchText,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: "Search people or rooms"
        )
        .onChange(of: viewModel.searchText) { _, _ in
            viewModel.searchChanged()
        }
        .refreshable {
            await viewModel.refresh()
        }
        .onAppear {
            LiveBroadcastDiscoverySessionStore.shared.beginDiscoveryPresence()
            viewModel.exploreScreenDidAppear(imagePipeline: imagePipeline)
        }
        .onDisappear {
            LiveBroadcastDiscoverySessionStore.shared.endDiscoveryPresence()
            viewModel.exploreScreenDidDisappear()
        }
        .task {
            viewModel.loadIfNeeded()
            #if DEBUG
            if ProcessInfo.processInfo.arguments.contains("-uitesting-explore-search") {
                viewModel.searchText = "alex"
                viewModel.searchChanged()
            }
            #endif
        }
        .confirmationDialog(
            "Unfollow @\(viewModel.pendingUnfollow?.profile.username ?? "")?",
            isPresented: Binding(
                get: { viewModel.pendingUnfollow != nil },
                set: { if !$0 { viewModel.pendingUnfollow = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Unfollow", role: .destructive) {
                viewModel.confirmUnfollow()
            }
            Button("Cancel", role: .cancel) {
                viewModel.pendingUnfollow = nil
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .tradeRoomMetadataDidChange)) { notification in
            guard let room = notification.tradeRoomMetadataPayload else { return }
            viewModel.applyRoomMetadata(room)
        }
        .accessibilityIdentifier("explore.home")
    }

    // MARK: - Discovery

    @ViewBuilder
    private var discoveryContent: some View {
        switch viewModel.phase {
        case .idle, .loading:
            if viewModel.homeSuggestedTraders.isEmpty
                && viewModel.suggestedTraders.isEmpty
                && viewModel.suggestedTradeRooms.isEmpty
            {
                ExperienceListSkeleton(style: .explore)
                    .accessibilityIdentifier("explore.loading")
            } else {
                discoveryScroll
            }
        case .failed(let message):
            if viewModel.suggestedTraders.isEmpty
                && viewModel.suggestedTradeRooms.isEmpty
            {
                ExperienceErrorState(
                    title: "Couldn't load Explore",
                    message: message,
                    onRetry: { Task { await viewModel.refresh() } }
                )
            } else {
                discoveryScroll
            }
        case .loaded:
            if viewModel.showsDiscoveryEmpty {
                ExperienceEmptyState(
                    icon: .search,
                    title: "Nothing to discover yet",
                    message: "Public traders and Trade Rooms will show up here as the community grows."
                )
            } else {
                discoveryScroll
            }
        }
    }

    private var discoveryScroll: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                leaderboardsSection

                if viewModel.liveTradersLoading
                    || viewModel.liveTradersError != nil
                    || !viewModel.liveTradersNow.isEmpty
                {
                    liveTradersSection
                }

                if let message = viewModel.tradersFailedMessage, viewModel.suggestedTraders.isEmpty {
                    inlineSectionError(message)
                } else if !viewModel.homeSuggestedTraders.isEmpty {
                    tradersSection
                }

                if !viewModel.suggestedTradeRooms.isEmpty {
                    suggestedRoomsSection
                } else if let message = viewModel.roomsFailedMessage {
                    inlineSectionError(message)
                }

                if viewModel.isLoadingMoreTraders {
                    ExperienceIndeterminateProgress()
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, ExperienceSpacing.sm)
                }
            }
            .padding(.top, ExperienceSpacing.sm)
            .padding(.bottom, ExperienceSpacing.xl)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private var leaderboardsSection: some View {
        LeaderboardExploreCard {
            viewModel.openLeaderboards()
        }
        .accessibilityIdentifier("explore.leaderboards.section")
    }

    @ViewBuilder
    private var liveTradersSection: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            ExploreSectionHeader(
                title: "Live Traders Now",
                subtitle: "Public livestreams happening in Trade Rooms"
            )
            .padding(.horizontal, ExperienceSpacing.md)

            if viewModel.liveTradersLoading, viewModel.liveTradersNow.isEmpty {
                HStack(spacing: ExperienceSpacing.sm) {
                    ForEach(0 ..< 3, id: \.self) { _ in
                        RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous)
                            .fill(colors.fillSecondary)
                            .frame(width: 168, height: ExploreLiveTraderCard.railHeight)
                    }
                }
                .padding(.horizontal, ExperienceSpacing.md)
                .redacted(reason: .placeholder)
            } else if let message = viewModel.liveTradersError, viewModel.liveTradersNow.isEmpty {
                VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                    Text(message)
                        .experienceStyle(.subheadline, color: colors.secondaryText)
                    Button("Retry") { viewModel.retryLiveTraders() }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(colors.accent)
                }
                .padding(.horizontal, ExperienceSpacing.md)
            } else if !viewModel.liveTradersNow.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: ExperienceSpacing.sm) {
                        ForEach(viewModel.liveTradersNow) { trader in
                            ExploreLiveTraderCard(
                                item: trader,
                                imagePipeline: imagePipeline,
                                isWatchDisabled: broadcastCoordinator.isPendingWatchJoinAny,
                                onOpenProfile: { viewModel.openLiveTraderProfile(trader) },
                                onWatch: { viewModel.watchLiveTrader(trader) }
                            )
                        }
                    }
                    .padding(.horizontal, ExperienceSpacing.md)
                }
                .frame(height: dynamicTypeSize.isAccessibilitySize ? nil : ExploreLiveTraderCard.railHeight)
                .accessibilityIdentifier("explore.liveTraders.rail")
            }
        }
        .padding(.bottom, ExperienceSpacing.sm)
        .accessibilityIdentifier("explore.liveTraders.section")
    }

    private var tradersSection: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            ExploreSectionHeader(
                title: "Suggested Traders",
                subtitle: "Active public profiles worth following",
                trailingTitle: "View More",
                onTrailing: { viewModel.openSuggestedTraders() }
            )
            .padding(.horizontal, ExperienceSpacing.md)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: ExperienceSpacing.sm) {
                    ForEach(viewModel.homeSuggestedTraders) { trader in
                        ExploreTraderCard(
                            trader: trader,
                            profile: viewModel.resolvedProfile(for: trader),
                            viewerProfileID: viewModel.authenticatedProfileID,
                            imagePipeline: imagePipeline,
                            isFollowing: viewModel.isFollowing(trader),
                            showsFollowControl: viewModel.showsFollowControl(for: trader),
                            onOpen: { viewModel.openTrader(trader) },
                            onToggleFollow: { viewModel.toggleFollow(trader) }
                        )
                    }
                }
                .padding(.horizontal, ExperienceSpacing.md)
            }
            .frame(height: dynamicTypeSize.isAccessibilitySize ? nil : ExploreTraderCard.railHeight)
            .padding(.bottom, ExperienceSpacing.xs)
            .accessibilityIdentifier("explore.traders.rail")
        }
        .padding(.bottom, ExperienceSpacing.sm)
    }

    private var suggestedRoomsSection: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            ExploreSectionHeader(
                title: "Suggested Trade Rooms",
                subtitle: "Public rooms to explore",
                trailingTitle: "View More",
                onTrailing: { viewModel.openTradeRooms() }
            )
            .padding(.horizontal, ExperienceSpacing.md)

            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(alignment: .top, spacing: ExperienceSpacing.sm) {
                    ForEach(viewModel.suggestedTradeRooms) { room in
                        ExploreRoomCard(room: room, imagePipeline: imagePipeline) {
                            viewModel.openRoom(room)
                        }
                    }
                }
                .padding(.horizontal, ExperienceSpacing.md)
            }
            .frame(height: dynamicTypeSize.isAccessibilitySize ? nil : ExploreTraderCard.railHeight)
            .padding(.bottom, ExperienceSpacing.xs)
            .accessibilityIdentifier("explore.suggestedRooms.rail")
        }
        .padding(.bottom, ExperienceSpacing.sm)
    }

    // MARK: - Search

    @ViewBuilder
    private var searchContent: some View {
        let _ = followCoordinator.revision
        let _ = joinCoordinator.mutationStates
        let _ = membershipStore.revision
        if viewModel.searchPhase == .searching && viewModel.searchPeople.isEmpty && viewModel.searchRooms.isEmpty {
            ExperienceLoadingSpinner(message: "Searching…")
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else if case .failed(let message) = viewModel.searchPhase {
            ExperienceErrorState(
                title: "Search failed",
                message: message,
                onRetry: { viewModel.searchChanged() }
            )
        } else if viewModel.showsSearchEmpty {
            ExperienceEmptyState(
                icon: .search,
                title: "No matches",
                message: "Try another name, username, or Trade Room."
            )
        } else {
            List {
                if !viewModel.searchPeople.isEmpty {
                    Section("People") {
                        ForEach(viewModel.searchPeople) { trader in
                            ExploreTraderListRow(
                                trader: trader,
                                profile: viewModel.resolvedProfile(for: trader),
                                viewerProfileID: viewModel.authenticatedProfileID,
                                imagePipeline: imagePipeline,
                                isFollowing: viewModel.isFollowing(trader),
                                showsFollowControl: viewModel.showsFollowControl(for: trader),
                                onOpen: { viewModel.openTrader(trader) },
                                onToggleFollow: { viewModel.toggleSearchFollow(trader) }
                            )
                            .listRowBackground(colors.backgroundPrimary)
                            .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                                if viewModel.isFollowing(trader) {
                                    Button(role: .destructive) {
                                        viewModel.toggleSearchFollow(trader)
                                    } label: {
                                        Label("Unfollow", systemImage: "person.badge.minus")
                                    }
                                } else {
                                    Button {
                                        viewModel.toggleSearchFollow(trader)
                                    } label: {
                                        Label("Follow", systemImage: "person.badge.plus")
                                    }
                                    .tint(colors.accent)
                                }
                            }
                            .contextMenu {
                                Button {
                                    viewModel.openTrader(trader)
                                } label: {
                                    Label("View Profile", systemImage: "person.crop.circle")
                                }
                                Button {
                                    _ = ExperienceClipboard.copy("@\(trader.profile.username)")
                                    ExperienceHaptics.play(.success)
                                } label: {
                                    Label("Copy Username", systemImage: "doc.on.doc")
                                }
                                Button {
                                    viewModel.toggleSearchFollow(trader)
                                } label: {
                                    Label(
                                        viewModel.isFollowing(trader) ? "Unfollow" : "Follow",
                                        systemImage: viewModel.isFollowing(trader)
                                            ? "person.badge.minus"
                                            : "person.badge.plus"
                                    )
                                }
                            }
                        }
                    }
                }

                if !viewModel.searchRooms.isEmpty {
                    Section("Trade Rooms") {
                        ForEach(viewModel.searchRooms) { room in
                            TradeRoomDiscoveryRow(
                                room: room,
                                joinState: viewModel.joinState(for: room.id),
                                presentation: .plainList,
                                allowsTogglingJoinedMembership: true,
                                imagePipeline: imagePipeline,
                                onOpen: { viewModel.openRoom(room) },
                                onJoin: { Task { await viewModel.joinSearchRoom(room) } },
                                onLeaveJoined: { Task { await viewModel.leaveSearchRoom(room) } }
                            )
                            .listRowBackground(colors.backgroundPrimary)
                            .accessibilityIdentifier("explore.search.room.\(room.id.rawValue)")
                        }
                    }
                }
            }
            .experiencePlainListStyle()
            .accessibilityIdentifier("explore.search.results")
        }
    }

    private func inlineSectionError(_ message: String) -> some View {
        Text(message)
            .experienceStyle(.footnote, color: colors.secondaryText)
            .padding(.horizontal, ExperienceSpacing.md)
            .accessibilityIdentifier("explore.section.error")
    }
}
