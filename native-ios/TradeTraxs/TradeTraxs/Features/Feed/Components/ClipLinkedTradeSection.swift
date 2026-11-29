import SwiftUI

/// Compact linked-trade block for full-screen Clips overlays and clip detail.
struct ClipLinkedTradeSection: View {
    enum Style: Equatable {
        case clipsOverlay
        case detailBody
    }

    let trade: Trade
    var style: Style = .clipsOverlay
    /// Clip caption shown above this section, suppress duplicate trade description when identical.
    var displayedClipCaption: String? = nil
    let onOpen: () -> Void

    @Environment(\.themeColors) private var colors
    @Environment(\.experienceTheme) private var theme

    private static let descriptionLineLimit = 3
    private var fields: ClipLinkedTradePresentation.Fields {
        ClipLinkedTradePresentation.fields(for: trade)
    }

    var body: some View {
        Button(action: onOpen) {
            Group {
                switch style {
                case .clipsOverlay:
                    overlayContent
                case .detailBody:
                    detailCardContent
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.experiencePlain)
        .accessibilityLabel(
            ClipLinkedTradePresentation.accessibilitySummary(
                for: trade,
                description: Self.descriptionText(for: trade, clipCaption: displayedClipCaption)
            )
        )
        .accessibilityIdentifier("clips.linked.trade.\(trade.id.rawValue)")
    }

    /// Public caption first, then journal notes / preview when public text is absent.
    static func descriptionText(for trade: Trade, clipCaption: String? = nil) -> String? {
        let candidate =
            LinkedContentCaptionDedup.normalizedForComparison(trade.publicCaption)
            ?? LinkedContentCaptionDedup.normalizedForComparison(trade.notes)
            ?? LinkedContentCaptionDedup.normalizedForComparison(trade.notePreview)
        guard let candidate else { return nil }
        if LinkedContentCaptionDedup.shouldHideTradeDescription(
            displayedClipCaption: clipCaption,
            tradeDescription: candidate
        ) {
            return nil
        }
        return candidate
    }

    // MARK: - Detail card

    private var detailCardContent: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            HStack(spacing: ExperienceSpacing.xxs) {
                Text("Linked Trade")
                    .experienceStyle(.caption, color: colors.secondaryText)
                    .fontWeight(.semibold)
                Spacer(minLength: ExperienceSpacing.xs)
                Image(systemName: "chevron.right")
                    .font(ExperienceTypography.font(.caption2).weight(.semibold))
                    .foregroundStyle(colors.tertiaryText)
                    .accessibilityHidden(true)
            }

            detailHeadlineRow

            detailSideAndRealizedRrRow

            Text(fields.dateAndExecutionLine)
                .experienceStyle(.caption, color: colors.secondaryText)
                .lineLimit(2)
                .monospacedDigit()

            if let description = Self.descriptionText(for: trade, clipCaption: displayedClipCaption) {
                Text(description)
                    .experienceStyle(.subheadline, color: colors.primaryText)
                    .lineLimit(Self.descriptionLineLimit)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, ExperienceSpacing.xxs)
            }
        }
        .padding(ExperienceSpacing.sm)
        .clipLinkedTradeDetailCardChrome(cornerRadius: ExperienceRadius.md)
    }

    private var detailHeadlineRow: some View {
        HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.sm) {
            Group {
                if let typeLabel = fields.accountTypeLabel {
                    (
                        Text(fields.ticker)
                            .font(ExperienceTypography.headline)
                            .foregroundStyle(colors.primaryText)
                        + Text(" | ")
                            .font(ExperienceTypography.font(.caption))
                            .foregroundStyle(colors.secondaryText)
                        + Text(typeLabel)
                            .font(ExperienceTypography.font(.caption))
                            .foregroundStyle(colors.secondaryText)
                    )
                } else {
                    Text(fields.ticker)
                        .font(ExperienceTypography.headline)
                        .foregroundStyle(colors.primaryText)
                }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.82)
            .layoutPriority(1)

            Spacer(minLength: ExperienceSpacing.xs)

            Text(fields.pnlText)
                .font(ExperienceTypography.headline.monospacedDigit())
                .foregroundStyle(pnlMetricColor)
                .lineLimit(1)
                .minimumScaleFactor(0.82)
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var detailSideAndRealizedRrRow: some View {
        if let line = detailSideAndRealizedRrText {
            line
                .font(ExperienceTypography.caption)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var detailSideAndRealizedRrText: Text? {
        var built: Text?
        func dot() -> Text {
            Text(" · ").foregroundColor(colors.tertiaryText)
        }
        func appendSegment(_ title: String, color: Color) {
            if built != nil { built = built! + dot() }
            built = (built ?? Text("")) + Text(title).foregroundColor(color)
        }

        let sideTone: BannerTone = trade.side == .long ? .success : .error
        appendSegment(fields.sideTitle, color: sideTone.color(in: colors))
        appendSegment(fields.realizedRrText, color: colors.secondaryText)

        return built
    }

    // MARK: - Clips overlay

    private var overlayContent: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Linked Trade")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.78))
                .shadow(color: overlayShadowColor, radius: 2, y: 1)

            overlayTickerPnLSideRow

            overlayRrAndPointsRow

            Text(fields.dateAndExecutionLine)
                .font(.caption2)
                .foregroundStyle(.white.opacity(0.82))
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .monospacedDigit()
                .shadow(color: overlayShadowColor, radius: 2, y: 1)
        }
    }

    private var overlayTickerPnLSideRow: some View {
        (
            Text(fields.pnlText)
                .foregroundStyle(pnlMetricColor)
            + Text(" | ")
                .foregroundStyle(.white.opacity(0.55))
            + Text(fields.sideTitle)
                .foregroundStyle(sideOverlayColor)
            + Text(" | ")
                .foregroundStyle(.white.opacity(0.55))
            + Text(fields.ticker)
                .foregroundStyle(.white)
        )
        .font(.caption.weight(.semibold))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.85)
        .shadow(color: overlayShadowColor, radius: 2, y: 1)
    }

    private var overlayRrAndPointsRow: some View {
        (
            Text(fields.realizedRrText)
            + Text(" · ")
                .foregroundStyle(.white.opacity(0.55))
            + Text(fields.pointsLabel)
        )
        .font(.caption2.weight(.semibold))
        .foregroundStyle(.white.opacity(0.92))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.85)
        .shadow(color: overlayShadowColor, radius: 2, y: 1)
    }

    private var pnlMetricColor: Color {
        theme.metricColor(
            for: NSDecimalNumber(decimal: trade.realizedPnL?.amount ?? 0).doubleValue
        )
    }

    private var sideOverlayColor: Color {
        trade.side == .long ? Color.green.opacity(0.95) : Color.red.opacity(0.95)
    }

    private var overlayShadowColor: Color {
        .black.opacity(0.35)
    }
}

