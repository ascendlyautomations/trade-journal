import SwiftUI

/// Ticker + P&L headline row for public trade cards, matched size, weight, and baseline.
struct PublicTradeHeadlineRow: View {
    let ticker: String
    let realizedPnL: Money?

    @Environment(\.themeColors) private var colors
    @Environment(\.experienceTheme) private var theme

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.sm) {
            Text(ticker)
                .font(ExperienceTypography.headline)
                .foregroundStyle(colors.primaryText)
                .lineLimit(1)
                .minimumScaleFactor(0.82)
                .layoutPriority(1)

            Spacer(minLength: ExperienceSpacing.xs)

            Text(TradeDisplay.pnlText(realizedPnL))
                .font(ExperienceTypography.headline.monospacedDigit())
                .foregroundStyle(
                    theme.metricColor(
                        for: NSDecimalNumber(decimal: realizedPnL?.amount ?? 0).doubleValue
                    )
                )
                .lineLimit(1)
                .minimumScaleFactor(0.82)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Side, account-type, RR, quantity (and optional session) chips for public trade surfaces.
struct PublicTradeMetaChipRow: View {
    enum LayoutStyle: Sendable {
        /// Feed / detail, horizontal scroll when chips overflow.
        case horizontalScroll
        /// Profile compact cards, wrap onto additional lines within available width.
        case wrap
    }

    private let trade: Trade?
    private let summary: TradeSummary?
    private let showsQuantity: Bool
    private let showsSession: Bool
    private let showsRiskReward: Bool
    private let layout: LayoutStyle
    /// Profile grouped copy line, replaces per-row account badge (`copyTradePublicModeSummary`).
    private let copyTradeGroupedModeSummary: String?
    /// Sanitized provider label, type comes from trade/summary badge fields.
    private let accountProviderName: String?

    init(
        trade: Trade,
        showsQuantity: Bool = true,
        showsSession: Bool = true,
        showsRiskReward: Bool = true,
        layout: LayoutStyle = .horizontalScroll,
        accountProviderName: String? = nil
    ) {
        self.trade = trade
        self.summary = nil
        self.showsQuantity = showsQuantity
        self.showsSession = showsSession
        self.showsRiskReward = showsRiskReward
        self.layout = layout
        self.copyTradeGroupedModeSummary = nil
        self.accountProviderName = accountProviderName
    }

    init(
        summary: TradeSummary,
        showsQuantity: Bool = true,
        showsSession: Bool = true,
        showsRiskReward: Bool = true,
        layout: LayoutStyle = .horizontalScroll,
        copyTradeGroupedModeSummary: String? = nil,
        accountProviderName: String? = nil
    ) {
        self.trade = nil
        self.summary = summary
        self.showsQuantity = showsQuantity
        self.showsSession = showsSession
        self.showsRiskReward = showsRiskReward
        self.layout = layout
        self.copyTradeGroupedModeSummary = copyTradeGroupedModeSummary
        self.accountProviderName = accountProviderName
    }

    var body: some View {
        switch layout {
        case .horizontalScroll:
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: PublicTradeMetaChipRowLayout.chipSpacing) {
                    chipContent
                }
            }
            .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
        case .wrap:
            ExperienceFlowLayout(
                spacing: PublicTradeMetaChipRowLayout.chipSpacing,
                rowSpacing: PublicTradeMetaChipRowLayout.chipSpacing
            ) {
                chipContent
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    @ViewBuilder
    private var chipContent: some View {
        if let trade {
            PublicTradeMetaChip(
                title: TradeDisplay.sideTitle(trade.side),
                tone: trade.side == .long ? .success : .error
            )
            if trade.mode != .copyTraded,
               let accountCaption = TradeDisplay.publicPostedAccountCaption(
                   providerName: accountProviderName,
                   accountMode: trade.accountMode,
                   publicAccountBadge: trade.publicAccountBadge
               )
            {
                PublicTradeMetaChip(title: accountCaption, tone: .info)
            }
            if showsRiskReward {
                PublicTradeMetaChip(title: TradeDisplay.displayedRealizedRrText(for: trade), tone: .info)
            }
            if let points = TradeDisplay.pointsText(trade.points) {
                PublicTradeMetaChip(title: "Pts \(points)", tone: .info)
            }
            if trade.mode == .copyTraded {
                PublicTradeMetaChip(
                    title: TradeDisplay.tradeModeFallbackTitle(.copyTraded) ?? "Copy Traded",
                    tone: .info
                )
            }
            if showsQuantity {
                PublicTradeMetaChip(
                    title: TradeDisplay.quantityBadgeText(trade.quantity),
                    tone: .info
                )
            }
            if let duration = TradeDisplay.cardDurationText(for: trade) {
                PublicTradeMetaChip(title: duration, tone: .info)
            }
            if showsSession,
               let session = trade.sessionLabel?
                .trimmingCharacters(in: .whitespacesAndNewlines),
               !session.isEmpty
            {
                PublicTradeMetaChip(title: session, tone: .info)
            }
        } else if let summary {
            PublicTradeMetaChip(
                title: TradeDisplay.sideTitle(summary.side),
                tone: summary.side == .long ? .success : .error
            )
            if summary.mode == .copyTraded,
               let line = copyTradeGroupedModeSummary?.trimmingCharacters(in: .whitespacesAndNewlines),
               !line.isEmpty
            {
                PublicTradeCopyGroupModeLine(text: line)
            } else if summary.mode != .copyTraded,
                      let accountCaption = TradeDisplay.publicPostedAccountCaption(
                          providerName: accountProviderName,
                          accountMode: summary.accountMode,
                          publicAccountBadge: summary.publicAccountBadge
                      )
            {
                PublicTradeMetaChip(title: accountCaption, tone: .info)
            }
            if showsRiskReward {
                PublicTradeMetaChip(title: TradeDisplay.displayedRealizedRrText(for: summary), tone: .info)
            }
            if let points = TradeDisplay.pointsText(summary.points) {
                PublicTradeMetaChip(title: "Pts \(points)", tone: .info)
            }
            if showsQuantity {
                PublicTradeMetaChip(
                    title: TradeDisplay.quantityBadgeText(summary.quantity),
                    tone: .info
                )
            }
            if let duration = TradeDisplay.cardDurationText(for: summary) {
                PublicTradeMetaChip(title: duration, tone: .info)
            }
        }
    }
}

// MARK: - Social inline trade metrics (feed trade card + clip linked trade)

/// Dot-separated trade metrics: Direction · RR · Pts · Qty · Duration (omits unavailable values).
nonisolated enum PublicTradeSocialInlineMetrics {
    struct Segment: Sendable, Equatable {
        let title: String
        let sideTone: BannerTone?

        init(_ title: String, sideTone: BannerTone? = nil) {
            self.title = title
            self.sideTone = sideTone
        }

        nonisolated static func == (lhs: Segment, rhs: Segment) -> Bool {
            lhs.title == rhs.title && lhs.sideTone == rhs.sideTone
        }
    }

    static func segments(for summary: TradeSummary) -> [Segment] {
        segments(for: TradeSummaryMapper.previewTrade(from: summary))
    }

    static func segments(for trade: Trade) -> [Segment] {
        var segments: [Segment] = []
        let sideTone: BannerTone = trade.side == .long ? .success : .error
        segments.append(Segment(TradeDisplay.sideTitle(trade.side), sideTone: sideTone))

        if let rr = optionalRealizedRrLabel(for: trade) {
            segments.append(Segment(rr))
        }
        if let points = TradeDisplay.pointsText(trade.points) {
            segments.append(Segment("Pts \(points)"))
        }
        if let quantity = optionalQuantityBadgeText(trade.quantity) {
            segments.append(Segment(quantity))
        }
        if let duration = TradeDisplay.cardDurationText(for: trade) {
            segments.append(Segment(duration))
        }
        return segments
    }

    static func optionalRealizedRrLabel(for trade: Trade) -> String? {
        guard let value = TradePointsAndRealizedRr.resolveRealizedRr(trade: trade) else { return nil }
        return "RR \(NumberDisplay.decimal(value, minimumFractionDigits: 1, maximumFractionDigits: 1))"
    }

    static func optionalQuantityBadgeText(_ quantity: Decimal) -> String? {
        let contracts = TradeDisplay.contractsText(for: quantity)
        guard contracts != "–" else { return nil }
        return TradeDisplay.quantityBadgeText(quantity)
    }

    @MainActor
    static func compositeText(segments: [Segment], colors: SemanticColorPalette) -> Text? {
        var built: Text?
        func dot() -> Text {
            Text(" · ").foregroundColor(colors.tertiaryText)
        }
        func appendSegment(_ segment: Segment) {
            if built != nil { built = built! + dot() }
            let color: Color = {
                if let tone = segment.sideTone { return tone.color(in: colors) }
                return colors.secondaryText
            }()
            built = (built ?? Text("")) + Text(segment.title).foregroundColor(color)
        }
        for segment in segments {
            appendSegment(segment)
        }
        return built
    }
}

/// Feed trade rows — dot-separated metadata (`Long · RR 1.2 · Pts +3 · …`).
struct PublicTradeFeedMetaInlineRow: View {
    let summary: TradeSummary
    var showsRiskReward: Bool = true
    var showsQuantity: Bool = true

    @Environment(\.themeColors) private var colors

    var body: some View {
        if let line = compositeLine {
            line
                .font(ExperienceTypography.caption)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var compositeLine: Text? {
        var segments = PublicTradeSocialInlineMetrics.segments(for: summary)
        if !showsRiskReward {
            segments.removeAll { $0.title.hasPrefix("RR ") }
        }
        if !showsQuantity {
            segments.removeAll { $0.title.hasPrefix("Qty ") }
        }
        return PublicTradeSocialInlineMetrics.compositeText(segments: segments, colors: colors)
    }
}

/// Capsule chip insets for trade metadata (MNQ, Long, RR, qty, etc.).
nonisolated enum TradeMetaChipMetrics {
    static let horizontalPadding: CGFloat = 7
    static let verticalPadding: CGFloat = 3
    static let spacing: CGFloat = 3
}

private enum PublicTradeMetaChipRowLayout {
    static let chipSpacing = TradeMetaChipMetrics.spacing
    static let chipHorizontalPadding = TradeMetaChipMetrics.horizontalPadding
    static let chipVerticalPadding = TradeMetaChipMetrics.verticalPadding
}

/// Full-width grouped copy-account line in the meta chip row (Profile card interior).
struct PublicTradeCopyGroupModeLine: View {
    let text: String

    @Environment(\.themeColors) private var colors

    var body: some View {
        Text(text)
            .experienceStyle(.caption, color: colors.secondaryText)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityIdentifier("profile.trade.copyModeSummaryInCard")
    }
}

// MARK: - Execution metrics (Profile + social Trade Detail)

nonisolated enum TradeExecutionMetricsPriceDisplay: Sendable {
    case fullPrecision
    case profileCardRounded
}

nonisolated enum TradeExecutionMetricsContentAlignment: Sendable {
    case leading
    case centered
}

/// Two-row execution block, R:R / Contracts / Duration, then Entry / Exit / Points (times under prices).
struct TradeExecutionMetricsTwoRowGrid: View {
    private let riskReward: Decimal?
    private let quantity: Decimal
    private let durationText: String?
    private let entryPrice: Decimal?
    private let exitPrice: Decimal?
    private let points: Decimal?
    private let entryAt: Date
    private let exitAt: Date?
    private let priceDisplay: TradeExecutionMetricsPriceDisplay
    private let contentAlignment: TradeExecutionMetricsContentAlignment
    private let showsPoints: Bool
    private let showsSocialExecutionDates: Bool

    init(
        trade: Trade,
        contentAlignment: TradeExecutionMetricsContentAlignment = .leading,
        showsPoints: Bool = true,
        showsSocialExecutionDates: Bool = false
    ) {
        riskReward = trade.riskReward
        quantity = trade.quantity
        durationText = TradeDisplay.holdDuration(for: trade)
        entryPrice = trade.entryPrice
        exitPrice = trade.exitPrice
        points = trade.points
        entryAt = trade.entryAt
        exitAt = trade.exitAt
        priceDisplay = .fullPrecision
        self.contentAlignment = contentAlignment
        self.showsPoints = showsPoints
        self.showsSocialExecutionDates = showsSocialExecutionDates
    }

    init(
        summary: TradeSummary,
        priceDisplay: TradeExecutionMetricsPriceDisplay = .fullPrecision
    ) {
        riskReward = summary.riskReward
        quantity = summary.quantity
        durationText = TradeDisplay.cardDurationText(for: summary)
        entryPrice = summary.entryPrice
        exitPrice = summary.exitPrice
        points = summary.points
        entryAt = summary.entryAt
        exitAt = summary.exitAt
        self.priceDisplay = priceDisplay
        contentAlignment = .leading
        showsPoints = true
        showsSocialExecutionDates = false
    }

    @Environment(\.themeColors) private var colors

    private var columnAlignment: Alignment {
        contentAlignment == .centered ? .center : .leading
    }

    private var stackAlignment: HorizontalAlignment {
        contentAlignment == .centered ? .center : .leading
    }

    var body: some View {
        VStack(alignment: stackAlignment, spacing: TradeExecutionMetricsLayout.rowSpacing) {
            HStack(alignment: .top, spacing: ExperienceSpacing.xxs) {
                TradeExecutionMetricsCell(
                    label: "R:R",
                    value: TradeDisplay.compactRRText(riskReward) ?? "–",
                    textAlignment: contentAlignment
                )
                .frame(maxWidth: .infinity, alignment: columnAlignment)
                TradeExecutionMetricsCell(
                    label: "Contracts",
                    value: TradeDisplay.contractsText(for: quantity),
                    textAlignment: contentAlignment
                )
                .frame(maxWidth: .infinity, alignment: columnAlignment)
                TradeExecutionMetricsCell(
                    label: "Duration",
                    value: durationText ?? "–",
                    textAlignment: contentAlignment
                )
                .frame(maxWidth: .infinity, alignment: columnAlignment)
            }
            HStack(alignment: .top, spacing: ExperienceSpacing.xxs) {
                TradeExecutionEntryExitColumn(
                    label: "Entry",
                    price: TradeDisplay.executionPriceText(entryPrice, display: priceDisplay),
                    dateLine: showsSocialExecutionDates
                        ? TradeDisplay.socialDetailExecutionDateText(for: entryAt)
                        : nil,
                    time: showsSocialExecutionDates
                        ? TradeDisplay.socialDetailExecutionClockText(for: entryAt)
                        : TradeDisplay.entryExecutionTimeText(entryAt: entryAt, exitAt: exitAt),
                    textAlignment: contentAlignment
                )
                TradeExecutionEntryExitColumn(
                    label: "Exit",
                    price: TradeDisplay.executionPriceText(exitPrice, display: priceDisplay),
                    dateLine: showsSocialExecutionDates
                        ? exitAt.map { TradeDisplay.socialDetailExecutionDateText(for: $0) }
                        : nil,
                    time: {
                        if showsSocialExecutionDates, let exitAt {
                            return TradeDisplay.socialDetailExecutionClockText(for: exitAt)
                        }
                        return TradeDisplay.exitExecutionTimeText(entryAt: entryAt, exitAt: exitAt)
                    }(),
                    textAlignment: contentAlignment
                )
                if showsPoints {
                    TradeExecutionMetricsCell(
                        label: "Points",
                        value: TradeDisplay.pointsText(points) ?? "–",
                        textAlignment: contentAlignment
                    )
                } else {
                    Color.clear
                        .frame(maxWidth: .infinity)
                        .accessibilityHidden(true)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: columnAlignment)
    }

}

private enum TradeExecutionMetricsLayout {
    static let rowSpacing = ExperienceSpacing.xs
}

private struct TradeExecutionMetricsCell: View {
    let label: String
    let value: String
    var subtitle: String?
    var textAlignment: TradeExecutionMetricsContentAlignment = .leading

    @Environment(\.themeColors) private var colors

    private var stackAlignment: HorizontalAlignment {
        textAlignment == .centered ? .center : .leading
    }

    var body: some View {
        VStack(alignment: stackAlignment, spacing: 2) {
            Text(label)
                .experienceStyle(.caption2, color: colors.tertiaryText)
                .lineLimit(1)
            Text(value)
                .font(.system(.subheadline, design: .rounded).weight(.semibold).monospacedDigit())
                .foregroundStyle(colors.primaryText)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
            if let subtitle {
                Text(subtitle)
                    .experienceStyle(.caption2, color: colors.secondaryText)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Entry / Exit column, one shared price + time style so columns cannot diverge.
private struct TradeExecutionEntryExitColumn: View {
    let label: String
    let price: String
    var dateLine: String?
    let time: String
    var textAlignment: TradeExecutionMetricsContentAlignment = .leading

    @Environment(\.themeColors) private var colors

    private var stackAlignment: HorizontalAlignment {
        textAlignment == .centered ? .center : .leading
    }

    private var frameAlignment: Alignment {
        textAlignment == .centered ? .center : .leading
    }

    var body: some View {
        VStack(alignment: stackAlignment, spacing: TradeExecutionEntryExitTypography.stackSpacing) {
            Text(label)
                .experienceStyle(.caption2, color: colors.tertiaryText)
                .lineLimit(1)
                .multilineTextAlignment(textAlignment == .centered ? .center : .leading)
            TradeExecutionEntryExitTypography.priceText(
                price,
                colors: colors,
                minimumScale: TradeExecutionEntryExitTypography.priceMinimumScale,
                multilineTextAlignment: textAlignment == .centered ? .center : .leading
            )
            if let dateLine, !dateLine.isEmpty {
                TradeExecutionEntryExitTypography.timeText(
                    dateLine,
                    colors: colors,
                    minimumScale: TradeExecutionEntryExitTypography.timeMinimumScale,
                    multilineTextAlignment: textAlignment == .centered ? .center : .leading
                )
            }
            TradeExecutionEntryExitTypography.timeText(
                time,
                colors: colors,
                minimumScale: TradeExecutionEntryExitTypography.timeMinimumScale,
                multilineTextAlignment: textAlignment == .centered ? .center : .leading
            )
        }
        .frame(maxWidth: .infinity, alignment: frameAlignment)
        .layoutPriority(1)
        .accessibilityElement(children: .combine)
    }
}

private enum TradeExecutionEntryExitTypography {
    static let stackSpacing: CGFloat = 2
    static let priceMinimumScale: CGFloat = 0.75
    static let timeMinimumScale: CGFloat = 0.75

    @ViewBuilder
    static func priceText(
        _ text: String,
        colors: SemanticColorPalette,
        minimumScale: CGFloat = priceMinimumScale,
        multilineTextAlignment: TextAlignment = .leading
    ) -> some View {
        Text(text)
            .font(.system(.subheadline, design: .rounded).weight(.semibold).monospacedDigit())
            .foregroundStyle(colors.primaryText)
            .lineLimit(1)
            .minimumScaleFactor(minimumScale)
            .allowsTightening(true)
            .multilineTextAlignment(multilineTextAlignment)
            .layoutPriority(1)
    }

    @ViewBuilder
    static func timeText(
        _ text: String,
        colors: SemanticColorPalette,
        minimumScale: CGFloat = timeMinimumScale,
        multilineTextAlignment: TextAlignment = .leading
    ) -> some View {
        Text(text)
            .font(.system(.caption2, design: .rounded).weight(.regular).monospacedDigit())
            .foregroundStyle(colors.secondaryText)
            .lineLimit(1)
            .minimumScaleFactor(minimumScale)
            .allowsTightening(true)
            .multilineTextAlignment(multilineTextAlignment)
            .layoutPriority(1)
    }
}

// MARK: - Public achievement cards (feed + detail)

/// Shared achievement copy hierarchy (feed + detail + profile).
/// Category (+ amount on the same row when present) → title → description.
struct PublicAchievementContentStack: View {
    let achievement: Achievement
    /// When false, omit the description even if present (e.g. compact previews).
    var showsInlineNotes: Bool = true
    var showsFeaturedTag: Bool = false
    var showsPinnedIndicator: Bool = false

    @Environment(\.themeColors) private var colors
    @Environment(\.experienceTheme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            if showsFeaturedTag, achievement.isFeatured {
                ExperienceTag(title: "Featured", tone: .success)
            }

            categoryContextRow

            HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.xxs) {
                Text(achievement.title)
                    .font(ExperienceTypography.headline)
                    .foregroundStyle(colors.primaryText)
                    .lineLimit(3)
                    .multilineTextAlignment(.leading)
                    .minimumScaleFactor(0.82)
                    .layoutPriority(1)
                    .accessibilityIdentifier("achievement.title")
                if showsPinnedIndicator {
                    ProfileContentPinIndicator()
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if showsInlineNotes, let notes = normalizedNotes {
                Text(notes)
                    .experienceStyle(.body, color: colors.primaryText)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityIdentifier("achievement.notes")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .contain)
    }

    @ViewBuilder
    private var categoryContextRow: some View {
        let category = AchievementDetailPresentation.categoryContextLine(for: achievement)
        if let amount = categoryRowAmount {
            HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.sm) {
                Text(category)
                    .font(ExperienceTypography.subheadline.weight(.semibold))
                    .foregroundStyle(colors.accent)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
                    .layoutPriority(0)
                    .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)

                Text(amount.text)
                    .font(ExperienceTypography.headline.monospacedDigit())
                    .foregroundStyle(amountColor(amount))
                    .lineLimit(1)
                    .minimumScaleFactor(0.82)
                    .layoutPriority(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .accessibilityIdentifier("achievement.primaryAmount")
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("achievement.category.context")
        } else {
            categoryOnlyLabel(category)
        }
    }

    private func categoryOnlyLabel(_ category: String) -> some View {
        Text(category)
            .font(ExperienceTypography.subheadline.weight(.semibold))
            .foregroundStyle(colors.accent)
            .lineLimit(2)
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityIdentifier("achievement.category.context")
    }

    private var categoryRowAmount: (text: String, usesMetricColor: Bool)? {
        AchievementDetailPresentation.primaryAmountDisplay(for: achievement)
    }

    private var normalizedNotes: String? {
        let trimmed = achievement.description?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? nil : trimmed
    }

    private func amountColor(_ amount: (text: String, usesMetricColor: Bool)) -> Color {
        guard amount.usesMetricColor, let value = achievement.value else {
            return colors.primaryText
        }
        return theme.metricColor(
            for: NSDecimalNumber(decimal: value.amount).doubleValue
        )
    }
}

/// Compact intrinsic-width chip for public trade metadata rows.
private struct PublicTradeMetaChip: View {
    let title: String
    var tone: BannerTone = .info

    @Environment(\.themeColors) private var colors

    var body: some View {
        let toneColor = tone.color(in: colors)
        Text(title)
            .experienceStyle(.caption2, color: toneColor)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, PublicTradeMetaChipRowLayout.chipHorizontalPadding)
            .padding(.vertical, PublicTradeMetaChipRowLayout.chipVerticalPadding)
            .background(toneColor.opacity(ExperienceOpacity.subtle))
            .clipShape(Capsule())
            .experienceAccessibility(label: title, identifier: "tag.\(title)")
    }
}
