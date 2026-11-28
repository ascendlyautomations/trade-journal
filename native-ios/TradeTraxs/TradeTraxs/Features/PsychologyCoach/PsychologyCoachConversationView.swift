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

                    if viewModel.isLoading && !viewModel.messages.isEmpty {
                        ExperienceIndeterminateProgress()
                            .padding(.top, ExperienceSpacing.xs)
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

            composer
        }
        .aiCoachConversationRootChrome()
        .safeAreaInset(edge: .top, spacing: 0) {
            if viewModel.isScopeLocked {
                ExperiencePinnedAnalyticsFilterBar {
                    AICoachScopeLockIndicator(label: viewModel.lockedScopeLabel)
                }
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