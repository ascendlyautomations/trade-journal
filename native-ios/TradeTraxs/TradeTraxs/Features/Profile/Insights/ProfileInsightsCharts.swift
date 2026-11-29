import Charts
import SwiftUI

// MARK: - Cards

struct ProfileInsightsLineChartSection: View {
    enum Palette {
        case profileVisits
        case contentViews
        case netFollowers
    }

    let title: String
    let subtitle: String
    let points: [AdminUsageDailyCount]
    var palette: Palette = .profileVisits

    @Environment(\.themeColors) private var colors
    @Environment(\.colorScheme) private var colorScheme
    @State private var selectedDate: Date?

    private let plotHeight: CGFloat = 140

    private var chartPoints: [ProfileInsightsDailyPoint] {
        points.compactMap {
            ProfileInsightsDailyPoint(row: $0, allowNegative: palette == .netFollowers)
        }
    }

    private var selectedPoint: ProfileInsightsDailyPoint? {
        guard let selectedDate else { return nil }
        return ProfileInsightsDailyPoint.nearest(to: selectedDate, in: chartPoints)
    }

    var body: some View {
        ProfileInsightsChartCard(title: title, subtitle: subtitle) {
            if chartPoints.isEmpty {
                ProfileInsightsChartEmptyState()
            } else {
                chartBody
            }
        }
    }

    @ViewBuilder
    private var chartBody: some View {
        Chart {
            ForEach(chartPoints) { point in
                AreaMark(
                    x: .value("Day", point.date, unit: .day),
                    y: .value("Count", point.count)
                )
                .interpolationMethod(.catmullRom)
                .foregroundStyle(areaGradient)

                LineMark(
                    x: .value("Day", point.date, unit: .day),
                    y: .value("Count", point.count)
                )
                .interpolationMethod(.catmullRom)
                .lineStyle(StrokeStyle(lineWidth: 1.8, lineCap: .round, lineJoin: .round))
                .foregroundStyle(lineColor)

                if let selectedPoint, point.id == selectedPoint.id {
                    PointMark(
                        x: .value("Day", point.date, unit: .day),
                        y: .value("Count", point.count)
                    )
                    .symbolSize(36)
                    .foregroundStyle(lineColor)

                    RuleMark(x: .value("Selected", point.date, unit: .day))
                        .foregroundStyle(colors.tertiaryText.opacity(0.55))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 4]))
                }
            }
        }
        .chartLegend(.hidden)
        .chartYScale(domain: yDomain)
        .profileInsightsCountYAxis()
        .profileInsightsDayXAxis()
        .chartXSelection(value: $selectedDate)
        .onChange(of: selectedDate) { _, newValue in
            guard let newValue else { return }
            if let snapped = ProfileInsightsDailyPoint.nearest(to: newValue, in: chartPoints)?.date,
               snapped != newValue
            {
                selectedDate = snapped
            }
        }
        .chartOverlay { proxy in
            GeometryReader { geometry in
                if let selectedPoint,
                   let xPos = proxy.position(forX: selectedPoint.date),
                   let plotFrame = proxy.plotFrame.map({ geometry[$0] })
                {
                    let anchorX = plotFrame.minX + xPos
                    ProfileInsightsInspectTooltip(
                        title: axisDate(selectedPoint.date),
                        value: NumberDisplay.integer(selectedPoint.count)
                    )
                    .position(
                        x: min(max(anchorX, 72), geometry.size.width - 72),
                        y: plotFrame.minY + 4
                    )
                }
            }
            .allowsHitTesting(false)
        }
        .frame(height: plotHeight)
        .accessibilityHint("Press and hold, then drag horizontally to inspect each day.")
    }

    private var yDomain: ClosedRange<Double> {
        let rawMax = Double(chartPoints.map(\.count).max() ?? 0)
        let rawMin = Double(chartPoints.map(\.count).min() ?? 0)
        if palette == .netFollowers, rawMin < 0 {
            let span = max(abs(rawMax), abs(rawMin), 1)
            return (-span * 1.08)...(span * 1.08)
        }
        let ceiling = max(rawMax, 1) * 1.12
        return 0...ceiling
    }

    private var lineColor: Color {
        switch palette {
        case .profileVisits:
            return colors.accent
        case .contentViews:
            return colorScheme == .dark
                ? Color(red: 0.32, green: 0.72, blue: 0.94)
                : Color(red: 0.12, green: 0.48, blue: 0.78)
        case .netFollowers:
            return colors.accent
        }
    }

    private var areaGradient: LinearGradient {
        LinearGradient(
            colors: [lineColor.opacity(colorScheme == .dark ? 0.34 : 0.28), lineColor.opacity(0.02)],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    private func axisDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.setLocalizedDateFormatFromTemplate("MMM d, yyyy")
        formatter.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        return formatter.string(from: date)
    }
}

