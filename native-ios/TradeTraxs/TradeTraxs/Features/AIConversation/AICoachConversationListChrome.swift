import SwiftUI

enum AICoachConversationListChrome {
    static func rowBackground(_ colors: SemanticColorPalette) -> Color {
        colors.surfaceSecondary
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
            .scrollContentBackground(.hidden)
            .background(
                AICoachConversationListChrome.canvasBackground(colors, presentation: presentation)
                    .ignoresSafeArea()
            )
            .listRowSeparatorTint(colors.separator)
    }
}