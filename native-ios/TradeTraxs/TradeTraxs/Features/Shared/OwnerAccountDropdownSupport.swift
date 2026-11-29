import Foundation
import OSLog
#if canImport(UIKit)
import UIKit
#endif

/// Owner-only account dropdown resolution + DEBUG presence diagnostics (never logs numbers).
@MainActor
enum OwnerAccountDropdownSupport {
    enum Boundary: String, Sendable {
        case dashboard = "dashboard.accountMenu"
        case trades = "trades.accountMenu"
        case calendar = "calendar.accountMenu"
        case addTrade = "addTrade.accountPicker"
        case csvImport = "csvImport.accountPicker"
        case achievement = "createAchievement.accountPicker"
    }

    struct Presence: Sendable {
        var accountCount: Int
        var modeAvailableCount: Int
        var numberAvailableCount: Int
        var sourceKind: String
    }

    static func menuAccounts(
        profileID: ProfileID?,
        fallback: [TradingAccount],
        preservingSelection selectedID: TradingAccountID?,
        detailCache: DetailPresentationCache? = nil
    ) -> [TradingAccount] {
        let resolved = resolvedAccounts(
            profileID: profileID,
            fallback: fallback,
            detailCache: detailCache
        )
        return TradingAccountDropdownFilter.menuAccounts(
            from: resolved,
            preservingSelection: selectedID
        )
    }

    /// Prefer full REST owner snapshot from ``SessionAccountsStore`` over partial dashboard/bootstrap rows.
    static func resolvedAccounts(
        profileID: ProfileID?,
        fallback: [TradingAccount],
        detailCache: DetailPresentationCache? = nil
    ) -> [TradingAccount] {
        guard let profileID else { return fallback }
        if let cached = SessionAccountsStore.shared.cached(for: profileID), !cached.isEmpty {
            let kind = SessionAccountsStore.shared.snapshotKind(for: profileID)
            if kind == .rest {
                return cached
            }
            let withInsights = overlayAuthoritativeInsights(cached, profileID: profileID)
            return mergePreferringOwnerFields(primary: withInsights, secondary: fallback)
        }
        if let disk = SessionDiskCache.loadAccounts(for: profileID),
           !disk.isEmpty,
           !TradingAccountOwnerDiagnostics.looksLikeSessionSummaryStub(disk)
        {
            SessionAccountsStore.shared.seed(
                disk,
                for: profileID,
                detailCache: detailCache,
                kind: .rest
            )
            return disk
        }
        if let detail = detailCache?.accounts(for: profileID), !detail.isEmpty {
            SessionAccountsStore.shared.seed(
                detail,
                for: profileID,
                detailCache: detailCache,
                kind: .dashboard
            )
            return detail
        }
        if let cachedDashboard = BackendV2BootstrapDiskCache.loadDashboard(viewerID: profileID.rawValue) {
            let accounts = DashboardBootstrapApplier.mappedAccounts(
                from: cachedDashboard.bootstrap,
                ownerID: profileID
            )
            if !accounts.isEmpty {
                SessionAccountsStore.shared.seed(
                    accounts,
                    for: profileID,
                    detailCache: detailCache,
                    kind: .dashboard
                )
                return accounts
            }
        }
        return fallback
    }

    static func snapshotKindLabel(
        for profileID: ProfileID?,
        resolvedAccounts accounts: [TradingAccount]
    ) -> String {
        guard let profileID else {
            return accounts.isEmpty ? "unknown" : "fallback"
        }
        if SessionAccountsStore.shared.cached(for: profileID)?.isEmpty == false {
            return SessionAccountsStore.shared.snapshotKind(for: profileID)?.rawValue ?? "session"
        }
        if SessionDiskCache.loadAccounts(for: profileID)?.isEmpty == false {
            return "cache"
        }
        if BackendV2BootstrapDiskCache.loadDashboard(viewerID: profileID.rawValue) != nil,
           !accounts.isEmpty
        {
            return "cache"
        }
        return accounts.isEmpty ? "unknown" : "fallback"
    }

    /// Menu panel width, 80% of screen, clamped to leave 16pt margins on each edge.
    static func filterMenuPanelWidth(screenWidth: CGFloat? = nil) -> CGFloat {
        let screen = screenWidth ?? currentScreenWidth()
        return min(screen * 0.80, screen - 32)
    }

    static let filterMenuPanelSpacingBelowAnchor: CGFloat = 6
    static let filterMenuPanelEdgeMargin: CGFloat = 16

    static let filterMenuAllAccountsRowHeight: CGFloat = 44
    static let filterMenuAccountRowHeight: CGFloat = 44
    static let filterMenuManageAccountsRowHeight: CGFloat = 48
    static let filterMenuMaxScrollHeightFraction: CGFloat = 0.55

    /// Scroll only when account rows exceed ~55% of screen height.
    static func filterMenuMaxAccountsScrollHeight(screenHeight: CGFloat) -> CGFloat {
        screenHeight * filterMenuMaxScrollHeightFraction
    }

    static func filterMenuIntrinsicHeight(accountCount: Int, dividerHeight: CGFloat = 1) -> CGFloat {
        filterMenuAllAccountsRowHeight
            + dividerHeight
            + CGFloat(accountCount) * filterMenuAccountRowHeight
            + dividerHeight
            + filterMenuManageAccountsRowHeight
    }

    /// Aligns the panel to the selector's leading edge, clamped inside screen margins.
    static func clampedPanelOriginX(
        anchorMinX: CGFloat,
        panelWidth: CGFloat,
        screenWidth: CGFloat? = nil
    ) -> CGFloat {
        let screen = screenWidth ?? currentScreenWidth()
        let margin = filterMenuPanelEdgeMargin
        let maxOrigin = screen - margin - panelWidth
        return min(max(anchorMinX, margin), maxOrigin)
    }

