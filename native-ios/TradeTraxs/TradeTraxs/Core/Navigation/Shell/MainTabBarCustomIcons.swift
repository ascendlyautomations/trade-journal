import SwiftUI

/// Vector path definitions for the Home / Feed tab glyphs.
///
/// Production tab bar uses template PDFs in ``Assets.xcassets`` (`TabBarIconHome`, `TabBarIconFeed`).
/// SwiftUI `Shape` strokes are not reliably rasterized inside `Tab` / `UITabBarItem` labels; keep these
/// shapes for screenshot fixtures and PDF regeneration (`Scripts/generate-tab-bar-icon-pdfs.swift`).

// MARK: - Metrics

enum MainTabBarCustomIconMetrics {
    /// Matches ``ProfileTabBarIcon`` layout cap.
    static let layoutSize: CGFloat = 28
    /// Filled artwork coordinate space (centered in PDF; see generator `artSize`).
    static let designSize: CGFloat = 24
}

// MARK: - Public tab icons

struct HomeTabBarIcon: View {
    let isSelected: Bool

    @Environment(\.themeColors) private var colors

    var body: some View {
        MainTabBarVectorIcon(shape: HomePerformanceTabBarIconShape(), tint: iconTint)
            .accessibilityHidden(true)
    }

    private var iconTint: Color {
        isSelected ? colors.accent : colors.textQuaternary
    }
}

struct FeedTabBarIcon: View {
    let isSelected: Bool

    @Environment(\.themeColors) private var colors

    var body: some View {
        ZStack {
            MainTabBarVectorIcon(shape: FeedSocialPostCardTabBarIconShape(), tint: iconTint, eoFill: true)
            MainTabBarVectorIcon(shape: FeedSocialPostChartTabBarIconShape(), tint: iconTint, eoFill: false)
        }
        .frame(
            width: MainTabBarCustomIconMetrics.layoutSize,
            height: MainTabBarCustomIconMetrics.layoutSize
        )
        .fixedSize()
        .accessibilityHidden(true)
    }

    private var iconTint: Color {
        isSelected ? colors.accent : colors.textQuaternary
    }
}

// MARK: - Rendering

private struct MainTabBarVectorIcon<S: Shape>: View {
    let shape: S
    let tint: Color
    var eoFill = false

    var body: some View {
        shape
            .fill(tint, style: FillStyle(eoFill: eoFill))
            .frame(
                width: MainTabBarCustomIconMetrics.layoutSize,
                height: MainTabBarCustomIconMetrics.layoutSize
            )
            .fixedSize()
    }
}

// MARK: - Shapes (24 × 24 design space, filled — matches PDF generator)

struct HomePerformanceTabBarIconShape: Shape {
    func path(in rect: CGRect) -> Path {
        let transform = MainTabBarIconCoordinateTransform(rect: rect)
        var path = Path()

        path.addRoundedRect(
            in: CGRect(x: 2, y: 17.2, width: 18.5, height: 2.4),
            cornerSize: CGSize(width: 1.1, height: 1.1),
            style: .continuous
        )
        path.addRoundedRect(
            in: CGRect(x: 2, y: 5.8, width: 2.4, height: 13.8),
            cornerSize: CGSize(width: 1.1, height: 1.1),
            style: .continuous
        )

        path.addPath(
            thickPolyline(
                points: [
                    CGPoint(x: 5.8, y: 15.2),
                    CGPoint(x: 9.2, y: 10.2),
                    CGPoint(x: 12.6, y: 12.4),
                    CGPoint(x: 17.8, y: 5.2),
                ],
                halfWidth: 1.35
            )
        )

        path.move(to: CGPoint(x: 17.2, y: 5.2))
        path.addLine(to: CGPoint(x: 21.2, y: 5.2))
        path.addLine(to: CGPoint(x: 21.2, y: 9))
        path.closeSubpath()

        return path.applying(transform.affine)
    }
}

struct FeedSocialPostCardTabBarIconShape: Shape {
    func path(in rect: CGRect) -> Path {
        let transform = MainTabBarIconCoordinateTransform(rect: rect)
        var path = Path()

        path.addRoundedRect(
            in: CGRect(x: 2.5, y: 1.5, width: 19, height: 21),
            cornerSize: CGSize(width: 3.4, height: 3.4),
            style: .continuous
        )
        path.addRoundedRect(
            in: CGRect(x: 6.2, y: 5.6, width: 11.2, height: 2),
            cornerSize: CGSize(width: 1, height: 1),
            style: .continuous
        )
        path.addRoundedRect(
            in: CGRect(x: 6.2, y: 9.4, width: 7.6, height: 2),
            cornerSize: CGSize(width: 1, height: 1),
            style: .continuous
        )

        return path.applying(transform.affine)
    }
}

struct FeedSocialPostChartTabBarIconShape: Shape {
    func path(in rect: CGRect) -> Path {
        let transform = MainTabBarIconCoordinateTransform(rect: rect)
        var path = Path()
        path.move(to: CGPoint(x: 6.2, y: 18.2))
        path.addLine(to: CGPoint(x: 9.2, y: 15.4))
        path.addLine(to: CGPoint(x: 11.8, y: 16.8))
        path.addLine(to: CGPoint(x: 15.8, y: 12.8))
        path.addLine(to: CGPoint(x: 15.8, y: 18.2))
        path.closeSubpath()
        return path.applying(transform.affine)
    }
}

/// Convenience alias for fixtures that render a single combined glyph.
struct FeedSocialPostTabBarIconShape: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.addPath(FeedSocialPostCardTabBarIconShape().path(in: rect))
        path.addPath(FeedSocialPostChartTabBarIconShape().path(in: rect))
        return path
    }
}

private func thickPolyline(points: [CGPoint], halfWidth: CGFloat) -> Path {
    var path = Path()
    guard points.count >= 2 else { return path }

    var left: [CGPoint] = []
    var right: [CGPoint] = []

    for index in points.indices {
        let prev = index > 0 ? points[index - 1] : points[index]
        let next = index < points.count - 1 ? points[index + 1] : points[index]
        let current = points[index]

        let dx = next.x - prev.x
        let dy = next.y - prev.y
        let length = max(sqrt(dx * dx + dy * dy), 0.001)
        let nx = -dy / length
        let ny = dx / length

        left.append(CGPoint(x: current.x + nx * halfWidth, y: current.y + ny * halfWidth))
        right.append(CGPoint(x: current.x - nx * halfWidth, y: current.y - ny * halfWidth))
    }

    path.move(to: left[0])
    for point in left.dropFirst() {
        path.addLine(to: point)
    }
    for point in right.reversed() {
        path.addLine(to: point)
    }
    path.closeSubpath()
    return path
}

private struct MainTabBarIconCoordinateTransform {
    let affine: CGAffineTransform

    init(rect: CGRect) {
        let design = MainTabBarCustomIconMetrics.designSize
        let scale = min(rect.width, rect.height) / design
        let offsetX = rect.midX - (design * scale) / 2
        let offsetY = rect.midY - (design * scale) / 2
        affine = CGAffineTransform(translationX: offsetX, y: offsetY)
            .scaledBy(x: scale, y: scale)
    }
}