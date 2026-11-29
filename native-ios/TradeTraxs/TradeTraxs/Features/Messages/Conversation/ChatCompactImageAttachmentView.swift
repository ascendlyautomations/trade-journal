import SwiftUI

/// Compact inline chat photo — same footprint as livestream broadcast chat.
struct ChatCompactImageAttachmentView: View {
    let reference: MediaReference
    let imagePipeline: any ImagePipeline
    var accessibilityIdentifier: String = "conversation.bubble.image"
    var alignment: Alignment = .leading

    var body: some View {
        AspectFitMediaView(
            reference: reference,
            purpose: .tradeScreenshot,
            imagePipeline: imagePipeline,
            accessibilityIdentifier: accessibilityIdentifier,
            emptyIcon: .photo,
            allowsFullResolutionViewer: true,
            maxDisplayHeightOverride: ChatCompactImageMetrics.maxHeight,
            loadingPlaceholderHeightOverride: ChatCompactImageMetrics.placeholderHeight,
            layoutWidth: ChatCompactImageMetrics.maxWidth
        )
        .clipShape(RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous))
        .frame(width: ChatCompactImageMetrics.maxWidth, alignment: alignment)
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// Matches ``BroadcastChatAttachmentPolicy`` chat image footprint (livestream reference).
enum ChatCompactImageMetrics {
    static let maxWidth: CGFloat = 160
    static let maxHeight: CGFloat = 120
    static let placeholderHeight: CGFloat = 90
}