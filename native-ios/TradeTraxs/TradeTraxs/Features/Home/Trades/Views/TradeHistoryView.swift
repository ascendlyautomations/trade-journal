import SwiftUI
import UIKit

/// Dashboard → Trades, owner journal / trade history browser.
struct TradeHistoryView: View {
    @State private var viewModel: TradeHistoryViewModel
    @State private var browseLayout = TradeHistoryBrowseLayoutStore.layout()
    private let imagePipeline: any ImagePipeline
    private let engagementStore: EngagementStore
    private let injectedShareData: DataEnvironment?

    @Environment(\.themeColors) private var colors
    @Environment(\.appEnvironment) private var appEnvironment

    init(
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator
    ) {
        _viewModel = State(
            initialValue: TradeHistoryViewModel(
                trades: data.trades,
                session: data.session,
                detailCache: data.detailCache,
                tradeDetailRepository: data.tradeDetailRepository,
                navigationCoordinator: navigationCoordinator,
                rpc: data.rpc
            )
        )
        self.imagePipeline = data.imagePipeline
        self.engagementStore = data.engagementStore
        self.injectedShareData = data
    }

    init(
        viewModel: TradeHistoryViewModel,
        imagePipeline: any ImagePipeline,
        engagementStore: EngagementStore
    ) {
        _viewModel = State(initialValue: viewModel)
        self.imagePipeline = imagePipeline
        self.engagementStore = engagementStore
        self.injectedShareData = nil
    }

    private var shareData: DataEnvironment {
        injectedShareData ?? appEnvironment.data
    }

