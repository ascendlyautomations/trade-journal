import SwiftUI

/// AI-specific locked gate — TraxsPro purchase, isolated sample preview, or dismiss.
struct AICoachLockedGateSheet: View {
    let coach: AICoachKind

    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    private var canPresentPaywall: Bool {
        ProMonetizationPolicy.canPresentProPaywall(
            demoModeActive: ExploreModeSupport.isActive,
            enforcement: IosSubscriptionReleaseConfiguration.entitlementEnforcementEnabled,
            paywallEnabled: IosSubscriptionReleaseConfiguration.iosPaywallEnabled
        )
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                    MonetizationPlanPresentation.ProMarketingHeader(
                        title: MonetizationPlanCopy.aiCoachLockedTitle,
                        subtitle: MonetizationPlanCopy.aiCoachLockedSubtitle(for: coach)
                    )

                    MonetizationPlanPresentation.ProMarketingFeatureList(
                        highlights: MonetizationPlanCopy.aiCoachLockedHighlights,
                        compact: true,
                        showsDividers: true
                    )

                    VStack(spacing: ExperienceSpacing.sm) {
                        if canPresentPaywall {
                            Button {
                                ExperienceHaptics.play(.selection)
                                AICoachLockedCoordinator.shared.unlockFromLockedGate()
                                dismiss()
                            } label: {
                                Text(MonetizationPlanCopy.aiCoachUnlockButtonTitle)
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.borderedProminent)
                            .buttonBorderShape(.roundedRectangle(radius: ExperienceRadius.sm))
                            .tint(colors.accent)
                            .accessibilityIdentifier("aiCoach.locked.unlock")
                        }

                        Button {
                            ExperienceHaptics.play(.selection)
                            AICoachLockedCoordinator.shared.previewFromLockedGate()
                            dismiss()
                        } label: {
                            Text(MonetizationPlanCopy.aiCoachPreviewButtonTitle)
                                .font(.subheadline.weight(.semibold))
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                        .accessibilityIdentifier("aiCoach.locked.preview")

                        Button {
                            ExperienceHaptics.play(.selection)
                            AICoachLockedCoordinator.shared.dismissLockedGate()
                            dismiss()
                        } label: {
                            Text(MonetizationPlanCopy.aiCoachMaybeLaterButtonTitle)
                                .font(.subheadline.weight(.medium))
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.plain)
                        .foregroundStyle(colors.secondaryText)
                        .accessibilityIdentifier("aiCoach.locked.maybeLater")
                    }
                    .padding(.top, ExperienceSpacing.xs)

                    if !canPresentPaywall, IosSubscriptionReleaseConfiguration.entitlementEnforcementEnabled {
                        Text(MonetizationPlanCopy.aiCoachPaywallUnavailableFootnote)
                            .experienceStyle(.footnote, color: colors.tertiaryText)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    ComplianceDisclaimerFootnote(
                        text: ComplianceDisclaimerCopy.tradeAI,
                        showsTermsLink: true
                    )
                }
                .padding(ExperienceSpacing.md)
            }
            .background(colors.appBackground.ignoresSafeArea())
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button {
                        AICoachLockedCoordinator.shared.dismissLockedGate()
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(colors.secondaryText)
                    }
                    .accessibilityLabel("Close")
                }
            }
            .experienceNavigationTitle(MonetizationPlanCopy.aiCoachLockedTitle)
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}