struct ProfileInsightsBarChartSection: View {
    enum BarTone {
        case followersGain
        case followersLoss
    }

    let title: String
    let subtitle: String
    let points: [AdminUsageDailyCount]
    var tone: BarTone

    @Environment(\.themeColors) private var colors
    @State private var inspectLocationX: CGFloat?

    private let plotHeight: CGFloat = 140

    private var chartPoints: [ProfileInsightsDailyPoint] {
        points.compactMap { ProfileInsightsDailyPoint(row: $0) }
    }

    private var barFill: Color {
        switch tone {
        case .followersGain:
            return colors.profit
        case .followersLoss:
            return colors.loss
        }
    }

    var body: some View {
        ProfileInsightsChartCard(title: title, subtitle: subtitle) {
            if chartPoints.isEmpty {
                ProfileInsightsChartEmptyState()
            } else {
                barBody
            }
        }
    }

    private var barBody: some View {
        GeometryReader { geo in
            let slotWidth = geo.size.width / CGFloat(max(chartPoints.count, 1))
            let highlightIndex = inspectIndex(plotWidth: geo.size.width)

            ZStack {
                Chart {
                    ForEach(Array(chartPoints.enumerated()), id: \.element.id) { index, point in
                        BarMark(
                            x: .value("Day", point.date, unit: .day),
                            y: .value("Count", point.count)
                        )
                        .foregroundStyle(
                            barFill.opacity(highlightIndex == nil || highlightIndex == index ? 0.82 : 0.28)
                        )
                    }
                }
                .chartLegend(.hidden)
                .chartYScale(domain: 0...(Double(chartPoints.map(\.count).max() ?? 0) * 1.12 + 0.5))
                .profileInsightsCountYAxis()
                .profileInsightsDayXAxis(desiredCount: min(4, max(chartPoints.count, 1)))

                if let highlightIndex, chartPoints.indices.contains(highlightIndex) {
                    let point = chartPoints[highlightIndex]
                    ProfileInsightsBarInspectOverlay(
                        index: highlightIndex,
                        plotSize: geo.size,
                        slotWidth: slotWidth,
                        colors: colors
                    ) {
                        ProfileInsightsInspectTooltip(
                            title: axisDate(point.date),
                            value: NumberDisplay.integer(point.count),
                            accent: barFill
                        )
                    }
                }

                DashboardBarColumnPlotGestureHost(
                    columnCount: chartPoints.count,
                    inspectLocationX: $inspectLocationX,
                    onQuickTap: { _ in }
                )
            }
        }
        .frame(height: plotHeight)
        .accessibilityHint("Press and hold, then drag horizontally to inspect each day.")
    }

    private func inspectIndex(plotWidth: CGFloat) -> Int? {
        guard let inspectLocationX else { return nil }
        return DashboardBarColumnInteraction.columnIndex(
            at: inspectLocationX,
            count: chartPoints.count,
            width: plotWidth
        )
    }

    private func axisDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.setLocalizedDateFormatFromTemplate("MMM d, yyyy")
        formatter.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        return formatter.string(from: date)
    }
}

// MARK: - Shared chrome

private struct ProfileInsightsChartCard<Content: View>: View {
    let title: String
    let subtitle: String
    @ViewBuilder let content: () -> Content

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .experienceStyle(.subheadline, color: colors.primaryText)
                    .fontWeight(.medium)
                Text(subtitle)
                    .experienceStyle(.caption2, color: colors.tertiaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }
            content()
        }
        .padding(ExperienceSpacing.sm)
        .frame(maxWidth: .infinity, alignment: .leading)
        .experienceDashboardCard(prominence: .standard)
    }
}

private struct ProfileInsightsChartEmptyState: View {
    @Environment(\.themeColors) private var colors

