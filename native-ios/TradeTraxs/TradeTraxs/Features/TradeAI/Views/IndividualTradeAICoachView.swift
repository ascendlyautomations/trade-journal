import SwiftUI

/// Hub list for trade-scoped Trade AI threads (one conversation per trade).
struct IndividualTradeAICoachView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var viewModel: IndividualTradeAICoachViewModel
    @State private var tradeSelectStore: AICoachTradePickerStore?
    @State private var showsTradeSelect = false
    @State private var isPreparingTradeSelect = false
    @Environment(\.themeColors) private var colors

    init(data: DataEnvironment, navigationCoordinator: NavigationCoordinator) {
        self.data = data
        self.navigationCoordinator = navigationCoordinator
        _viewModel = State(
            initialValue: IndividualTradeAICoachViewModel(
                ai: data.ai,
                trades: data.trades,
                detailCache: data.detailCache
            )
        )
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle where viewModel.sortedTradeConversations.isEmpty,
                 .loading where viewModel.sortedTradeConversations.isEmpty:
                VStack {
                    ExperienceIndeterminateProgress()
                        .padding(.top, ExperienceSpacing.lg)
                    Spacer()
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            case .failed(let message) where viewModel.sortedTradeConversations.isEmpty:
                VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                    Text("Couldn't load conversations")
                        .experienceStyle(.headline)
                    Text(message)
                        .experienceStyle(.body, color: colors.secondaryText)
                    ExperienceButton(title: "Try again", kind: .primary) {
                        Task { await viewModel.bootstrap() }
                    }
                }
                .padding(ExperienceSpacing.md)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            default:
                conversationList
            }
        }
        .aiCoachConversationRootChrome()
        .aiCoachConversationListNavigationTitle(
            "Individual Trade AI",
            isSelectMode: viewModel.isConversationSelectMode
        )
        .toolbar {
            if viewModel.isConversationSelectMode {
                AICoachConversationListToolbar(
                    isSelectMode: $viewModel.isConversationSelectMode,
                    totalCount: viewModel.sortedTradeConversations.count,
                    onSelectAll: {
                        viewModel.selectAllListedConversations(viewModel.sortedTradeConversations)
                    },
                    onDeselectAll: viewModel.deselectAllConversations
                )
            } else {
                ToolbarItem(placement: .topBarTrailing) {
                    HStack(spacing: ExperienceSpacing.xxs) {
                        if !viewModel.sortedTradeConversations.isEmpty {
                            Button("Select") {
                                ExperienceHaptics.play(.selection)
                                viewModel.isConversationSelectMode = true
                            }
                            .foregroundStyle(colors.accent)
                        }

                        Button {
                            ExperienceHaptics.play(.selection)
                            Task { await presentTradeSelect() }
                        } label: {
                            if isPreparingTradeSelect {
                                ProgressView()
                                    .controlSize(.small)
                            } else {
                                Image(systemName: "plus")
                                    .font(.system(size: 17, weight: .semibold))
                                    .foregroundStyle(colors.accent)
                            }
                        }
                        .disabled(isPreparingTradeSelect)
                        .accessibilityLabel("Start trade conversation")

                        AICoachCoachSwitcherMenu(current: .individualTrade) { surface in
                            switch surface {
                            case .individualTrade:
                                break
                            case .generalTrade:
                                AICoachNavigationSupport.switchCoach(
                                    to: .generalTradeCoach,
                                    navigationCoordinator: navigationCoordinator
                                )
                            case .psychology:
                                AICoachNavigationSupport.switchCoach(
                                    to: .psychologyCoach,
                                    navigationCoordinator: navigationCoordinator
                                )
                            }
                        }
                    }
                }
            }
        }
        .toolbar(.hidden, for: .tabBar)
        .navigationDestination(isPresented: $showsTradeSelect) {
            if let store = tradeSelectStore {
                IndividualTradeAITradeSelectView(
                    store: store,
                    imagePipeline: data.imagePipeline,
                    onSelect: { trade in
                        showsTradeSelect = false
                        let route = viewModel.openRoute(for: trade)
                        navigationCoordinator.pushHome(route)
                    }
                )
            } else {
                ExperienceLoadingSpinner(message: "Loading trades…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .task {
            await viewModel.bootstrap()
        }
        .refreshable {
            await viewModel.refreshConversations()
        }
        .alert("Delete Conversation?", isPresented: $viewModel.showsDeleteConversationConfirmation) {
            Button("Cancel", role: .cancel) {
                viewModel.cancelDeleteConversation()
            }
            Button(
                viewModel.isDeletingConversation ? "Deleting…" : "Delete",
                role: .destructive
            ) {
                Task { await viewModel.confirmDeleteConversation() }
            }
            .disabled(viewModel.isDeletingConversation)
        } message: {
            Text("This permanently deletes the conversation and its messages. Your trade journal entry is not affected.")
        }
        .aiCoachDeleteConversationErrorAlert(message: $viewModel.deleteConversationErrorMessage)
        .aiCoachBulkDeleteConversationsConfirmation(
            isPresented: $viewModel.showsBulkDeleteConfirmation,
            count: viewModel.pendingBulkDeleteIDs.count,
            isDeleting: viewModel.isBulkDeletingConversations,
            onConfirm: { Task { await viewModel.confirmBulkDeleteSelectedConversations() } }
        )
        .aiCoachBulkDeleteConversationsResultAlert(message: $viewModel.bulkDeleteResultMessage)
        .accessibilityIdentifier("individualTradeAI.hub")
    }

    private var conversationList: some View {
        List {
            if viewModel.sortedTradeConversations.isEmpty {
                VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
                    Text("No trade conversations yet")
                        .experienceStyle(.headline)
                    Text("Tap + to pick a trade and start analyzing it with Trade AI.")
                        .experienceStyle(.subheadline, color: colors.secondaryText)
                }
                .padding(.vertical, ExperienceSpacing.sm)
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            } else {
                AICoachIndividualTradeInboxListContent(
                    items: viewModel.sortedTradeConversations,
                    tradeSummary: { viewModel.tradeSummary(for: $0) },
                    isSelectMode: $viewModel.isConversationSelectMode,
                    selectedIDs: $viewModel.selectedConversationIDs,
                    onOpen: { item in
                        guard let route = viewModel.openRoute(for: item) else { return }
                        navigationCoordinator.pushHome(route)
                    },
                    onRequestDelete: { viewModel.requestDeleteConversation($0) },
                    onEnterSelectMode: { viewModel.enterSelectMode(selecting: $0) }
                )
            }
        }
        .experiencePlainListStyle()
        .aiCoachConversationListCanvas(presentation: .navigationPush)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if viewModel.isConversationSelectMode, !viewModel.selectedConversationIDs.isEmpty {
                AICoachConversationBulkDeleteBar(
                    count: viewModel.selectedConversationIDs.count,
                    isDeleting: viewModel.isBulkDeletingConversations
                ) {
                    viewModel.requestBulkDeleteSelectedConversations()
                }
            }
        }
    }

    private func presentTradeSelect() async {
        guard !isPreparingTradeSelect else { return }
        isPreparingTradeSelect = true
        defer { isPreparingTradeSelect = false }

        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        guard let store = await AICoachTradePickerBootstrap.store(
            existing: tradeSelectStore,
            trades: data.trades,
            rpc: data.rpc,
            detailCache: data.detailCache,
            session: data.session,
            profileID: profileID,
            conversationTradeIDs: viewModel.tradeIDsWithConversations
        ) else {
            return
        }
        store.conversationTradeIDs = viewModel.tradeIDsWithConversations
        tradeSelectStore = store
        showsTradeSelect = true
    }
}