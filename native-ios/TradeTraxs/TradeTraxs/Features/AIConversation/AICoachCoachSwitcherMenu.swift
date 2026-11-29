import SwiftUI

enum AICoachSurface: String, CaseIterable, Identifiable {
    case generalTrade
    case psychology
    case individualTrade

    var id: String { rawValue }

    var title: String {
        switch self {
        case .generalTrade: return "General Trade AI"
        case .psychology: return "Psychology Coach"
        case .individualTrade: return "Individual Trade AI"
        }
    }
}

/// Compact coach picker in the navigation bar (top trailing).
struct AICoachCoachSwitcherMenu: View {
    let current: AICoachSurface
    let onSelect: (AICoachSurface) -> Void

    @Environment(\.themeColors) private var colors

    var body: some View {
        Menu {
            ForEach(AICoachSurface.allCases) { surface in
                Button {
                    guard surface != current else { return }
                    ExperienceHaptics.play(.selection)
                    onSelect(surface)
                } label: {
                    if surface == current {
                        Label(surface.title, systemImage: "checkmark")
                    } else {
                        Text(surface.title)
                    }
                }
            }
        } label: {
            Image(systemName: "square.grid.2x2")
                .font(.body.weight(.medium))
                .foregroundStyle(colors.primaryText)
                .frame(minWidth: ExperienceAccessibility.minTouchTarget, minHeight: ExperienceAccessibility.minTouchTarget)
        }
        .accessibilityLabel("Switch AI coach")
        .accessibilityIdentifier("aiCoach.coachSwitcher")
    }
}