    var body: some View {
        Text("No data for this range.")
            .experienceStyle(.footnote, color: colors.secondaryText)
            .frame(maxWidth: .infinity, minHeight: 100, alignment: .center)
    }
}

private struct ProfileInsightsInspectTooltip: View {
    let title: String
    let value: String
    var accent: Color?

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .experienceStyle(.caption2, color: colors.secondaryText)
            Text(value)
                .font(.system(.caption, design: .rounded).weight(.semibold).monospacedDigit())
                .foregroundStyle(accent ?? colors.primaryText)
        }
        .padding(.horizontal, ExperienceSpacing.sm)
        .padding(.vertical, ExperienceSpacing.xs)
        .background(colors.fillPrimary.opacity(0.92), in: RoundedRectangle(
            cornerRadius: ExperienceRadius.sm,
            style: .continuous
        ))
        .overlay {
            RoundedRectangle(cornerRadius: ExperienceRadius.sm, style: .continuous)
                .stroke((accent ?? colors.accent).opacity(0.35), lineWidth: ExperienceBorder.hairline)
        }
        .fixedSize()
    }
}

// MARK: - Data + axes

private struct ProfileInsightsBarInspectOverlay<Tooltip: View>: View {
    let index: Int
    let plotSize: CGSize
    let slotWidth: CGFloat
    let colors: SemanticColorPalette
    @ViewBuilder let tooltip: () -> Tooltip

    var body: some View {
        let anchorX = (CGFloat(index) + 0.5) * slotWidth
        let columnWidth = max(28, slotWidth * 0.82)

        ZStack {
            Rectangle()
                .fill(colors.accent.opacity(0.18))
                .frame(width: columnWidth, height: plotSize.height)
                .position(x: anchorX, y: plotSize.height / 2)

            Rectangle()
                .fill(colors.accent.opacity(0.55))
                .frame(width: 1.2, height: plotSize.height)
                .position(x: anchorX, y: plotSize.height / 2)

            tooltip()
                .position(
                    x: min(max(anchorX, 72), plotSize.width - 72),
                    y: -6
                )
        }
        .allowsHitTesting(false)
    }
}

private struct ProfileInsightsDailyPoint: Identifiable {
    let id: String
    let date: Date
    let count: Int

    init?(row: AdminUsageDailyCount, allowNegative: Bool = false) {
        guard let date = AdminUsageChartDate.parse(row.day) else { return nil }
        id = row.day
        self.date = date
        count = allowNegative ? row.count : max(0, row.count)
    }

    static func nearest(to date: Date, in points: [ProfileInsightsDailyPoint]) -> ProfileInsightsDailyPoint? {
        points.min { lhs, rhs in
            abs(lhs.date.timeIntervalSince(date)) < abs(rhs.date.timeIntervalSince(date))
        }
    }
}

private extension View {
    func profileInsightsCountYAxis() -> some View {
        modifier(ProfileInsightsCountYAxisModifier())
    }

    func profileInsightsDayXAxis(desiredCount: Int = 4) -> some View {
        modifier(ProfileInsightsDayXAxisModifier(desiredCount: desiredCount))
    }
}

private struct ProfileInsightsCountYAxisModifier: ViewModifier {
    @Environment(\.themeColors) private var colors

    func body(content: Content) -> some View {
        content.chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) { value in
                AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5))
                    .foregroundStyle(colors.border.opacity(0.35))
                AxisValueLabel {
                    if let raw = value.as(Double.self) {
                        Text(NumberDisplay.integer(Int(raw.rounded())))
                            .font(.system(.caption2, design: .rounded).monospacedDigit())
                            .foregroundStyle(colors.tertiaryText)
                    }
                }
            }
        }
    }
}

private struct ProfileInsightsDayXAxisModifier: ViewModifier {
    @Environment(\.themeColors) private var colors
    let desiredCount: Int

    func body(content: Content) -> some View {
        content.chartXAxis {
            AxisMarks(values: .automatic(desiredCount: desiredCount)) { value in
                AxisValueLabel {
                    if let date = value.as(Date.self) {
                        Text(shortDay(date))
                            .font(.system(.caption2, design: .rounded))
                            .foregroundStyle(colors.tertiaryText)
                    }
                }
            }
        }
    }

    private func shortDay(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.setLocalizedDateFormatFromTemplate("MMM d")
        formatter.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        return formatter.string(from: date)
    }
}