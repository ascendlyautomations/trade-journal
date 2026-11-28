import SwiftUI

/// Empty-state intro and tappable starters shared by General Trade AI and Psychology Coach.
struct AICoachSuggestedQuestionsSection: View {
    let introTitle: String
    let introBody: String
    let starters: [String]
    let isDisabled: Bool
    /// Prefix for accessibility identifiers, e.g. `generalTradeAI` or `psychologyCoach`.
    let accessibilityRootID: String
    let onSelect: (String) -> Void

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            intro
            questionList
        }
    }

    private var intro: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            Text(introTitle)
                .experienceStyle(.headline, color: colors.primaryText)
            Text(introBody)
                .experienceStyle(.subheadline, color: colors.secondaryText)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, ExperienceSpacing.sm)
        .accessibilityIdentifier("\(accessibilityRootID).emptyState.intro")
    }

    private var questionList: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            Text("Suggested questions")
                .experienceStyle(.caption2, color: colors.secondaryText)
                .textCase(.uppercase)
                .tracking(0.35)
                .padding(.top, ExperienceSpacing.xs)

            ForEach(Array(starters.enumerated()), id: \.offset) { index, question in
                Button {
                    onSelect(question)
                } label: {
                    Text(question)
                        .experienceStyle(.subheadline, color: colors.primaryText)
                        .multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, ExperienceSpacing.md)
                        .padding(.vertical, 10)
                        .background(
                            colors.fillSecondary,
                            in: RoundedRectangle(cornerRadius: ExperienceRadius.sm, style: .continuous)
                        )
                }
                .buttonStyle(.experiencePlain)
                .disabled(isDisabled)
                .accessibilityIdentifier("\(accessibilityRootID).starter.\(index)")
            }
        }
        .accessibilityIdentifier("\(accessibilityRootID).suggestedQuestions")
    }
}