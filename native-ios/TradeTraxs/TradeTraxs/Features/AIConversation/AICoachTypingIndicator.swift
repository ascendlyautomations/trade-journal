import SwiftUI

/// Subtle “typing” row above the coach composer while a turn is in flight.
struct AICoachTypingIndicator: View {
    private let label = "Trade AI is typing..."

    @Environment(\.themeColors) private var colors
    @State private var phase: CGFloat = 0

    var body: some View {
        HStack(spacing: ExperienceSpacing.xs) {
            TypingDots(phase: phase)
            Text(label)
                .experienceStyle(.footnote, color: colors.secondaryText)
                .lineLimit(1)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.xs)
        .accessibilityLabel(label)
        .accessibilityIdentifier("aiCoach.typingIndicator")
        .onAppear {
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) {
                phase = 1
            }
        }
    }
}

private struct TypingDots: View {
    let phase: CGFloat

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(spacing: 4) {
            ForEach(0 ..< 3, id: \.self) { index in
                Circle()
                    .fill(colors.secondaryText.opacity(0.55 + 0.35 * dotOpacity(index: index)))
                    .frame(width: 5, height: 5)
            }
        }
    }

    private func dotOpacity(index: Int) -> CGFloat {
        let offset = CGFloat(index) * 0.22
        return max(0, sin((phase + offset) * .pi))
    }
}