import SwiftUI

/// Full-screen General Trade AI thread — layout parity with ``TradeAIConversationView``.
struct GeneralTradeAIConversationView: View {
    @Bindable var viewModel: GeneralTradeAICoachViewModel
    let imagePipeline: (any ImagePipeline)?
    let navigationCoordinator: NavigationCoordinator

    @State private var scrollPosition: String?

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                    if viewModel.isLoadingHistory && viewModel.messages.isEmpty {
                        ExperienceIndeterminateProgress()
                            .padding(.top, ExperienceSpacing.sm)
                    }

                    if viewModel.showsConversationStarters {
                        AICoachSuggestedQuestionsSection(
                            introTitle: GeneralTradeAISuggestedQuestions.introTitle,
                            introBody: GeneralTradeAISuggestedQuestions.introBody,
                            starters: GeneralTradeAISuggestedQuestions.starters,
                            isDisabled: viewModel.isLoading,
                            accessibilityRootID: "generalTradeAI",
                            onSelect: { question in
                                Task { await viewModel.submitSuggestedQuestion(question) }
                            }
                        )
                    }

                    ForEach(viewModel.messages) { message in
                        TradeAIMessageCard(
                            message: message,
                            imagePipeline: imagePipeline,
                            tradeForAttachment: { viewModel.tradeForAttachment($0) },
                            onOpenTrade: { tradeID in
                                navigationCoordinator.pushHome(.tradeDetail(tradeID))
                            },
                            renderingMode: .preferMarkdown
                        )
                        .id(message.id)
                    }
                }
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.vertical, ExperienceSpacing.sm)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .aiCoachConversationMessageScroll()
            .scrollPosition(id: $scrollPosition, anchor: .bottom)
            .onChange(of: viewModel.messages.count) { _, count in
                guard count > 0 else { return }
                scrollPosition = viewModel.messages.last?.id
            }

            if let error = viewModel.errorMessage {
                Text(error)
                    .experienceStyle(.caption, color: colors.error)
                    .padding(.horizontal, ExperienceSpacing.md)
            }

            if viewModel.isLoading {
                AICoachTypingIndicator()
            }

            if let persistError = viewModel.persistErrorMessage {
                HStack {
                    Text(persistError)
                        .experienceStyle(.caption, color: colors.secondaryText)
                    Spacer()
                    Button("Retry Save") {
                        Task { await viewModel.retryPersistIfNeeded() }
                    }
                    .font(.system(.caption, design: .default).weight(.semibold))
                    .foregroundStyle(colors.accent)
                }
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.bottom, ExperienceSpacing.xs)
            }

            composer
        }
        .aiCoachConversationRootChrome()
        .safeAreaInset(edge: .top, spacing: 0) {
            pinnedScopeFilterBar
        }
        .toolbar(.hidden, for: .tabBar)
    }

    private var pinnedScopeFilterBar: some View {
        Group {
            if viewModel.isConversationScopeHydrating {
                EmptyView()
            } else {
                scopeFilterBarContent
            }
        }
    }

    private var scopeFilterBarContent: some View {
        ExperiencePinnedAnalyticsFilterBar {
            if viewModel.isScopeFilterLocked {
                AICoachScopeLockIndicator(
                    label: viewModel.lockedScopeLabel ?? "Scope locked for this conversation",
                    detailLabel: viewModel.lockedScopeDetailLabel
                )
            } else {
                TradingRulesAnalyticsFilterBar(
                    scope: viewModel.scopeController,
                    onManageAccounts: {
                        navigationCoordinator.pushHome(.settings(.tradingAccounts))
                    },
                    onFiltersTap: {
                        viewModel.scopeController.prepareDraftScopeFilters()
                        viewModel.scopeController.showsFiltersSheet = true
                    }
                )
            }
        }
        .accessibilityIdentifier("generalTradeAI.scopeFilters")
    }

    private var composer: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            ForEach(viewModel.pendingAttachedTrades, id: \.id) { staged in
                if let imagePipeline {
                    MessageComposerTradeStagingRow(
                        trade: staged,
                        imagePipeline: imagePipeline,
                        onRemove: { viewModel.removeStagedTrade(staged.id) }
                    )
                }
            }
            AITradeCoachComposerBar(
                draft: $viewModel.draft,
                isLoading: viewModel.isLoading,
                showsTradeAttach: true,
                stagedTrade: nil,
                pendingImageData: viewModel.pendingAttachmentData,
                imagePipeline: imagePipeline,
                onSend: { Task { await viewModel.send() } },
                onRemoveTrade: {},
                onRemoveImage: { viewModel.pendingAttachmentData = nil },
                onAttachTrade: { viewModel.presentTradePicker() },
                onPickedImage: { data in
                    viewModel.pendingAttachmentData = data
                    viewModel.pendingAttachmentMime = "image/jpeg"
                }
            )
        }
    }
}