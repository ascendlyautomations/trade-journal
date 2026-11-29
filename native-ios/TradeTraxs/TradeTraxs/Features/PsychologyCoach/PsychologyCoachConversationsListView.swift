import SwiftUI

struct PsychologyCoachConversationsListView: View {
    @Bindable var viewModel: PsychologyCoachViewModel

    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        List {
            if viewModel.sortedPsychologyConversations.isEmpty {
                Text("No conversations yet.")
                    .experienceStyle(.subheadline, color: colors.secondaryText)
                    .listRowBackground(Color.clear)
            } else {
                AICoachConversationInboxListContent(
                    items: viewModel.sortedPsychologyConversations,
                    activeConversationID: viewModel.conversationID,
                    isSelectMode: $viewModel.isConversationSelectMode,
                    selectedIDs: $viewModel.selectedConversationIDs,
                    defaultTitle: "Psychology Coach",
                    showsDetailedRows: true,
                    onRename: { viewModel.presentRename(for: $0) },
                    onOpen: { id in
                        Task {
                            await viewModel.selectConversation(id)
                            dismiss()
                        }
                    },
                    onRequestDelete: { viewModel.requestDeleteConversation($0) }
                )
            }
        }
        .experiencePlainListStyle()
        .aiCoachConversationListCanvas(presentation: .navigationPush)
        .aiCoachConversationListNavigationTitle(
            "AI Conversations",
            isSelectMode: viewModel.isConversationSelectMode
        )
        .toolbar {
            AICoachConversationListToolbar(
                isSelectMode: $viewModel.isConversationSelectMode,
                totalCount: viewModel.sortedPsychologyConversations.count,
                showsNewConversation: true,
                onNewConversation: {
                    dismiss()
                    DispatchQueue.main.async {
                        viewModel.showsNewConversationSheet = true
                    }
                },
                onSelectAll: {
                    viewModel.selectAllListedConversations(viewModel.sortedPsychologyConversations)
                },
                onDeselectAll: viewModel.deselectAllConversations
            )
        }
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
        .sheet(isPresented: $viewModel.showsRenameSheet) {
            AICoachRenameConversationSheet(
                title: $viewModel.renameDraft,
                isSaveDisabled: viewModel.renameDraft
                    .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    || viewModel.isRenamingConversation,
                onCancel: {
                    viewModel.showsRenameSheet = false
                    viewModel.renameTargetID = nil
                },
                onSave: { Task { await viewModel.submitRename() } }
            )
        }
        .onDisappear {
            viewModel.beginRenameIfPending()
        }
    }
}