import SwiftUI

extension View {
    func aiCoachDeleteConversationErrorAlert(
        message: Binding<String?>
    ) -> some View {
        alert(
            "Couldn't Delete Conversation",
            isPresented: Binding(
                get: { message.wrappedValue != nil },
                set: { presented in
                    if !presented { message.wrappedValue = nil }
                }
            )
        ) {
            Button("OK", role: .cancel) {
                message.wrappedValue = nil
            }
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }

    func aiCoachBulkDeleteConversationsConfirmation(
        isPresented: Binding<Bool>,
        count: Int,
        isDeleting: Bool,
        onConfirm: @escaping () -> Void
    ) -> some View {
        alert(
            "Delete \(count) Chat\(count == 1 ? "" : "s")?",
            isPresented: isPresented
        ) {
            Button("Cancel", role: .cancel) {}
            Button(isDeleting ? "Deleting…" : "Delete", role: .destructive) {
                onConfirm()
            }
            .disabled(isDeleting)
        } message: {
            Text("This permanently deletes the selected conversations and their messages.")
        }
    }

    func aiCoachBulkDeleteConversationsResultAlert(
        message: Binding<String?>
    ) -> some View {
        alert(
            "Some conversations could not be deleted",
            isPresented: Binding(
                get: { message.wrappedValue != nil },
                set: { presented in
                    if !presented { message.wrappedValue = nil }
                }
            )
        ) {
            Button("OK", role: .cancel) {
                message.wrappedValue = nil
            }
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }

    func aiCoachRenameConversationErrorAlert(
        message: Binding<String?>
    ) -> some View {
        alert(
            "Couldn't Rename Conversation",
            isPresented: Binding(
                get: { message.wrappedValue != nil },
                set: { presented in
                    if !presented { message.wrappedValue = nil }
                }
            )
        ) {
            Button("OK", role: .cancel) {
                message.wrappedValue = nil
            }
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}