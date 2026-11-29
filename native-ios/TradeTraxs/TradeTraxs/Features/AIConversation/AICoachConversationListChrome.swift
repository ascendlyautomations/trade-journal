import SwiftUI

private struct AICoachConversationListPresentationKey: EnvironmentKey {
    static let defaultValue = AICoachConversationListChrome.Presentation.navigationPush
}

extension EnvironmentValues {
    var aiCoachConversationListPresentation: AICoachConversationListChrome.Presentation {
        get { self[AICoachConversationListPresentationKey.self] }
        set { self[AICoachConversationListPresentationKey.self] = newValue }
    }
}

enum AICoachConversationListChrome {
    /// List row fill — light: white; dark: flush with nav canvas or sheet chrome (separators define rows).
    static func rowBackground(
        _ colors: SemanticColorPalette,
        colorScheme: ColorScheme,
        presentation: Presentation
    ) -> Color {
        switch colorScheme {
        case .light:
            return colors.backgroundSecondary
        case .dark:
            switch presentation {
            case .navigationPush:
                return colors.backgroundPrimary
            case .sheet:
                return colors.sheetBackground
            }
        @unknown default:
            return colors.backgroundSecondary
        }
    }

    static func canvasBackground(_ colors: SemanticColorPalette, presentation: Presentation) -> Color {
        switch presentation {
        case .sheet:
            return colors.sheetBackground
        case .navigationPush:
            return colors.primaryBackground
        }
    }

    enum Presentation {
        case sheet
        case navigationPush
    }
}

extension View {
    func aiCoachConversationListCanvas(
        presentation: AICoachConversationListChrome.Presentation
    ) -> some View {
        modifier(AICoachConversationListCanvasModifier(presentation: presentation))
    }
}

private struct AICoachConversationListCanvasModifier: ViewModifier {
    let presentation: AICoachConversationListChrome.Presentation
    @Environment(\.themeColors) private var colors

    func body(content: Content) -> some View {
        content
            .environment(\.aiCoachConversationListPresentation, presentation)
            .scrollContentBackground(.hidden)
            .background(
                AICoachConversationListChrome.canvasBackground(colors, presentation: presentation)
                    .ignoresSafeArea()
            )
            .listRowSeparatorTint(colors.separator)
    }
}