// MARK: - Shared metrics subviews

private struct ClipLinkedTradeExecutionColumn: View {
    let label: String
    let price: String?
    let time: String?
    let style: ClipLinkedTradeSection.Style

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(labelFont)
                .foregroundStyle(labelColor)
                .lineLimit(1)
            if let price {
                Text(price)
                    .font(priceFont)
                    .foregroundStyle(valueColor)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .monospacedDigit()
            }
            if let time {
                Text(time)
                    .font(timeFont)
                    .foregroundStyle(timeColor)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .monospacedDigit()
            }
        }
        .modifier(OverlayTextShadowModifier(style: style))
        .accessibilityElement(children: .combine)
    }

    private var labelFont: Font {
        switch style {
        case .clipsOverlay: return .caption2
        case .detailBody: return .caption2
        }
    }

    private var priceFont: Font {
        switch style {
        case .clipsOverlay:
            return .system(.caption, design: .rounded).weight(.semibold)
        case .detailBody:
            return .system(.subheadline, design: .rounded).weight(.semibold)
        }
    }

    private var timeFont: Font {
        switch style {
        case .clipsOverlay: return .caption2
        case .detailBody: return .caption2
        }
    }

    private var labelColor: Color {
        switch style {
        case .clipsOverlay: return .white.opacity(0.75)
        case .detailBody: return colors.tertiaryText
        }
    }

    private var valueColor: Color {
        switch style {
        case .clipsOverlay: return .white.opacity(0.95)
        case .detailBody: return colors.primaryText
        }
    }

    private var timeColor: Color {
        switch style {
        case .clipsOverlay: return .white.opacity(0.82)
        case .detailBody: return colors.secondaryText
        }
    }
}

/// Clip detail linked-trade card: white dashboard card (light) or nested navy (dark).
private struct ClipLinkedTradeDetailCardChrome: ViewModifier {
    var cornerRadius: CGFloat

    @Environment(\.colorScheme) private var colorScheme

    func body(content: Content) -> some View {
        if colorScheme == .light {
            content.experienceDashboardCard(cornerRadius: cornerRadius)
        } else {
            content.experienceDashboardNestedCard(cornerRadius: cornerRadius)
        }
    }
}

private extension View {
    func clipLinkedTradeDetailCardChrome(cornerRadius: CGFloat) -> some View {
        modifier(ClipLinkedTradeDetailCardChrome(cornerRadius: cornerRadius))
    }
}

private struct OverlayTextShadowModifier: ViewModifier {
    let style: ClipLinkedTradeSection.Style

    func body(content: Content) -> some View {
        switch style {
        case .clipsOverlay:
            content.shadow(color: .black.opacity(0.35), radius: 2, y: 1)
        case .detailBody:
            content
        }
    }
}