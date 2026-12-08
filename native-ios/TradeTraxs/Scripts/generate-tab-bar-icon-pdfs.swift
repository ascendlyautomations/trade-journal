#!/usr/bin/env swift
import CoreGraphics
import Foundation

/// Generates vector PDF tab icons (32×32 media box, 24×24 artwork centered for ~25pt optical size).
///
/// Filled silhouette style to match SF Symbol weight (`plus.circle.fill`, `bubble.left.and.bubble.right.fill`).
enum TabBarIconPDFGenerator {
    static let mediaSize: CGFloat = 32
    static let artSize: CGFloat = 24
    static var inset: CGFloat { (mediaSize - artSize) / 2 }

    static func generate(homeURL: URL, feedURL: URL) throws {
        try drawHomePDF(to: homeURL)
        try drawFeedPDF(to: feedURL)
    }

    private static func drawHomePDF(to url: URL) throws {
        var mediaBox = CGRect(x: 0, y: 0, width: mediaSize, height: mediaSize)
        guard let pdf = CGContext(url as CFURL, mediaBox: &mediaBox, nil) else {
            throw NSError(domain: "TabBarIconPDF", code: 1)
        }
        pdf.beginPDFPage(nil)
        configurePDF(pdf)
        pdf.translateBy(x: inset, y: inset)

        pdf.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1))

        // L-shaped axis (filled bars).
        pdf.addPath(roundedRectPath(
            CGRect(x: 2, y: 17.2, width: 18.5, height: 2.4),
            radius: 1.1
        ))
        pdf.fillPath()

        pdf.addPath(roundedRectPath(
            CGRect(x: 2, y: 5.8, width: 2.4, height: 13.8),
            radius: 1.1
        ))
        pdf.fillPath()

        // Uptrend band (filled polygon, not a heavy stroke).
        pdf.addPath(thickPolylinePath(
            points: [
                CGPoint(x: 5.8, y: 15.2),
                CGPoint(x: 9.2, y: 10.2),
                CGPoint(x: 12.6, y: 12.4),
                CGPoint(x: 17.8, y: 5.2),
            ],
            halfWidth: 1.35
        ))
        pdf.fillPath()

        // Arrow head (filled).
        pdf.move(to: CGPoint(x: 17.2, y: 5.2))
        pdf.addLine(to: CGPoint(x: 21.2, y: 5.2))
        pdf.addLine(to: CGPoint(x: 21.2, y: 9))
        pdf.closePath()
        pdf.fillPath()

        pdf.endPDFPage()
        pdf.closePDF()
    }

    private static func drawFeedPDF(to url: URL) throws {
        var mediaBox = CGRect(x: 0, y: 0, width: mediaSize, height: mediaSize)
        guard let pdf = CGContext(url as CFURL, mediaBox: &mediaBox, nil) else {
            throw NSError(domain: "TabBarIconPDF", code: 2)
        }
        pdf.beginPDFPage(nil)
        configurePDF(pdf)
        pdf.translateBy(x: inset, y: inset)

        pdf.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1))

        // Post card with text-line cutouts (even-odd).
        let card = roundedRectPath(
            CGRect(x: 2.5, y: 1.5, width: 19, height: 21),
            radius: 3.4
        )
        let line1 = roundedRectPath(
            CGRect(x: 6.2, y: 5.6, width: 11.2, height: 2),
            radius: 1
        )
        let line2 = roundedRectPath(
            CGRect(x: 6.2, y: 9.4, width: 7.6, height: 2),
            radius: 1
        )

        let compound = CGMutablePath()
        compound.addPath(card)
        compound.addPath(line1)
        compound.addPath(line2)
        pdf.addPath(compound)
        pdf.fillPath(using: .evenOdd)

        // In-card mini chart (filled).
        pdf.move(to: CGPoint(x: 6.2, y: 18.2))
        pdf.addLine(to: CGPoint(x: 9.2, y: 15.4))
        pdf.addLine(to: CGPoint(x: 11.8, y: 16.8))
        pdf.addLine(to: CGPoint(x: 15.8, y: 12.8))
        pdf.addLine(to: CGPoint(x: 15.8, y: 18.2))
        pdf.closePath()
        pdf.fillPath()

        pdf.endPDFPage()
        pdf.closePDF()
    }

    private static func configurePDF(_ context: CGContext) {
        context.translateBy(x: 0, y: mediaSize)
        context.scaleBy(x: 1, y: -1)
    }

    private static func roundedRectPath(_ rect: CGRect, radius: CGFloat) -> CGPath {
        let path = CGMutablePath()
        path.addRoundedRect(
            in: rect,
            cornerWidth: radius,
            cornerHeight: radius,
            transform: .identity
        )
        return path
    }

    /// Expands a polyline into a closed filled band (mitered at joints).
    private static func thickPolylinePath(points: [CGPoint], halfWidth: CGFloat) -> CGPath {
        let path = CGMutablePath()
        guard points.count >= 2 else { return path }

        var left: [CGPoint] = []
        var right: [CGPoint] = []

        for index in 0..<points.count {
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
}

let root = URL(fileURLWithPath: CommandLine.arguments[1])
let homeDir = root.appendingPathComponent("TabBarIconHome.imageset", isDirectory: true)
let feedDir = root.appendingPathComponent("TabBarIconFeed.imageset", isDirectory: true)
try FileManager.default.createDirectory(at: homeDir, withIntermediateDirectories: true)
try FileManager.default.createDirectory(at: feedDir, withIntermediateDirectories: true)

let homePDF = homeDir.appendingPathComponent("TabBarIconHome.pdf")
let feedPDF = feedDir.appendingPathComponent("TabBarIconFeed.pdf")
try TabBarIconPDFGenerator.generate(homeURL: homePDF, feedURL: feedPDF)
print("Wrote \(homePDF.path)")
print("Wrote \(feedPDF.path)")