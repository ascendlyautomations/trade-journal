import Foundation

/// Marketing / gating surface for the three native AI coaches (no runtime services).
nonisolated enum AICoachKind: String, Sendable, CaseIterable {
    case individualTrade
    case generalTrade
    case psychology

    var navigationTitle: String {
        switch self {
        case .individualTrade: return "Individual Trade AI"
        case .generalTrade: return "General Trade AI"
        case .psychology: return "Psychology Coach"
        }
    }

    var scopeLabel: String {
        switch self {
        case .individualTrade: return "Trade context · NQ long · Mar 14, 2026"
        case .generalTrade: return "All accounts · Last 30 days"
        case .psychology: return "All accounts · Last 90 days"
        }
    }

    var scopeDetail: String? {
        switch self {
        case .individualTrade: return "Sample journal trade only"
        case .generalTrade: return "Fictional aggregates for demo"
        case .psychology: return "Fictional check-in trends for demo"
        }
    }

    init?(homeRoute: HomeRoute) {
        switch homeRoute {
        case .generalTradeCoach, .tradeAIHub:
            self = .generalTrade
        case .psychologyCoach:
            self = .psychology
        case .individualTradeAICoach, .tradeAIConversation:
            self = .individualTrade
        default:
            return nil
        }
    }

    init?(surface: AICoachSurface) {
        switch surface {
        case .generalTrade: self = .generalTrade
        case .psychology: self = .psychology
        case .individualTrade: self = .individualTrade
        }
    }
}