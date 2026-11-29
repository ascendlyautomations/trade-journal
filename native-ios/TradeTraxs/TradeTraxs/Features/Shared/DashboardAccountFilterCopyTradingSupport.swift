import Foundation

/// Copy-trading account filter keys, titles, and trade matching (mirrors web `tradeAccountSelection.ts`).
nonisolated enum DashboardAccountFilterCopyTradingSupport {
    static let copyGroupFilterPrefix = "copygroup:"
    static let copyTradingAllFilterKey = "copy-trading-all"

    static func copyGroupFilterValue(groupID: String) -> String {
        "\(copyGroupFilterPrefix)\(groupID)"
    }

    static func parseCopyGroupFilterValue(_ value: String) -> String? {
        guard value.hasPrefix(copyGroupFilterPrefix) else { return nil }
        let id = String(value.dropFirst(copyGroupFilterPrefix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
        return id.isEmpty ? nil : id
    }

    static func isCopyGroupFilterKey(_ value: String) -> Bool {
        parseCopyGroupFilterValue(value) != nil
    }

    /// Groups valid for account-filter Copy Trading entry (≥2 linked owned accounts, same as create rules).
    static func eligibleCopyTradingGroups(
        _ groups: [CopyTradingGroup],
        ownedAccounts accounts: [TradingAccount]
    ) -> [CopyTradingGroup] {
        let ownedIDs = Set(accounts.map(\.id.rawValue))
        return groups.filter { group in
            let resolved = group.accountIDs
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty && ownedIDs.contains($0) }
            return resolved.count >= CopyTradingGroupRules.minimumAccounts
        }
    }

    static func shouldShowCopyTradingMenu(
        groups: [CopyTradingGroup],
        ownedAccounts accounts: [TradingAccount]
    ) -> Bool {
        !eligibleCopyTradingGroups(groups, ownedAccounts: accounts).isEmpty
    }

    static func linkedAccountIDs(from groups: [CopyTradingGroup]) -> Set<String> {
        var ids = Set<String>()
        for group in groups {
            for raw in group.accountIDs {
                let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                if !trimmed.isEmpty { ids.insert(trimmed) }
            }
        }
        return ids
    }

    static func accountIDs(forGroupID groupID: String, groups: [CopyTradingGroup]) -> Set<String> {
        guard let group = groups.first(where: { $0.id == groupID }) else { return [] }
        return Set(
            group.accountIDs
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
        )
    }

    /// Owner account filter main list — individual accounts (including copy-group members) that are marked visible.
    static func standaloneMenuAccounts(
        from accounts: [TradingAccount],
        copyGroups: [CopyTradingGroup],
        preservingSelection selectedID: TradingAccountID?
    ) -> [TradingAccount] {
        _ = copyGroups
        return TradingAccountDropdownFilter.menuAccounts(
            from: accounts,
            preservingSelection: selectedID
        )
    }

    static func copyLinkedAccounts(
        accounts: [TradingAccount],
        groups: [CopyTradingGroup]
    ) -> [TradingAccount] {
        let linked = linkedAccountIDs(from: groups)
        guard !linked.isEmpty else { return [] }
        return accounts.filter { linked.contains($0.id.rawValue) }
            .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }

    /// Restore a persisted filter key without collapsing copy scopes to All Accounts when groups are not loaded yet.
    static func restoredFilter(
        fromPersistenceKey key: String?,
        accounts: [TradingAccount],
        copyGroups: [CopyTradingGroup],
        preserveUnresolvedCopyScope: Bool
    ) -> DashboardAccountFilter {
        let raw = filter(fromPersistenceKey: key)
        guard preserveUnresolvedCopyScope else {
            return sanitizedFilter(raw, accounts: accounts, copyGroups: copyGroups)
        }
        switch raw {
        case .copyTradingGroup(let groupID):
            let trimmed = groupID.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return .all }
            if copyGroups.contains(where: { $0.id == trimmed }) {
                return sanitizedFilter(raw, accounts: accounts, copyGroups: copyGroups)
            }
            return .copyTradingGroup(trimmed)
        case .copyTradingAll:
            if copyGroups.isEmpty { return .copyTradingAll }
            return sanitizedFilter(raw, accounts: accounts, copyGroups: copyGroups)
        default:
            return sanitizedFilter(raw, accounts: accounts, copyGroups: copyGroups)
        }
    }

    static func sanitizedFilter(
        _ filter: DashboardAccountFilter,
        accounts: [TradingAccount],
        copyGroups: [CopyTradingGroup]
    ) -> DashboardAccountFilter {
        switch filter {
        case .all:
            return filter
        case .copyTradingAll:
            return copyGroups.isEmpty ? .all : filter
        case .account:
            return DashboardAccountScopePolicy.sanitizedFilter(filter, accounts: accounts)
        case .copyTradingGroup(let groupID):
            let trimmed = groupID.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty,
                  copyGroups.contains(where: { $0.id == trimmed })
            else { return .all }
            return .copyTradingGroup(trimmed)
        }
    }

    static func persistenceKey(for filter: DashboardAccountFilter) -> String {
        switch filter {
        case .all:
            return "all"
        case .account(let id):
            if JournalSampleDataPolicy.isCanonicalAccount(id: id) { return "all" }
            if UUID(uuidString: id.rawValue) == nil { return "all" }
            return id.rawValue
        case .copyTradingAll:
            return copyTradingAllFilterKey
        case .copyTradingGroup(let groupID):
            return copyGroupFilterValue(groupID: groupID)
        }
    }

    static func filter(fromPersistenceKey key: String?) -> DashboardAccountFilter {
        guard let key, key != "all", !key.isEmpty else { return .all }
        if key == copyTradingAllFilterKey { return .copyTradingAll }
        if let groupID = parseCopyGroupFilterValue(key) {
            return .copyTradingGroup(groupID)
        }
        let accountID = TradingAccountID(key)
        if JournalSampleDataPolicy.isCanonicalAccount(id: accountID) { return .all }
        if UUID(uuidString: key) == nil { return .all }
        return .account(accountID)
    }

    static func menuTitle(
        for filter: DashboardAccountFilter,
        accounts: [TradingAccount],
        copyGroups: [CopyTradingGroup]
    ) -> String {
        switch filter {
        case .all:
            return "All Accounts"
        case .account(let id):
            if let account = accounts.first(where: { $0.id == id }) {
                return TradingAccountDisplay.ownerDropdownLine(for: account)
            }
            return "Account"
        case .copyTradingAll:
            return "All Copy Trading Accounts"
        case .copyTradingGroup(let groupID):
            if let group = copyGroups.first(where: { $0.id == groupID }) {
                return "Copy · \(group.name)"
            }
            return "Copy Trading Group"
        }
    }

    static func menuTitle(
        for scope: TradeAIPortfolioScope,
        accounts: [TradingAccount],
        copyGroups: [CopyTradingGroup]
    ) -> String {
        if let stored = scope.accountFilterDisplayName?.trimmingCharacters(in: .whitespacesAndNewlines),
           !stored.isEmpty
        {
            return stored
        }
        if let key = scope.accountFilterKey?.trimmingCharacters(in: .whitespacesAndNewlines),
           !key.isEmpty
        {
            return menuTitle(
                for: filter(fromPersistenceKey: key),
                accounts: accounts,
                copyGroups: copyGroups
            )
        }
        if let ids = scope.accountIds, ids.count == 1, let id = ids.first {
            return menuTitle(for: .account(TradingAccountID(id)), accounts: accounts, copyGroups: copyGroups)
        }
        return "All Accounts"
    }

    /// Combined All Accounts excludes accounts with `showInAccountDropdowns == false`.
    enum AllAccountsPolicy: Sendable {
        case analyticsCombinedTotals
        case membershipOnly
    }

    static func matchesTrade(
        _ trade: Trade,
        filter: DashboardAccountFilter,
        copyGroups: [CopyTradingGroup],
        allAccountsPolicy: AllAccountsPolicy = .analyticsCombinedTotals,
        accountShowInDropdowns: [TradingAccountID: Bool] = [:]
    ) -> Bool {
        switch filter {
        case .all:
            switch allAccountsPolicy {
            case .membershipOnly:
                return true
            case .analyticsCombinedTotals:
                return TradingAccountCombinedAllAccountsVisibility.contributes(
                    tradeAccountID: trade.accountID,
                    visibilityByAccountID: accountShowInDropdowns
                )
            }
        case .account(let id):
            return CopyTradePresentation.matchesParticipatingAccountFilter(trade: trade, accountID: id)
        case .copyTradingAll:
            let linked = linkedAccountIDs(from: copyGroups)
            guard !linked.isEmpty else { return false }
            return tradeMatchesLinkedCopyAccounts(trade, linkedAccountIDs: linked)
        case .copyTradingGroup(let groupID):
            let accountIDs = accountIDs(forGroupID: groupID, groups: copyGroups)
            guard !accountIDs.isEmpty else { return false }
            return tradeMatchesLinkedCopyAccounts(trade, linkedAccountIDs: accountIDs)
        }
    }

  private static func tradeMatchesLinkedCopyAccounts(
        _ trade: Trade,
        linkedAccountIDs: Set<String>
    ) -> Bool {
        if let rowID = trade.accountID?.rawValue, linkedAccountIDs.contains(rowID) {
            return true
        }
        guard trade.mode == .copyTraded, let metadata = trade.copyTrade else {
            return false
        }
        let participating = CopyTradePresentation.participatingAccountIDs(
            metadata: metadata,
            rowAccountID: trade.accountID
        )
        return participating.contains { linkedAccountIDs.contains($0.rawValue) }
    }

    /// One journal row per copy action for KPI math (avoids multiplying P&L across sibling rows).
    static func dedupeCopyTradedTradesForMetrics(_ trades: [Trade]) -> [Trade] {
        var seenBatches = Set<String>()
        var output: [Trade] = []
        for trade in trades {
            if trade.mode == .copyTraded,
               let key = CopyTradePresentation.batchKey(for: trade)
            {
                guard seenBatches.insert(key).inserted else { continue }
            }
            output.append(trade)
        }
        return output
    }

    static func shouldDedupeCopyMetrics(for filter: DashboardAccountFilter) -> Bool {
        switch filter {
        case .copyTradingAll, .copyTradingGroup:
            return true
        case .all, .account:
            return false
        }
    }
}