import SwiftUI

/// Subtle lock hint when conversation scope filters are frozen.
struct AICoachScopeLockIndicator: View {
    let label: String
    var detailLabel: String?

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(alignment: .center, spacing: ExperienceSpacing.xxs) {
            Image(systemName: "lock.fill")
                .font(.system(size: 10, weight: .semibold))
            VStack(alignment: .leading, spacing: 1) {
                Text(label)
                    .experienceStyle(.caption2, color: colors.secondaryText)
                    .lineLimit(2)
                if let detailLabel, !detailLabel.isEmpty {
                    Text(detailLabel)
                        .experienceStyle(.caption2, color: colors.tertiaryText)
                        .lineLimit(2)
                }
            }
        }
        .padding(.horizontal, ExperienceSpacing.xs)
        .padding(.vertical, 4)
        .background(colors.fillSecondary, in: Capsule())
        .accessibilityLabel(accessibilitySummary)
    }

    private var accessibilitySummary: String {
        if let detailLabel, !detailLabel.isEmpty {
            return "Scope locked. \(label). \(detailLabel)"
        }
        return "Scope locked. \(label)"
    }
}