    private var usesPictureGrid: Bool {
        browseLayout == .grid
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle, .loading:
                if viewModel.items.isEmpty {
                    ExperienceListSkeleton(style: .tradeCard, rowCount: 4)
                } else {
                    listContent
                }
            case .failed(let message):
                if viewModel.items.isEmpty {
                    ExperienceErrorState(
                        title: "Couldn't load trades",
                        message: message,
                        onRetry: { Task { await viewModel.refresh() } }
                    )
                } else {
                    listContent
                }
            case .loaded:
                listContent
            }
        }
        .onChange(of: browseLayout) { _, layout in
            TradeHistoryBrowseLayoutStore.save(layout)
        }
        .experienceScreenBackground()
        .experienceNavigationTitle("Trades")
        .searchable(
            text: $viewModel.searchText,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: "Search trades…"
        )
        .onChange(of: viewModel.searchText) { _, _ in
            viewModel.searchChanged()
        }
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button {
                    viewModel.openTradeAIHub()
                } label: {
                    Image(systemName: "brain.head.profile")
                }
                .accessibilityLabel("Trade AI")
                .accessibilityIdentifier("trades.tradeAI")

                Button {
                    viewModel.openBacktestLab()
                } label: {
                    Image(systemName: "clock.arrow.circlepath")
                }
                .firstTradeBacktestCoachmarkAnchor()
                .accessibilityLabel("Backtest Lab")
                .accessibilityIdentifier("trades.backtest")
            }
        }
        .sheet(isPresented: $viewModel.showsFilterSheet) {
            TradeHistoryFilterSheet(viewModel: viewModel)
                .experienceSheetChrome()
        }
        .refreshable {
            await viewModel.refresh()
        }
        .task {
            viewModel.loadIfNeeded()
        }
        .onReceive(NotificationCenter.default.publisher(for: .tradeHistoryLaunchSeedDidSet)) { _ in
            viewModel.handleLaunchSeedFromNavigation()
        }
        .onReceive(NotificationCenter.default.publisher(for: .dashboardDestinationAccountFilterSeedDidSet)) { _ in
            viewModel.handleDashboardAccountFilterSeedFromNavigation()
        }
        .onChange(of: viewModel.phase, initial: true) { _, phase in
            let store = FirstTradeDetailCoachmarkStore.shared
            guard store.backtestCoachmarkActive else { return }
            switch phase {
            case .loaded:
                store.noteTradesJournalReadyForBacktestCoachmark()
            case .idle, .loading:
                store.resetTradesJournalReadyForBacktestCoachmark()
            case .failed:
                break
            }
        }
        .onChange(of: TradeJournalMutationStore.shared.revision) { _, _ in
            viewModel.handleJournalMutation()
        }
        .onChange(of: AccountMutationStore.shared.revision) { _, _ in
            viewModel.handleAccountMutation()
        }
        .onChange(of: CopyTradingGroupsMutationStore.shared.revision) { _, _ in
            OwnerAccountFilterDropdownController.shared.dismiss()
            viewModel.handleCopyTradingGroupsMutation()
        }
        .confirmationDialog(
            "Delete this trade?",
            isPresented: Binding(
                get: { viewModel.pendingDelete != nil },
                set: { if !$0 { viewModel.pendingDelete = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Delete Trade", role: .destructive) {
                let item = viewModel.pendingDelete
                Task { await viewModel.confirmDelete(item: item) }
            }
            Button("Cancel", role: .cancel) {
                viewModel.pendingDelete = nil
            }
        } message: {
            if let trade = viewModel.pendingDelete {
                Text("\(trade.summary.symbol.ticker) will be removed from your journal.")
            }
        }
        .alert(
            "Couldn't delete trade",
            isPresented: Binding(
                get: { viewModel.deleteErrorMessage != nil },
                set: { if !$0 { viewModel.deleteErrorMessage = nil } }
            )
        ) {
            Button("OK", role: .cancel) { viewModel.deleteErrorMessage = nil }
        } message: {
            Text(viewModel.deleteErrorMessage ?? "")
        }
        .sheet(item: $viewModel.journalSharePresentation) { presentation in
            SharedContentShareSheet(
                target: presentation.target,
                data: shareData,
                tradeOwnerShareAccess: presentation.ownerAccess,
                onTradeVisibilityUpdated: { trade in
                    viewModel.applyOwnerTradeVisibilityUpdate(trade)
                },
                onClose: { viewModel.journalSharePresentation = nil }
            )
        }
        .accessibilityIdentifier("trades.home")
        .firstTradeDetailCoachmarkHost()
    }

    private var listContent: some View {
        ScrollViewReader { scrollProxy in
            Group {
                if usesPictureGrid {
                    pictureGridBody
                } else {
                    listBody
                }
            }
            .onChange(of: FirstTradeDetailCoachmarkStore.shared.pendingTradeID) { _, pendingID in
                guard let pendingID else { return }
                scrollProxy.scrollTo(pendingID, anchor: .center)
            }
        }
    }

    private var tradeGridColumns: [GridItem] {
        [
            GridItem(.flexible(), spacing: 2),
            GridItem(.flexible(), spacing: 2),
        ]
    }

    private var pictureGridBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                TradeHistoryFilterBar(viewModel: viewModel, browseLayout: $browseLayout)
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.top, ExperienceSpacing.sm)

                if !viewModel.activeChips.isEmpty {
                    chipStrip
                        .padding(.horizontal, ExperienceSpacing.md)
                }

                if viewModel.gridItems.isEmpty {
                    if viewModel.items.isEmpty {
                        tradesResultsEmptyContent
                            .padding(.horizontal, ExperienceSpacing.md)
                    } else {
                        Text("No trades with screenshots in this view.")
                            .experienceStyle(.footnote, color: colors.secondaryText)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, ExperienceSpacing.md)
                            .accessibilityIdentifier("trades.grid.empty")
                    }
                } else {
                    pictureGridCaptionRow
                        .padding(.horizontal, ExperienceSpacing.md)

                    LazyVGrid(columns: tradeGridColumns, spacing: 2) {
                        ForEach(viewModel.gridItems) { item in
                            ProfileTradeGridTile(
                                summary: item.summary,
                                imagePipeline: imagePipeline,
                                engagementStore: engagementStore,
                                onOpen: { viewModel.openTrade(item) }
                            )
                            .id(item.id)
                            .firstTradeDetailCoachmarkAnchor(for: item.id)
                            .task {
                                await viewModel.loadMoreIfNeeded(currentTradeID: item.id)
                            }
                            .accessibilityIdentifier("trades.grid.\(item.id.rawValue)")
                        }
                    }
                }

                if viewModel.isLoadingMore {
                    HStack {
                        Spacer()
                        ExperienceIndeterminateProgress()
                        Spacer()
                    }
                    .padding(.vertical, ExperienceSpacing.sm)
                }

                if let message = viewModel.paginationErrorMessage {
                    Text(message)
                        .experienceStyle(.footnote, color: colors.secondaryText)
                        .padding(.horizontal, ExperienceSpacing.md)
                }
            }
            .padding(.bottom, ExperienceSpacing.xxxl)
        }
        .scrollBounceBehavior(.basedOnSize, axes: .vertical)
        .accessibilityIdentifier("trades.pictureGrid")
    }

    private var pictureGridCaptionRow: some View {
        HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.xxs) {
            Text(viewModel.gridResultCountLabel)
                .experienceStyle(.footnote, color: colors.secondaryText)
            Text("•")
                .experienceStyle(.footnote, color: colors.tertiaryText)
            Text("Tap a screenshot to open trade details")
                .experienceStyle(.caption, color: colors.tertiaryText)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("trades.gridCaption")
    }

    private var listBody: some View {
        List {
            Section {
                TradeHistoryFilterBar(viewModel: viewModel, browseLayout: $browseLayout)
                    .listRowInsets(EdgeInsets(
                        top: ExperienceSpacing.sm,
                        leading: ExperienceSpacing.md,
                        bottom: ExperienceSpacing.xxs,
                        trailing: ExperienceSpacing.md
                    ))
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)

                if !viewModel.activeChips.isEmpty {
                    chipStrip
                        .listRowInsets(EdgeInsets(
                            top: 0,
                            leading: ExperienceSpacing.md,
                            bottom: ExperienceSpacing.xxs,
                            trailing: ExperienceSpacing.md
                        ))
                        .listRowBackground(Color.clear)
                        .listRowSeparator(.hidden)
                }

                if !viewModel.displayItems.isEmpty {
                    listCaptionRow
                }

                if viewModel.items.isEmpty {
                    tradesResultsEmptyContent
                        .listRowInsets(EdgeInsets(
                            top: ExperienceSpacing.sm,
                            leading: ExperienceSpacing.md,
                            bottom: ExperienceSpacing.md,
                            trailing: ExperienceSpacing.md
                        ))
                        .listRowBackground(Color.clear)
                        .listRowSeparator(.hidden)
                }

                ForEach(viewModel.displayItems) { displayItem in
                    let item = displayItem.representative
                    TradeJournalCard(
                        item: item,
                        accountName: viewModel.displayAccountTitle(for: item.accountID),
                        copyTradeOwnerDisplay: displayItem.copyTradeOwnerDisplay,
                        contentLayout: .tradesList,
                        imagePipeline: imagePipeline,
                        onOpen: { viewModel.openTrade(item) },
                        onShare: { viewModel.shareTrade(item) },
                        onEdit: { viewModel.editTrade(item) },
                        onDelete: { viewModel.requestDelete(item) }
                    )
                    .id(item.id)
                    .firstTradeDetailCoachmarkAnchor(for: item.id)
                    .listRowInsets(EdgeInsets(
                        top: ExperienceSpacing.xxs,
                        leading: ExperienceSpacing.md,
                        bottom: ExperienceSpacing.xs,
                        trailing: ExperienceSpacing.md
                    ))
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                    .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                        Button(role: .destructive) {
                            viewModel.requestDelete(item)
                        } label: {
                            Label("Delete", systemImage: "trash")
                        }
                        Button {
                            viewModel.editTrade(item)
                        } label: {
                            Label("Edit", systemImage: "square.and.pencil")
                        }
                        .tint(colors.accent)
                    }
                    .onAppear {
                        Task { await viewModel.loadMoreIfNeeded(currentTradeID: item.id) }
                    }
                    .accessibilityIdentifier("trades.row.\(item.id.rawValue)")
                }

                if viewModel.isLoadingMore {
                    HStack {
                        Spacer()
                        ExperienceIndeterminateProgress()
                        Spacer()
                    }
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                }

                if let message = viewModel.paginationErrorMessage {
                    Text(message)
                        .experienceStyle(.footnote, color: colors.secondaryText)
                        .listRowBackground(Color.clear)
                }
            }
        }
        .experiencePlainListStyle()
    }

    @ViewBuilder
    private var tradesResultsEmptyContent: some View {
        if viewModel.isEmptyJournal {
            ExperienceCompactEmptyState(
                icon: .trades,
                title: "No trades yet",
                message: "Log a trade to start building your journal.",
                actionTitle: "Add Trade",
                action: { viewModel.addTrade() },
                accessibilityIdentifier: "trades.empty.journal"
            )
        } else if viewModel.isEmptyFiltered {
            ExperienceCompactEmptyState(
                icon: .search,
                title: "No trades match these filters.",
                message: nil,
                actionTitle: "Clear Filters",
                action: { viewModel.clearAllFilters() },
                accessibilityIdentifier: "trades.empty.filtered"
            )
        }
    }

    private var chipStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: ExperienceSpacing.xs) {
                ForEach(viewModel.activeChips) { chip in
                    Button {
                        viewModel.removeChip(chip)
                    } label: {
                        HStack(spacing: 4) {
                            Text(chip.title)
                                .experienceStyle(.caption, color: colors.primaryText)
                            Image(systemName: "xmark")
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(colors.secondaryText)
                        }
                        .padding(.horizontal, ExperienceSpacing.sm)
                        .padding(.vertical, 6)
                        .experienceFilterCapsule()
                    }
                    .buttonStyle(.experiencePlain)
                    .accessibilityLabel("Remove \(chip.title) filter")
                }
                if viewModel.showsClearAllChips {
                    Button {
                        viewModel.clearAllFilters()
                    } label: {
                        Text("Clear All")
                            .experienceStyle(.caption, color: colors.accent)
                    }
                    .buttonStyle(.experiencePlain)
                    .accessibilityIdentifier("trades.clearAll")
                }
            }
        }
        .accessibilityIdentifier("trades.activeFilters")
    }

    private var listCaptionRow: some View {
        HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.xxs) {
            Text(viewModel.resultCountLabel)
                .experienceStyle(.footnote, color: colors.secondaryText)
            Text("•")
                .experienceStyle(.footnote, color: colors.tertiaryText)
            Text("Click on a trade to see more information")
                .experienceStyle(.caption, color: colors.tertiaryText)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .listRowInsets(EdgeInsets(
            top: 0,
            leading: ExperienceSpacing.md,
            bottom: ExperienceSpacing.xxs,
            trailing: ExperienceSpacing.md
        ))
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("trades.listCaption")
    }
}

private struct TradeHistoryShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
