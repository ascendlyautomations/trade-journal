import Foundation

// MARK: - Per-tab push routes (NavigationStack path elements)

/// Home tab push hierarchy (journal cockpit).
enum HomeRoute: Hashable, Codable, Sendable {
    case trades
    case tradeDetail(TradeID)
    /// Month calendar root.
    case calendar
    /// Futures trading day detail (`YYYY-MM-DD` trading-day key).
    case tradingDay(String)
    case tools
    case propFirm(TradingAccountID)
    case propFirmPayouts(TradingAccountID)
    case analyst
    case backtest
    /// Backtest-only month calendar (TraxsPro).
    case backtestCalendar
    /// Backtest trading day (`YYYY-MM-DD`) from Backtest Calendar.
    case backtestTradingDay(String)
    case achievements
    case achievementDetail(AchievementID)
    case streaks
    /// AI reports catalog (weekly / monthly / yearly / custom).
    case reports
    /// Owner withdrawal history (live ledger + prop cycles).
    case payouts
    /// Single withdrawal / payout history row (`PayoutHistoryItem.id`).
    case withdrawalDetail(String)
    /// Single report detail (generated or notification deep-link).
    case report(ReportID)
    /// Owner-only psychology analytics detail.
    case psychologyAnalytics
    /// Personal trading rules, compliance, violations, trends, and impact.
    case tradingRulesAnalytics
    /// Drill-down for a single rule’s compliance history.
    case tradingRulesRuleDetail(String)
    /// Violations for one Eastern trading day (`YYYY-MM-DD`).
    case tradingRulesDayDetail(String)
    /// Weekly / monthly compliance trend charts for the active analytics scope.
    case tradingRulesTrends
    /// All violation history groups for the active analytics scope.
    case tradingRulesViolationHistory
    /// Trading Scorecard Phase 1 (plan-adherence composite + category breakdown).
    case tradingScorecard
    /// Owner-only psychology coach (AI explains deterministic facts).
    case psychologyCoach
    /// Account-wide Trade AI coaching thread (Messages inbox).
    case generalTradeCoach
    /// Owner-only check-in history list.
    case checkInHistory
    /// Owner-only check-in + trades for one Eastern trading day.
    case checkInDay(String)
    /// Full-screen Trade AI conversation for a journal trade.
    case tradeAIConversation(tradeID: TradeID, conversationID: AIConversationID?)
    /// Individual Trade AI hub (trade-scoped conversation list).
    case individualTradeAICoach
    /// General Trade AI hub (portfolio conversations).
    case tradeAIHub
    /// Notifications / Activity inbox opened from Dashboard.
    case activity
    /// Pending follow requests opened from Activity.
    case followRequests
    /// Trade Room join request detail opened from Activity / push.
    case tradeRoomJoinRequest(String)
    /// Social / shared trade detail (not owner journal AI detail).
    case socialTrade(TradeID)
    case post(PostID)
    case reel(ReelID)
    case otherProfile(ProfileID)
    /// Followers list for the profile currently on this stack.
    case followers(ProfileID)
    /// Following list for the profile currently on this stack.
    case following(ProfileID)
    case room(RoomID)
    case rooms
    case affiliate
    /// Hierarchical Settings, owned by the Home tab stack that opened Settings.
    case settings(SettingsRoute)
}

/// Feed / Social tab push hierarchy.
enum FeedRoute: Hashable, Codable, Sendable {
    case post(PostID)
    case reel(ReelID)
    case story(StoryID)
    case trade(TradeID)
    case achievement(AchievementID)
    case profile(ProfileID)
    /// Followers list for the profile currently on this stack.
    case followers(ProfileID)
    /// Following list for the profile currently on this stack.
    case following(ProfileID)
    case explore
    case suggestedTraders
    case leaderboard
    case rooms
    case room(RoomID)
    case roomMembers(RoomID)
    case roomInfo(RoomID)
    case manageRoom(RoomID)
    case roomSettings(RoomID)
    /// Hierarchical Settings, owned by the Feed tab stack that opened Settings.
    case settings(SettingsRoute)
    case tradingRulesAnalytics
    case tradingRulesRuleDetail(String)
    case tradingRulesDayDetail(String)
    case tradingRulesTrends
    case tradingRulesViolationHistory
}

/// Messages tab push hierarchy (DMs + Trade Rooms opened from inbox).
enum MessagesRoute: Hashable, Codable, Sendable {
    case tradeAIHub
    case tradeAIConversation(AIConversationID, tradeID: TradeID?)
    case thread(ConversationID)
    case sharedTrade(TradeID)
    case sharedPost(PostID)
    case sharedReel(ReelID)
    case sharedAchievement(AchievementID)
    case profile(ProfileID)
    /// Followers list for the profile currently on this stack.
    case followers(ProfileID)
    /// Following list for the profile currently on this stack.
    case following(ProfileID)
    case rooms
    case room(RoomID)
    case roomMembers(RoomID)
    case roomInfo(RoomID)
    case manageRoom(RoomID)
    case roomSettings(RoomID)
    /// Hierarchical Settings, owned by the Messages tab stack that opened Settings.
    case settings(SettingsRoute)
    case tradingRulesAnalytics
    case tradingRulesRuleDetail(String)
    case tradingRulesDayDetail(String)
    case tradingRulesTrends
    case tradingRulesViolationHistory
}

