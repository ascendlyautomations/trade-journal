import SwiftUI

/// Shared full-screen pinch-zoom viewer (detail media, profile photos, shared DM media).
struct FullScreenZoomableImageViewer: View {
    enum CloseControlStyle {
        case done(title: String = "Done")
        case closeIcon
    }

    let reference: MediaReference?
    let purpose: ImagePurpose
    let imagePipeline: any ImagePipeline
    var navigationTitle: String = "Photo"
    var closeStyle: CloseControlStyle = .done()
    var closeAccessibilityIdentifier: String = "fullScreenImageViewer.close"
    var rootAccessibilityIdentifier: String? = nil

    @Environment(\.dismiss) private var dismiss
    @State private var zoomScale: CGFloat = 1

    var body: some View {
        NavigationStack {
            ZoomableAsyncImageView(
                reference: reference,
                purpose: purpose,
                imagePipeline: imagePipeline,
                maxPixelSize: nil,
                zoomScale: $zoomScale
            )
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.black.ignoresSafeArea())
            .experienceSwipeToDismiss(isEnabled: zoomScale <= 1.02) {
                dismiss()
            }
            .overlay(alignment: .topTrailing) {
                if case .closeIcon = closeStyle {
                    closeButton
                        .padding(.top, 8)
                        .padding(.trailing, 12)
                }
            }
            .experienceNavigationTitle(navigationTitle)
            .toolbar {
                if case .done = closeStyle {
                    ToolbarItem(placement: .topBarTrailing) {
                        closeButton
                    }
                }
            }
            .interactiveDismissDisabled(zoomScale > 1.02)
            .toolbarBackground(.hidden, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
        .accessibilityIdentifier(rootAccessibilityIdentifier ?? "")
        .presentationBackground(Color.black)
    }

    @ViewBuilder
    private var closeButton: some View {
        switch closeStyle {
        case .done(let title):
            Button(title) { dismiss() }
                .accessibilityIdentifier(closeAccessibilityIdentifier)
        case .closeIcon:
            Button {
                ExperienceHaptics.play(.selection)
                dismiss()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 32, height: 32)
                    .background(.white.opacity(0.18), in: Circle())
            }
            .buttonStyle(.experiencePlain)
            .accessibilityLabel("Close")
            .accessibilityIdentifier(closeAccessibilityIdentifier)
        }
    }
}