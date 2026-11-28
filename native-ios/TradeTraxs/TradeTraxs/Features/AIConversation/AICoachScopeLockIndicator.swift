import SwiftUI

/// Subtle lock hint when conversation scope filters are frozen.
struct AICoachScopeLockIndicator: View {
    let label: String

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(spacing: ExperienceSpacing.xxs) {
            Image(systemName: "lock.fill")
                .font(.system(size: 10, weight: .semibold))
            Text(label)
                .experienceStyle(.caption2, color: colors.secondaryText)
                .lineLimit(1)
        }
        .padding(.horizontal, ExperienceSpacing.xs)
        .padding(.vertical, 4)
        .background(colors.fillSecondary, in: Capsule())
        .accessibilityLabel("Scope locked. \(label)")
    }
}