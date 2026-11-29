import SwiftUI

/// Multi-slide segment indicators, inset matches author row / overflow menu.
struct StorySlideProgressStrip: View {
    let slideCount: Int
    let activeIndex: Int
    /// When set, the active segment fills proportionally (0...1). When nil, segments use discrete completed styling.
    var activeSegmentProgress: Double?

    var body: some View {
        HStack(spacing: ExperienceSpacing.xxs) {
            ForEach(0..<slideCount, id: \.self) { index in
                segment(for: index)
            }
        }
        .storyViewerHeaderContrastShadow()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Story \(activeIndex + 1) of \(slideCount)")
        .accessibilityIdentifier("feed.story.progress")
    }

  @ViewBuilder
    private func segment(for index: Int) -> some View {
        let trackOpacity = 0.35
        let fillOpacity = 0.95

        if index < activeIndex {
            Capsule(style: .continuous)
                .fill(Color.white.opacity(fillOpacity))
                .frame(maxWidth: .infinity)
                .frame(height: 2)
        } else if index == activeIndex, let progress = activeSegmentProgress {
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule(style: .continuous)
                        .fill(Color.white.opacity(trackOpacity))
                    Capsule(style: .continuous)
                        .fill(Color.white.opacity(fillOpacity))
                        .frame(width: max(0, proxy.size.width * min(max(progress, 0), 1)))
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 2)
        } else {
            Capsule(style: .continuous)
                .fill(Color.white.opacity(index == activeIndex ? fillOpacity : trackOpacity))
                .frame(maxWidth: .infinity)
                .frame(height: 2)
        }
    }
}