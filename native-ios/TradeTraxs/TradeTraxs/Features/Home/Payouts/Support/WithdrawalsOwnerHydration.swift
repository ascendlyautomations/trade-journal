import Foundation

/// Owner withdrawal hydrate shared by Dashboard and Withdrawals — ledger, prop cycles, achievement extras.
@MainActor
enum WithdrawalsOwnerHydration {
    private struct NetworkPhases: Equatable {
        var ledger = false
        var cycles = false
        var achievements = false
    }

    private static var inFlight: Task<Void, Never>?
    private static var phasesByProfile: [String: NetworkPhases] = [:]

    /// True after ledger + achievements network passes completed; cycles required only when funded prop accounts exist.
    static func hasCompletedFullHydration(profileID: ProfileID, fundedAccountCount: Int) -> Bool {
        guard let phases = phasesByProfile[profileID.rawValue] else { return false }
        guard phases.ledger, phases.achievements else { return false }
        if fundedAccountCount > 0 {
            return phases.cycles
        }
        return true
    }

    static func invalidateNetworkPhases(profileID: ProfileID) {
        phasesByProfile[profileID.rawValue] = nil
    }

    /// Local fixture / preview seeding only — not used for network readiness elsewhere.
    static func markNetworkPhasesSatisfiedForLocalData(profileID: ProfileID) {
        phasesByProfile[profileID.rawValue] = NetworkPhases(ledger: true, cycles: true, achievements: true)
    }

    /// Single-flight hydrate; concurrent callers await the same task. Failed ledger/cycle fetches preserve store data and leave phases unset for retry.
    static func hydrate(
        profileID: ProfileID,
        accounts: [TradingAccount],
        trades: any TradeRepository,
        achievements: (any AchievementRepository)?,
        forceNetwork: Bool,
        loadAchievementLinks: Bool = false,
        demoModeActive: Bool
    ) async {
        if let inFlight {
            await inFlight.value
            if !forceNetwork,
               hasCompletedFullHydration(
                   profileID: profileID,
                   fundedAccountCount: fundedAccountCount(in: accounts)
               )
            {
                return
            }
        }

        let fundedCount = fundedAccountCount(in: accounts)
        var phases = phasesByProfile[profileID.rawValue] ?? NetworkPhases()
        if forceNetwork {
            phases = NetworkPhases()
        }
        let needsLedger = forceNetwork || !phases.ledger
        let needsCycles = fundedCount > 0 && (forceNetwork || !phases.cycles)
        let needsAchievements = achievements != nil && (forceNetwork || !phases.achievements)
        let needsLinks = loadAchievementLinks

        guard needsLedger || needsCycles || needsAchievements || needsLinks else { return }

        let task = Task { @MainActor in
            await runHydration(
                profileID: profileID,
                accounts: accounts,
                trades: trades,
                achievements: achievements,
                forceNetwork: forceNetwork,
                loadAchievementLinks: loadAchievementLinks,
                demoModeActive: demoModeActive,
                fundedCount: fundedCount
            )
        }
        inFlight = task
        await task.value
        inFlight = nil
    }

    private static func fundedAccountCount(in accounts: [TradingAccount]) -> Int {
        accounts.filter { PropFirmPayoutPolicy.supportsRecordPayout(for: $0) }.count
    }

    private static func fundedAccountIDs(in accounts: [TradingAccount]) -> [TradingAccountID] {
        accounts.filter { PropFirmPayoutPolicy.supportsRecordPayout(for: $0) }.map(\.id)
    }

    private static func runHydration(
        profileID: ProfileID,
        accounts: [TradingAccount],
        trades: any TradeRepository,
        achievements: (any AchievementRepository)?,
        forceNetwork: Bool,
        loadAchievementLinks: Bool,
        demoModeActive: Bool,
        fundedCount: Int
    ) async {
        let store = WithdrawalsHistoryStore.shared
        store.bindProfile(profileID)
        store.hydrateFromSessionCaches(profileID: profileID)

        if loadAchievementLinks, let achievements {
            do {
                let rows = try await achievements.withdrawalAchievementLinks(for: profileID)
                WithdrawalAchievementLinkStore.shared.applyFetched(rows)
            } catch {
                WithdrawalsTrace.log("achievementLinksFetchFailed", detail: error.localizedDescription)
            }
        }

        let fundedIDs = fundedAccountIDs(in: accounts)
        if !fundedIDs.isEmpty {
            store.hydrateCyclesFromSessionStore(profileID: profileID, accountIDs: fundedIDs)
        }

        var phases = phasesByProfile[profileID.rawValue] ?? NetworkPhases()
        let accountIDs = accounts.map(\.id)
        guard !accountIDs.isEmpty else {
            phasesByProfile[profileID.rawValue] = NetworkPhases(ledger: true, cycles: true, achievements: true)
            return
        }

        if forceNetwork || !phases.ledger {
            WithdrawalsTrace.log("ledgerFetchStarted", detail: "accounts=\(accountIDs.count) source=shared")
            do {
                let rows = try await trades.payoutEntries(for: accountIDs)
                var grouped: [TradingAccountID: [AccountPayoutEntry]] = [:]
                for accountID in accountIDs {
                    grouped[accountID] = []
                }
                for entry in rows {
                    grouped[entry.accountID, default: []].append(entry)
                }
                store.applyLedgerSnapshot(grouped, profileID: profileID)
                phases.ledger = true
                WithdrawalsTrace.log("ledgerFetchCompleted", detail: "entries=\(rows.count) source=shared")
            } catch {
                WithdrawalsTrace.log("ledgerFetchFailed", detail: error.localizedDescription)
            }
        }

        if fundedCount > 0,
           !ProMonetizationPolicy.shouldRestrictPropFirmMode(
               demoModeActive: demoModeActive,
               profileID: profileID
           ),
           forceNetwork || !phases.cycles
        {
            WithdrawalsTrace.log("cyclesFetchStarted", detail: "accounts=\(fundedIDs.count) source=shared")
            do {
                let cycles = try await trades.payoutCycleHistory(for: fundedIDs)
                var grouped: [TradingAccountID: [AccountPayoutCycle]] = [:]
                for accountID in fundedIDs {
                    grouped[accountID] = []
                }
                for cycle in cycles {
                    grouped[cycle.accountID, default: []].append(cycle)
                }
                for (accountID, accountCycles) in grouped {
                    SessionPayoutCyclesStore.shared.seed(accountCycles, for: accountID, profileID: profileID)
                }
                store.applyCyclesSnapshot(grouped, profileID: profileID)
                phases.cycles = true
                WithdrawalsTrace.log(
                    "cyclesFetchCompleted",
                    detail: "cycles=\(cycles.count) source=shared"
                )
            } catch {
                WithdrawalsTrace.log("cyclesFetchFailed", detail: error.localizedDescription)
            }
        } else if fundedCount == 0 {
            phases.cycles = true
        }

        if let achievements, forceNetwork || !phases.achievements {
            let recorded = PayoutHistorySupport.buildHistory(
                accounts: accounts,
                entriesByAccount: store.ledgerByAccount,
                cyclesByAccount: store.cyclesByAccount
            )
            let extras = await PayoutHistorySupport.loadMissingAchievementPayouts(
                achievements: achievements,
                profileID: profileID,
                recorded: recorded
            )
            store.setAchievementPayouts(extras)
            phases.achievements = true
        }

        phasesByProfile[profileID.rawValue] = phases
    }
}