    static func presence(for accounts: [TradingAccount], sourceKind: String) -> Presence {
        Presence(
            accountCount: accounts.count,
            modeAvailableCount: accounts.count,
            numberAvailableCount: accounts.filter { $0.accountNumber?.isEmpty == false }.count,
            sourceKind: sourceKind
        )
    }

    static func logBoundary(
        _ boundary: Boundary,
        accounts: [TradingAccount],
        profileID: ProfileID?,
        detailCache: DetailPresentationCache? = nil
    ) {
        #if DEBUG
        let resolved = resolvedAccounts(
            profileID: profileID,
            fallback: accounts,
            detailCache: detailCache
        )
        let menu = TradingAccountDropdownFilter.menuAccounts(from: resolved, preservingSelection: nil)
        let kind = snapshotKindLabel(for: profileID, resolvedAccounts: resolved)
        let stats = presence(for: menu, sourceKind: kind)
        Logger(subsystem: AppLog.subsystem, category: "OwnerAccountDropdown").debug(
            """
            ownerAccountDropdown boundary=\(boundary.rawValue, privacy: .public) \
            accountCount=\(stats.accountCount, privacy: .public) \
            modeAvailableCount=\(stats.modeAvailableCount, privacy: .public) \
            numberAvailableCount=\(stats.numberAvailableCount, privacy: .public) \
            sourceKind=\(stats.sourceKind, privacy: .public)
            """
        )
        #else
        _ = (boundary, accounts, profileID)
        #endif
    }

    private static func mergePreferringOwnerFields(
        primary: [TradingAccount],
        secondary: [TradingAccount]
    ) -> [TradingAccount] {
        let secondaryByID = Dictionary(uniqueKeysWithValues: secondary.map { ($0.id, $0) })
        return primary.map { enrich($0, with: secondaryByID[$0.id]) }
    }

    private static func currentScreenWidth() -> CGFloat {
        #if canImport(UIKit)
        UIScreen.main.bounds.width
        #else
        390
        #endif
    }

    private static func enrich(_ account: TradingAccount, with other: TradingAccount?) -> TradingAccount {
        guard let other else { return account }
        var merged = account
        if merged.accountNumber == nil { merged.accountNumber = other.accountNumber }
        if merged.size == nil { merged.size = other.size }
        if merged.propFirmRules == nil { merged.propFirmRules = other.propFirmRules }
        if merged.customPublicStatus == nil { merged.customPublicStatus = other.customPublicStatus }
        return merged
    }

    /// Full owner account list for copy-group eligibility (not limited to dropdown-visible rows).
    static func ownedAccountsForCopyTradingEligibility(
        profileID: ProfileID?,
        menuVisibleFallback: [TradingAccount],
        detailCache: DetailPresentationCache? = nil
    ) -> [TradingAccount] {
        guard let profileID else { return menuVisibleFallback }
        if let session = SessionAccountsStore.shared.cached(for: profileID),
           !session.isEmpty,
           SessionAccountsStore.shared.snapshotKind(for: profileID) == .rest
        {
            return session
        }
        if let latest = AccountMutationStore.shared.latestOwnerAccounts(for: profileID), !latest.isEmpty {
            return latest
        }
        return resolvedAccounts(
            profileID: profileID,
            fallback: menuVisibleFallback,
            detailCache: detailCache
        )
    }

    /// Insights from disk REST cache, then in-session mutation snapshot when present (wins over bootstrap defaults).
    private static func overlayAuthoritativeInsights(
        _ accounts: [TradingAccount],
        profileID: ProfileID
    ) -> [TradingAccount] {
        let fromDisk = overlayInsightsFromDiskSnapshot(accounts, profileID: profileID)
        return overlayInsightsFromMutationSnapshot(fromDisk, profileID: profileID)
    }

    private static func overlayInsightsFromMutationSnapshot(
        _ accounts: [TradingAccount],
        profileID: ProfileID
    ) -> [TradingAccount] {
        guard let latest = AccountMutationStore.shared.latestOwnerAccounts(for: profileID) else {
            return accounts
        }
        let insightsByID = Dictionary(
            uniqueKeysWithValues: latest.map { account in
                (account.id, (account.showInAccountDropdowns, account.customPublicStatus))
            }
        )
        return accounts.map { account in
            guard let insight = insightsByID[account.id] else { return account }
            var merged = account
            merged.showInAccountDropdowns = insight.0
            if let status = insight.1 { merged.customPublicStatus = status }
            return merged
        }
    }

    /// Session disk cache is written from REST owner selects and carries authoritative insights toggles.
    private static func overlayInsightsFromDiskSnapshot(
        _ accounts: [TradingAccount],
        profileID: ProfileID
    ) -> [TradingAccount] {
        guard let disk = SessionDiskCache.loadAccounts(for: profileID),
              !disk.isEmpty,
              !TradingAccountOwnerDiagnostics.looksLikeSessionSummaryStub(disk)
        else { return accounts }
        let insightsByID = Dictionary(
            uniqueKeysWithValues: disk.map { account in
                (account.id, (account.showInAccountDropdowns, account.customPublicStatus))
            }
        )
        return accounts.map { account in
            guard let insight = insightsByID[account.id] else { return account }
            var merged = account
            merged.showInAccountDropdowns = insight.0
            if let status = insight.1 { merged.customPublicStatus = status }
            return merged
        }
    }
}

extension OwnerAccountsSnapshotKind {
    fileprivate var rawValue: String {
        switch self {
        case .rest: return "session"
        case .dashboard: return "cache"
        }
    }
}
