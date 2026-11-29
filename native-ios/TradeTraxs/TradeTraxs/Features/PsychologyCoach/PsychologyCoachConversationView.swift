import SwiftUI

/// Full-screen Psychology Coach thread — layout parity with ``GeneralTradeAIConversationView``.
struct PsychologyCoachConversationView: View {
    @Bindable var viewModel: PsychologyCoachViewModel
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
                            introTitle: PsychologyCoachSuggestedQuestions.introTitle,
                            introBody: PsychologyCoachSuggestedQuestions.introBody,
                            starters: PsychologyCoachSuggestedQuestions.starters,
                            isDisabled: viewModel.isLoading,
                            accessibilityRootID: "psychologyCoach",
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
                HStack(alignment: .firstTextBaseline) {
                    Text(error)
                        .experienceStyle(.caption, color: colors.error)
                    Spacer()
                    if viewModel.pendingRetrySendText != nil {
                        Button("Try again") {
                            Task { await viewModel.retryLastFailedSend() }
                        }
                        .font(.system(.caption, design: .default).weight(.semibold))
                        .foregroundStyle(colors.accent)
                    }
                }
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
            if !viewModel.isConversationScopeHydrating {
                ExperiencePinnedAnalyticsFilterBar {
                    if viewModel.isScopeLocked {
                        AICoachScopeLockIndicator(
                            label: viewModel.lockedScopeLabel,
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
                .accessibilityIdentifier("psychologyCoach.scopeFilters")
            }
        }
        .toolbar(.hidden, for: .tabBar)
    }

    private var composer: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            ForEach(viewModel.pendingAttachedTrades, id: \.id) { staged in
                if let pipeline = imagePipeline {
                    MessageComposerTradeStagingRow(
                        trade: staged,
                        imagePipeline: pipeline,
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