/// Profile (You) tab push hierarchy.
enum ProfileRoute: Hashable, Codable, Sendable {
    case activity
    /// Followers list for a profile (own or other).
    case followers(ProfileID)
    /// Following list for a profile (own or other).
    case following(ProfileID)
    case followRequests
    case tradeRoomJoinRequest(String)
    /// Hierarchical Settings destination, push multiple cases for nested stacks.
    case settings(SettingsRoute)
    case referrals
    case affiliate
    case help
    case otherProfile(ProfileID)
    case profileInsights
    case trade(TradeID)
    case post(PostID)
    case reel(ReelID)
    case achievement(AchievementID)
    case rooms
    case room(RoomID)
    case roomMembers(RoomID)
    case roomInfo(RoomID)
    case manageRoom(RoomID)
    case roomSettings(RoomID)
    /// Admin utility subdestinations (pushed above Settings → Admin).
    case admin(AdminRoute)
    case tradingRulesAnalytics
    case tradingRulesRuleDetail(String)
    case tradingRulesDayDetail(String)
    case tradingRulesTrends
    case tradingRulesViolationHistory
}

/// Settings navigation hierarchy (Instagram / Apple Settings style).
///
/// Deep-link segments match web `/settings#…` where applicable.
/// Nested leaves (e.g. Messages notification prefs) use hyphenated segments.
enum SettingsRoute: String, Hashable, Codable, Sendable, CaseIterable {
    case home
    case account
    case security
    case profile
    case notifications
    case appearance
    case notificationsTradetraxsReminders = "notifications-tradetraxs-reminders"
    case notificationsMessages = "notifications-messages"
    case notificationsSocial = "notifications-social"
    case notificationsRooms = "notifications-rooms"
    case notificationsAchievements = "notifications-achievements"
    case notificationsProduct = "notifications-product"
    case subscription
    case tradingAccounts = "trading-accounts"
    case tradingAnalytics = "trading-analytics"
    case brokerIntegrations = "broker-integrations"
    case copyTradingAccounts = "copy-trading-accounts"
    case payouts
    case propFirmExpenses = "prop-firm-expenses"
    /// One withdrawal opened from Withdrawals. The row id lives in ``WithdrawalDetailSelection``.
    case withdrawalDetail = "withdrawal-detail"
    case privacy
    case privacyBlockedAccounts = "privacy-blocked-accounts"
    case privacyMutedAccounts = "privacy-muted-accounts"
    case privacyMessageAudience = "privacy-message-audience"
    case affiliate
    case vault
    case storyArchive = "story-archive"
    case support
    case productFeedback = "product-feedback"
    case supportContact = "support-contact"
    case supportFeedback = "support-feedback"
    case supportBugReport = "support-bug-report"
    case admin
    case whatsNew = "whats-new"
    case about
    case legalTerms = "legal-terms"
    case legalPrivacy = "legal-privacy"
    case legalCommunityGuidelines = "legal-community-guidelines"
    case legalRefund = "legal-refund"

    var title: String {
        switch self {
        case .home: return "Settings"
        case .account: return "Account"
        case .security: return "Security"
        case .profile: return "Profile"
        case .notifications: return "Notifications"
        case .appearance: return "Appearance"
        case .notificationsTradetraxsReminders: return "TradeTraxs Reminders"
        case .notificationsMessages: return "Messages"
        case .notificationsSocial: return "Social Activity"
        case .notificationsRooms: return "Trade Rooms"
        case .notificationsAchievements: return "Achievements"
        case .notificationsProduct: return "Product Updates"
        case .subscription: return "Plan"
        case .tradingAccounts: return "Manage Accounts"
        case .tradingAnalytics: return "Trading Rules"
        case .brokerIntegrations: return "Broker Integrations"
        case .copyTradingAccounts: return "Copy Trading Accounts"
        case .payouts: return "Withdrawals"
        case .propFirmExpenses: return "Expense Tracker"
        case .withdrawalDetail: return "Withdrawal"
        case .privacy: return "Privacy"
        case .privacyBlockedAccounts: return "Blocked Accounts"
        case .privacyMutedAccounts: return "Muted Accounts"
        case .privacyMessageAudience: return "Who Can Message Me"
        case .affiliate: return "Referrals"
        case .vault: return "Vault"
        case .storyArchive: return "Story Archive"
        case .support: return "Help & Support"
        case .productFeedback: return "Product Feedback"
        case .supportContact: return "Contact Support"
        case .supportFeedback: return "Product Feedback"
        case .supportBugReport: return "Report a Bug"
        case .admin: return ""
        case .whatsNew: return "What's New"
        case .about: return "About TradeTraxs"
        case .legalTerms: return "Terms & Conditions"
        case .legalPrivacy: return "Privacy Policy"
        case .legalCommunityGuidelines: return "Community Guidelines"
        case .legalRefund: return "Refund Policy"
        }
    }

    /// Parses web hash / path segments, including trading-accounts aliases.
    static func fromDeepLinkSegment(_ raw: String) -> SettingsRoute? {
        let key = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let exact = SettingsRoute(rawValue: key) { return exact }
        switch key {
        case "rules", "dashboard-risk", "prop-firm":
            return .tradingAccounts
        case "copy-trading-groups", "copy-trading-accounts":
            return .copyTradingAccounts
        case "messages":
            return .notificationsMessages
        case "terms", "terms-of-service":
            return .legalTerms
        case "privacy-policy":
            return .legalPrivacy
        case "community-guidelines":
            return .legalCommunityGuidelines
        case "refund", "refund-policy":
            return .legalRefund
        default:
            return nil
        }
    }
}

/// Legacy web settings tab names, retained for call-site clarity.
typealias SettingsSection = SettingsRoute

/// Auth stack routes (pre-main-shell).
enum AuthRoute: Hashable, Codable, Sendable {
    case login
    case resetPassword
    case onboarding
    case choosePlan
    case finishTrial
}
