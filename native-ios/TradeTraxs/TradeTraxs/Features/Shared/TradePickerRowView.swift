import SwiftUI

/// Compact trade row for picker sheets, thumbnail + ticker/side, PnL, timestamp.
struct TradePickerRowView: View {
    let trade: Trade
    let imagePipeline: any ImagePipeline
    var isSelected: Bool = false
    var showsSelectionCheckmark: Bool = false
    var isDisabled: Bool = false
    var accountTitle: String?
    var showsExistingConversationBadge: Bool = false

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(alignment: .center, spacing: ExperienceSpacing.sm) {
            if showsSelectionCheckmark {
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(
                        isDisabled
                            ? colors.tertiaryText
                            : (isSelected ? colors.accent : colors.secondaryText)
                    )
                    .accessibilityHidden(true)
            }
            TradePreviewThumbnail(
                trade: trade,
                imagePipeline: imagePipeline,
                size: .compact
            )
            .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 4) {
                Text("\(TradeDisplay.tickerText(trade.symbol)) · \(TradeDisplay.sideTitle(trade.side))")
                    .experienceStyle(.headline, color: colors.primaryText)
                    .lineLimit(1)

                Text(TradeDisplay.pnlText(trade.realizedPnL))
                    .experienceStyle(
                        .subheadline,
                        color: pnlColor(for: trade.realizedPnL)
                    )
                    .lineLimit(1)

                Text(TradeDisplay.dateTimeText(trade.entryAt))
                    .experienceStyle(.caption2, color: colors.tertiaryText)
                    .lineLimit(1)

                if let accountTitle, !accountTitle.isEmpty {
                    Text(accountTitle)
                        .experienceStyle(.caption2, color: colors.secondaryText)
                        .lineLimit(1)
                }

                if showsExistingConversationBadge {
                    Text("Conversation exists")
                        .experienceStyle(.caption2, color: colors.accent)
                        .lineLimit(1)
                } else if trade.visibility == .private {
                    Text("Private")
                        .experienceStyle(.caption2, color: colors.secondaryText)
                        .lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 2)
        .opacity(isDisabled ? 0.55 : 1)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func pnlColor(for money: Money?) -> Color {
        guard let amount = money?.amount else { return colors.secondaryText }
        return amount >= 0 ? colors.profit : colors.loss
    }
}
