#if DEBUG
import SwiftUI

/// DEBUG-only probe exposing live tab paths for UI/integration tests and simulator validation.
///
/// Privacy-safe route summaries, no conversation/profile/trade IDs.
struct NavigationPathProbe: View {
    let store: NavigationStore

    var body: some View {
        Color.clear
            .frame(width: 1, height: 1)
            .accessibilityElement()
            .accessibilityIdentifier("navigation.probe")
            .accessibilityValue(probeValue)
            .accessibilityAddTraits(.updatesFrequently)
            .allowsHitTesting(false)
    }

    private var probeValue: String {
        let tab = store.selectedTab.rawValue
        let home = NavigationPathProbeFormatter.home(store.paths.home)
        let feed = NavigationPathProbeFormatter.feed(store.paths.feed)
        let messages = NavigationPathProbeFormatter.messages(store.paths.messages)
        let profile = NavigationPathProbeFormatter.profile(store.paths.profile)
        return "tab:\(tab)|home:\(home)|feed:\(feed)|messages:\(messages)|profile:\(profile)"
    }
}

nonisolated enum NavigationPathProbeFormatter {
    static func home(_ path: [HomeRoute]) -> String {
        path.map(homeRoute).joined(separator: ",")
    }

    static func feed(_ path: [FeedRoute]) -> String {
        path.map(feedRoute).joined(separator: ",")
    }

    static func messages(_ path: [MessagesRoute]) -> String {
        path.map(messagesRoute).joined(separator: ",")
    }

    static func profile(_ path: [ProfileRoute]) -> String {
        path.map(profileRoute).joined(separator: ",")
    }

    private static func homeRoute(_ route: HomeRoute) -> String {
        switch route {
        case .trades: return "trades"
        case .tradeDetail: return "tradeDetail"
        case .calendar: return "calendar"
        case .tradingDay: return "tradingDay"
        case .tools: return "tools"
        case .propFirm: return "propFirm"
        case .propFirmPayouts: return "propFirmPayouts"
        case .analyst: return "analyst"
        case .backtest: return "backtest"
        case .backtestCalendar: return "backtestCalendar"
        case .backtestTradingDay: return "backtestTradingDay"
        case .achievements: return "achievements"
        case .achievementDetail: return "achievementDetail"
        case .streaks: return "streaks"
        case .reports: return "reports"
        case .payouts: return "payouts"
        case .withdrawalDetail: return "withdrawalDetail"
        case .report: return "report"
        case .psychologyAnalytics: return "psychologyAnalytics"
        case .tradingRulesAnalytics: return "tradingRulesAnalytics"
        case .tradingRulesRuleDetail: return "tradingRulesRuleDetail"
        case .tradingRulesDayDetail: return "tradingRulesDayDetail"
        case .tradingRulesTrends: return "tradingRulesTrends"
        case .tradingRulesViolationHistory: return "tradingRulesViolationHistory"
        case .tradingScorecard: return "tradingScorecard"
        case .psychologyCoach: return "psychologyCoach"
        case .generalTradeCoach: return "generalTradeCoach"
        case .tradeAIConversation(_, _): return "tradeAIConversation"
        case .individualTradeAICoach: return "individualTradeAICoach"
        case .tradeAIHub: return "tradeAIHub"
        case .checkInHistory: return "checkInHistory"
        case .checkInDay: return "checkInDay"
        case .activity: return "activity"
        case .followRequests: return "followRequests"
        case .tradeRoomJoinRequest: return "tradeRoomJoinRequest"
        case .socialTrade: return "socialTrade"
        case .post: return "post"
        case .reel: return "reel"
        case .otherProfile: return "otherProfile"
        case .followers: return "followers"
        case .following: return "following"
        case .room: return "room"
        case .rooms: return "rooms"
        case .affiliate: return "affiliate"
        case .settings(let settings): return "settings(\(settings.rawValue))"
        }
    }

    private static func feedRoute(_ route: FeedRoute) -> String {
        switch route {
        case .post: return "post"
        case .reel: return "reel"
        case .story: return "story"
        case .trade: return "trade"
        case .achievement: return "achievement"
        case .profile: return "profile"
        case .followers: return "followers"
        case .following: return "following"
        case .explore: return "explore"
        case .suggestedTraders: return "suggestedTraders"
        case .leaderboard: return "leaderboard"
        case .rooms: return "rooms"
        case .room: return "room"
        case .roomMembers: return "roomMembers"
        case .roomInfo: return "roomInfo"
        case .manageRoom: return "manageRoom"
        case .roomSettings: return "roomSettings"
        case .settings(let settings): return "settings(\(settings.rawValue))"
        case .tradingRulesAnalytics: return "tradingRulesAnalytics"
        case .tradingRulesRuleDetail: return "tradingRulesRuleDetail"
        case .tradingRulesDayDetail: return "tradingRulesDayDetail"
        case .tradingRulesTrends: return "tradingRulesTrends"
        case .tradingRulesViolationHistory: return "tradingRulesViolationHistory"
        }
    }

    private static func messagesRoute(_ route: MessagesRoute) -> String {
        switch route {
        case .tradeAIHub: return "tradeAIHub"
        case .tradeAIConversation(_, _): return "tradeAIConversation"
        case .thread: return "thread"
        case .sharedTrade: return "sharedTrade"
        case .sharedPost: return "sharedPost"
        case .sharedReel: return "sharedReel"
        case .sharedAchievement: return "sharedAchievement"
        case .profile: return "profile"
        case .followers: return "followers"
        case .following: return "following"
        case .rooms: return "rooms"
        case .room: return "room"
        case .roomMembers: return "roomMembers"
        case .roomInfo: return "roomInfo"
        case .manageRoom: return "manageRoom"
        case .roomSettings: return "roomSettings"
        case .settings(let settings): return "settings(\(settings.rawValue))"
        case .tradingRulesAnalytics: return "tradingRulesAnalytics"
        case .tradingRulesRuleDetail: return "tradingRulesRuleDetail"
        case .tradingRulesDayDetail: return "tradingRulesDayDetail"
        case .tradingRulesTrends: return "tradingRulesTrends"
        case .tradingRulesViolationHistory: return "tradingRulesViolationHistory"
        }
    }

    private static func profileRoute(_ route: ProfileRoute) -> String {
        switch route {
        case .trade: return "trade"
        case .post: return "post"
        case .reel: return "reel"
        case .achievement: return "achievement"
        case .followers: return "followers"
        case .following: return "following"
        case .otherProfile: return "otherProfile"
        case .profileInsights: return "profileInsights"
        case .rooms: return "rooms"
        case .room: return "room"
        case .roomMembers: return "roomMembers"
        case .roomInfo: return "roomInfo"
        case .manageRoom: return "manageRoom"
        case .roomSettings: return "roomSettings"
        case .settings(let settings): return "settings(\(settings.rawValue))"
        case .help: return "help"
        case .affiliate: return "affiliate"
        case .referrals: return "referrals"
        case .activity: return "activity"
        case .followRequests: return "followRequests"
        case .tradeRoomJoinRequest: return "tradeRoomJoinRequest"
        case .admin(let adminRoute): return "admin(\(String(describing: adminRoute)))"
        case .tradingRulesAnalytics: return "tradingRulesAnalytics"
        case .tradingRulesRuleDetail: return "tradingRulesRuleDetail"
        case .tradingRulesDayDetail: return "tradingRulesDayDetail"
        case .tradingRulesTrends: return "tradingRulesTrends"
        case .tradingRulesViolationHistory: return "tradingRulesViolationHistory"
        }
    }
}
#endif
