import SwiftUI

struct PsychologyCoachConversationsListView: View {
    @Bindable var viewModel: PsychologyCoachViewModel

    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss
    @State private var isEditing = false

    var body: some View {
        List {
            if viewModel.sortedPsychologyConversations.isEmpty {
                Text("No conversations yet.")
                    .experienceStyle(.subheadline, color: colors.secondaryText)
            } else {
                ForEach(viewModel.sortedPsychologyConversations) { item in
                    HStack(spacing: ExperienceSpacing.sm) {
                        if isEditing {
                            Button { viewModel.presentRename(for: item) } label: {
                                Image(systemName: "pencil")
                                    .foregroundStyle(colors.secondaryText)
                            }
                            .buttonStyle(.experiencePlain)
                            Button { viewModel.requestDeleteConversation(item.id) } label: {
                                Image(systemName: "trash")
                                    .foregroundStyle(colors.error)
                            }
                            .buttonStyle(.experiencePlain)
                        }
                        Button {
                            guard !isEditing else { return }
                            Task {
                                await viewModel.selectConversation(item.id)
                                dismiss()
                            }
                        } label: {
                            Text(item.title ?? "Psychology Coach")
                                .experienceStyle(.body, color: colors.primaryText)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .buttonStyle(.experiencePlain)
                        .disabled(isEditing)
                    }
                    .listRowBackground(colors.fillSecondary)
                    .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                        Button(role: .destructive) {
                            viewModel.requestDeleteConversation(item.id)
                        } label: {
                            Label("Delete", systemImage: "trash")
                        }
                    }
                }
            }
        }
        .experienceNavigationTitle("AI Conversations")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(isEditing ? "Done" : "Edit") { isEditing.toggle() }
            }
        }
    }
}