import SwiftUI

struct BroadcastProgramVideoPlaceholderOverlay: View {
    let presentation: BroadcastProgramVideoPlaceholderPresentation
    var compact: Bool = false
    var onRetryVideo: (() -> Void)? = nil
    @Environment(\.themeColors) private var colors

    var body: some View {
        ZStack {
            Color.black.opacity(0.88)
            VStack(spacing: compact ? ExperienceSpacing.xxs : ExperienceSpacing.sm) {
                if presentation.showsSpinner {
                    if compact {
                        ExperienceIndeterminateProgress(controlSize: .regular, tint: .white)
                            .scaleEffect(0.85)
                    } else {
                        ExperienceLoadingSpinner(label: presentation.accessibilityLabel, tint: .white)
                    }
                }
                if !compact, !presentation.title.isEmpty {
                    Text(presentation.title)
                        .font(.system(.subheadline, design: .rounded).weight(.medium))
                        .foregroundStyle(Color.white.opacity(0.88))
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, ExperienceSpacing.md)
                }
                if presentation.showsRetryVideo, let onRetryVideo, !compact {
                    Button("Retry Video", action: onRetryVideo)
                        .buttonStyle(.borderedProminent)
                        .tint(colors.accent)
                        .accessibilityIdentifier("tradeRooms.broadcast.video.retry")
                }
            }
        }
        .allowsHitTesting(presentation.showsRetryVideo)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(presentation.accessibilityLabel)
        .accessibilityIdentifier("tradeRooms.broadcast.video.placeholder")
    }
}