import SwiftUI

/// Read-only sample AI coach thread — no ViewModels, repositories, or session stores.
struct AICoachSamplePreviewView: View {
    let coach: AICoachKind

    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    private let messages: [TradeAIMessage]

    init(coach: AICoachKind) {
        self.coach = coach
        self.messages = AICoachSamplePreviewCatalog.messages(for: coach)
    }

    private var canPresentPaywall: Bool {
        ProMonetizationPolicy.canPresentProPaywall(
            demoModeActive: ExploreModeSupport.isActive,
            enforcement: IosSubscriptionReleaseConfiguration.entitlementEnforcementEnabled,
            paywallEnabled: IosSubscriptionReleaseConfiguration.iosPaywallEnabled
        )
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                exampleBanner
                staticScopeBar

                ScrollView {
                    LazyVStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                        if coach == .individualTrade {
                            sampleTradeContextCard
                        }

                        ForEach(messages) { message in
                            TradeAIMessageCard(
                                message: message,
                                imagePipeline: nil,
                                showsTradeAttachments: false,
                                tradeForAttachment: nil,
                                onOpenTrade: nil,
                                renderingMode: .preferMarkdown
                            )
                            .id(message.id)
                        }
                    }
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.vertical, ExperienceSpacing.sm)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .aiCoachConversationMessageScroll()

                unlockFooter
            }
            .aiCoachConversationRootChrome()
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button {
                        AICoachLockedCoordinator.shared.dismissSamplePreview()
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(colors.secondaryText)
                    }
                    .accessibilityLabel("Close example")
                    .accessibilityIdentifier("aiCoach.sample.close")
                }
            }
            .experienceNavigationTitle(coach.navigationTitle)
            .navigationBarTitleDisplayMode(.inline)
        }
    }

    private var exampleBanner: some View {
        HStack(spacing: ExperienceSpacing.xs) {
            Image(systemName: "text.bubble")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.accent)
            Text(MonetizationPlanCopy.aiCoachExampleConversationLabel)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(colors.primaryText)
            Spacer(minLength: 0)
            Text(MonetizationPlanCopy.tradeDetailSampleDataBadge.uppercased())
                .font(.system(.caption2, design: .rounded).weight(.semibold))
                .foregroundStyle(colors.tertiaryText)
                .padding(.horizontal, 8)
                .padding(.vertical, 3)
                .background(colors.fillSecondary, in: Capsule())
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.surfacePrimary)
        .overlay(alignment: .bottom) {
            colors.separator.frame(height: ExperienceBorder.hairline)
        }
        .accessibilityIdentifier("aiCoach.sample.banner")
    }

    private var staticScopeBar: some View {
        ExperiencePinnedAnalyticsFilterBar {
            AICoachScopeLockIndicator(
                label: coach.scopeLabel,
                detailLabel: coach.scopeDetail
            )
        }
    }

    private var sampleTradeContextCard: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            HStack {
                Text("NQ")
                    .font(.headline.weight(.bold).monospacedDigit())
                Text("Long")
                    .experienceStyle(.caption, color: colors.secondaryText)
                Spacer()
                Text("+$420")
                    .font(.subheadline.weight(.semibold).monospacedDigit())
                    .foregroundStyle(colors.profit)
            }
            HStack(spacing: ExperienceSpacing.md) {
                Text("2.4R")
                    .experienceStyle(.caption, color: colors.secondaryText)
                Text("42m hold")
                    .experienceStyle(.caption, color: colors.secondaryText)
                Text("NY AM")
                    .experienceStyle(.caption, color: colors.secondaryText)
            }
        }
        .padding(ExperienceSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.fillPrimary, in: RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous))
        .accessibilityIdentifier("aiCoach.sample.tradeContext")
    }

    private var unlockFooter: some View {
        Group {
            if canPresentPaywall {
                Button {
                    ExperienceHaptics.play(.selection)
                    AICoachLockedCoordinator.shared.unlockFromSamplePreview()
                    dismiss()
                } label: {
                    Text(MonetizationPlanCopy.aiCoachUnlockButtonTitle)
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .buttonBorderShape(.roundedRectangle(radius: ExperienceRadius.sm))
                .tint(colors.accent)
                .accessibilityIdentifier("aiCoach.sample.unlock")
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.top, ExperienceSpacing.sm)
                .padding(.bottom, ExperienceSpacing.md)
                .frame(maxWidth: .infinity)
                .background(colors.surfacePrimary)
            }
        }
    }
}