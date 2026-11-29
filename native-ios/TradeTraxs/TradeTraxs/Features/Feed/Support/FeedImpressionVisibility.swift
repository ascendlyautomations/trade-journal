import SwiftUI
import UIKit

/// True when the feed timeline is the active visible tab surface (impressions only while active).
@MainActor
enum FeedImpressionVisibility {
    static var feedSurfaceActive = false
}

struct FeedImpressionTrackingModifier: ViewModifier {
    let contentKind: String
    let contentID: String
    let surface: String
    /// Trade cards are often taller than the viewport; qualify with ≥50% visible or ≥240pt in view.
    var tallCardQualification: Bool = false
    @State private var visibleFraction: CGFloat = 0
    @State private var visibleHeightInWindow: CGFloat = 0
    @State private var dwellTask: Task<Void, Never>?
    @State private var lastLoggedQualifiesForDwell: Bool?

    func body(content: Content) -> some View {
        content
            .background {
                GeometryReader { proxy in
                    Color.clear
                        .onAppear { updateVisibility(frame: proxy.frame(in: .global)) }
                        .onChange(of: proxy.frame(in: .global)) { _, frame in
                            updateVisibility(frame: frame)
                        }
                }
            }
            .onDisappear {
                dwellTask?.cancel()
                dwellTask = nil
            }
    }

    private func updateVisibility(frame: CGRect) {
        guard FeedImpressionVisibility.feedSurfaceActive,
              BackendV2FeatureFlags.recordsCreatorContentViews
        else {
            dwellTask?.cancel()
            dwellTask = nil
            return
        }
        guard let window = UIApplication.shared.connectedScenes
            .compactMap({ ($0 as? UIWindowScene)?.keyWindow })
            .first
        else { return }
        let intersection = frame.intersection(window.bounds)
        guard frame.height > 1 else { return }
        let ratio = intersection.height / frame.height
        visibleFraction = ratio
        visibleHeightInWindow = max(0, intersection.height)
        let qualifies = qualifiesForDwell(visibleFraction: ratio, visibleHeight: visibleHeightInWindow)
        if tallCardQualification, lastLoggedQualifiesForDwell != qualifies {
            lastLoggedQualifiesForDwell = qualifies
            FeedRotatingRankProbe.tradeImpressionVisibility(
                contentKind: contentKind,
                postID: contentID,
                visibleHeightPt: Double(visibleHeightInWindow),
                visibleFraction: Double(visibleFraction),
                qualifiesForDwell: qualifies
            )
        }
        if qualifies {
            guard dwellTask == nil else { return }
            dwellTask = Task { @MainActor in
                try? await Task.sleep(nanoseconds: 2_000_000_000)
                guard !Task.isCancelled,
                      qualifiesForDwell(
                          visibleFraction: visibleFraction,
                          visibleHeight: visibleHeightInWindow
                      )
                else { return }
                if tallCardQualification {
                    FeedRotatingRankProbe.tradeImpressionDwellQualified(
                        contentKind: contentKind,
                        postID: contentID,
                        visibleHeightPt: Double(visibleHeightInWindow),
                        visibleFraction: Double(visibleFraction)
                    )
                }
                FeedImpressionCoordinator.shared.trackVisibleContent(
                    kind: contentKind,
                    contentID: contentID,
                    surface: surface
                )
            }
        } else {
            dwellTask?.cancel()
            dwellTask = nil
        }
    }

    private func qualifiesForDwell(visibleFraction: CGFloat, visibleHeight: CGFloat) -> Bool {
        if visibleFraction >= 0.5 { return true }
        guard tallCardQualification else { return false }
        return visibleHeight >= 240
    }
}

extension View {
    func feedImpressionTracked(
        contentKind: String,
        contentID: String,
        surface: String = "feed",
        tallCardQualification: Bool = false
    ) -> some View {
        modifier(
            FeedImpressionTrackingModifier(
                contentKind: contentKind,
                contentID: contentID,
                surface: surface,
                tallCardQualification: tallCardQualification
            )
        )
    }
}