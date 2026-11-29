import SwiftUI

/// Dashboard / Settings withdrawal history, observes ``WithdrawalsHistoryStore`` directly.
struct PayoutsScreenView: View {
    @Bindable private var withdrawalsHistory = WithdrawalsHistoryStore.shared
    @Bindable private var withdrawalAchievementLinks = WithdrawalAchievementLinkStore.shared
    @State private var accountsViewModel: ManageAccountsViewModel
    @State private var scopeController = WithdrawalsScopeController()
    @State private var isRevalidatingCycles = false

    @Environment(\.themeColors) private var colors
    @Environment(\.stackNavigation) private var stackNavigation
    @Environment(\.appEnvironment) private var appEnvironment

    private let data: DataEnvironment?
    private let navigationCoordinator: NavigationCoordinator?

    init(data: DataEnvironment, navigationCoordinator: NavigationCoordinator? = nil) {
        self.data = data
        self.navigationCoordinator = navigationCoordinator
        _accountsViewModel = State(
            initialValue: ManageAccountsViewModel(
                trades: data.trades,
                session: data.session,
                detailCache: data.detailCache
            )
        )
    }

    init(viewModel: ManageAccountsViewModel) {
        self.data = nil
        self.navigationCoordinator = nil
        _accountsViewModel = State(initialValue: viewModel)
    }

    private var usesWithdrawalsAccountScope: Bool { data != nil }

    private var historyItems: [PayoutHistoryItem] {
        if usesWithdrawalsAccountScope {
            return PayoutHistorySupport.withdrawalsScreenHistoryItems(
                accounts: accountsViewModel.accounts,
                entriesByAccount: withdrawalsHistory.ledgerByAccount,
                cyclesByAccount: withdrawalsHistory.cyclesByAccount,
                achievementPayouts: withdrawalsHistory.achievementPayouts,
                accountFilter: scopeController.accountFilter,
                copyTradingGroups: OwnerAccountFilterMenuSupport.copyGroups(for: scopeController.profileID)
            )
        }
        return PayoutHistorySupport.withdrawalsScreenHistoryItems(
            accounts: accountsViewModel.accounts,
            entriesByAccount: withdrawalsHistory.ledgerByAccount,
            cyclesByAccount: withdrawalsHistory.cyclesByAccount,
            achievementPayouts: withdrawalsHistory.achievementPayouts
        )
    }

    private var accountsByID: [TradingAccountID: TradingAccount] {
        Dictionary(uniqueKeysWithValues: accountsViewModel.accounts.map { ($0.id, $0) })
    }

    private var liveWithdrawals: [PayoutHistoryItem] {
        PayoutHistorySupport.liveWithdrawals(from: historyItems, accountsByID: accountsByID)
    }

    private var propPayouts: [PayoutHistoryItem] {
        PayoutHistorySupport.propPayouts(from: historyItems, accountsByID: accountsByID)
    }

    private var totalWithdrawals: Decimal {
        PayoutHistorySupport.summary(for: historyItems).total
    }

    private var equityCurvePoints: [PayoutEquityCurvePoint] {
        PayoutEquityCurveSupport.buildPoints(from: historyItems)
    }

    var body: some View {
        Group {
            if let error = accountsViewModel.errorMessage,
               accountsViewModel.accounts.isEmpty,
               !accountsViewModel.isLoading
            {
                ExperienceErrorState(
                    title: "Couldn't load withdrawals",
                    message: error,
                    onRetry: { Task { await hydrateWithdrawalsScreen() } }
                )
            } else {
                content
            }
        }
        .experienceScreenBackground()
        .experienceNavigationTitle("Withdrawals")
        .toolbar {
            if data != nil, let navigationCoordinator {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        ExperienceHaptics.play(.selection)
                        navigationCoordinator.openCompose(.withdrawal)
                    } label: {
                        Image(systemName: "plus")
                            .font(.body.weight(.semibold))
                            .frame(
                                width: ExperienceAccessibility.minTouchTarget,
                                height: ExperienceAccessibility.minTouchTarget
                            )
                            .contentShape(Rectangle())
                    }
                    .accessibilityLabel("Add Withdrawal")
                    .accessibilityIdentifier("withdrawals.add")
                }
            }
        }
        .toolbar(.hidden, for: .tabBar)
        .onAppear {
            WithdrawalsTrace.log("viewAppeared")
            WithdrawalsTrace.storeIdentity("withdrawalsScreen")
            syncWithdrawalsScopeFromAccounts()
            _ = scopeController.applyInheritedDashboardAccountFilterIfNeeded()
        }
        .onReceive(NotificationCenter.default.publisher(for: .dashboardDestinationAccountFilterSeedDidSet)) { _ in
            guard usesWithdrawalsAccountScope else { return }
            _ = scopeController.applyInheritedDashboardAccountFilterIfNeeded()
        }
        .onChange(of: CopyTradingGroupsMutationStore.shared.revision) { _, _ in
            guard usesWithdrawalsAccountScope else { return }
            scopeController.handleCopyTradingGroupsMutation()
        }
        .onDisappear {
            WithdrawalsHydrationPriorityGate.setScreenActive(false)
        }
        .refreshable {
            WithdrawalsHydrationPriorityGate.setScreenActive(true)
            defer { WithdrawalsHydrationPriorityGate.setScreenActive(false) }
            await hydrateWithdrawalsScreen()
        }
        .task {
            WithdrawalsTrace.log("taskStarted")
            WithdrawalsHydrationPriorityGate.setScreenActive(true)
            defer { WithdrawalsHydrationPriorityGate.setScreenActive(false) }
            await hydrateWithdrawalsScreen()
        }
        .onReceive(NotificationCenter.default.publisher(for: .propFirmPayoutAssignmentsDidChange)) { _ in
            Task { await reloadPayoutAssignmentsForList() }
        }
        .onChange(of: AccountMutationStore.shared.revision) { _, _ in
            if usesWithdrawalsAccountScope, case .generic = AccountMutationStore.shared.latestKind {
                scopeController.handleAccountMutation(detailCache: data?.detailCache)
            }
            guard case .payoutRecorded = AccountMutationStore.shared.latestKind else { return }
            Task { await hydrateWithdrawalsScreen() }
        }
        .accessibilityIdentifier("withdrawals.home")
    }

    private var content: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                expensesButton
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.top, ExperienceSpacing.sm)

                PayoutEquityCurveView(
                    points: equityCurvePoints,
                    totalWithdrawals: totalWithdrawals,
                    hasWithdrawals: !historyItems.isEmpty
                )
                .padding(.horizontal, ExperienceSpacing.md)

                if showInitialLoading {
                    ExperienceIndeterminateProgress()
                        .frame(maxWidth: .infinity)
                        .padding(.top, ExperienceSpacing.xl)
                } else if historyItems.isEmpty {
                    ExperienceEmptyState(
                        icon: .payouts,
                        title: "No withdrawals yet",
                        message: "Withdrawals you record from Create will appear here."
                    )
                    .padding(.horizontal, ExperienceSpacing.md)
                } else {
                    if !liveWithdrawals.isEmpty {
                        historySection(title: "Live Withdrawals", items: liveWithdrawals)
                    }
                    if !propPayouts.isEmpty {
                        historySection(title: "Prop Payouts", items: propPayouts)
                    }
                }
            }
            .padding(.bottom, ExperienceSpacing.xxxl)
        }
    }

    private var showInitialLoading: Bool {
        historyItems.isEmpty
            && withdrawalsHistory.isEmpty
            && (accountsViewModel.isLoading || accountsViewModel.isLoadingPayouts || isRevalidatingCycles)
    }

    private var expensesButton: some View {
        Button {
            stackNavigation?.pushSettings(.propFirmExpenses)
        } label: {
            HStack(spacing: ExperienceSpacing.sm) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Prop Firm Expenses")
                        .experienceStyle(.headline, color: colors.primaryText)
                    Text("Track eval fees, resets, and net prop profit")
                        .experienceStyle(.caption, color: colors.secondaryText)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(colors.secondaryText)
            }
            .padding(ExperienceSpacing.md)
            .background(colors.profit.opacity(0.16), in: RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous)
                    .stroke(colors.profit.opacity(0.45), lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .disabled(stackNavigation == nil)
        .accessibilityIdentifier("withdrawals.propFirmExpenses")
    }

    private func historySection(title: String, items: [PayoutHistoryItem]) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            Text(title)
                .font(.system(.headline, design: .default))
                .foregroundStyle(colors.primaryText)
                .padding(.horizontal, ExperienceSpacing.md)

            VStack(spacing: ExperienceSpacing.xxs) {
                ForEach(items) { item in
                    withdrawalRowLink(item: item, account: accountsByID[item.accountID])
                }
            }
            .padding(.horizontal, ExperienceSpacing.md)
        }
    }

    @ViewBuilder
    private func withdrawalRowLink(item: PayoutHistoryItem, account: TradingAccount?) -> some View {
        let row = PayoutHistoryRowView(
            item: item,
            account: account,
            showsPostedAsAchievement: withdrawalAchievementLinks.linkedAchievementID(for: item) != nil
        )
        .experienceGroupedPanel(cornerRadius: ExperienceRadius.md, prominence: .standard)

        if data != nil, navigationCoordinator != nil {
            Button {
                openHistoryItem(item)
            } label: {
                row
            }
            .buttonStyle(.experiencePlain)
        } else {
            row
        }
    }

    private func openHistoryItem(_ item: PayoutHistoryItem) {
        WithdrawalDetailSelection.stage(item.id)
        PayoutEditDiagnostics.open(
            historyItemID: item.id,
            editable: item.isEditable,
            surface: "list"
        )
        if let stackNavigation {
            stackNavigation.pushSettings(.withdrawalDetail)
        } else {
            navigationCoordinator?.pushHome(.withdrawalDetail(item.id))
        }
    }

    private func hydrateProfileAndCaches() async {
        guard let data else {
            WithdrawalsTrace.log("earlyReturn", detail: "noDataEnvironment")
            return
        }
        guard let userID = await data.session.currentUserID else {
            WithdrawalsTrace.log("earlyReturn", detail: "noSessionUser")
            return
        }
        let profileID = ProfileID(userID.rawValue)
        WithdrawalsTrace.log("taskStarted", detail: "userID=\(profileID.rawValue)")
        withdrawalsHistory.bindProfile(profileID)
        withdrawalsHistory.hydrateFromSessionCaches(profileID: profileID)
        WithdrawalsTrace.log(
            "sessionLedgerHydrated",
            detail: "entries=\(withdrawalsHistory.ledgerEntryCount())"
        )
        do {
            let rows = try await data.achievements.withdrawalAchievementLinks(for: profileID)
            withdrawalAchievementLinks.applyFetched(rows)
        } catch {
            WithdrawalsTrace.log("achievementLinksFetchFailed", detail: error.localizedDescription)
        }
    }

    private func hydrateWithdrawalsScreen() async {
        await hydrateProfileAndCaches()
        await accountsViewModel.ensureAccountsReadyForWithdrawals()

        guard !accountsViewModel.accounts.isEmpty else {
            WithdrawalsTrace.log("earlyReturn", detail: "accountsEmptyAfterEnsure")
            logPublishedSummary(phase: "accountsEmpty")
            return
        }

        syncWithdrawalsScopeFromAccounts()
        _ = scopeController.applyInheritedDashboardAccountFilterIfNeeded()

        if let data, let userID = await data.session.currentUserID {
            let profileID = ProfileID(userID.rawValue)
            let fundedIDs = accountsViewModel.accounts
                .filter { PropFirmPayoutPolicy.supportsRecordPayout(for: $0) }
                .map(\.id)
            withdrawalsHistory.hydrateCyclesFromSessionStore(
                profileID: profileID,
                accountIDs: fundedIDs
            )
            WithdrawalsTrace.log(
                "cyclesHydrated",
                detail: "cachedCompleted=\(withdrawalsHistory.completedPropCycleCount())"
            )
        }

        logPublishedSummary(phase: "beforeNetwork")

        if let data, let userID = await data.session.currentUserID {
            let profileID = ProfileID(userID.rawValue)
            isRevalidatingCycles = true
            defer { isRevalidatingCycles = false }
            await WithdrawalsOwnerHydration.hydrate(
                profileID: profileID,
                accounts: accountsViewModel.accounts,
                trades: data.trades,
                achievements: data.achievements,
                forceNetwork: true,
                loadAchievementLinks: false,
                demoModeActive: ExploreModeSupport.isActive
            )
        }

        logPublishedSummary(phase: "afterNetwork")
    }

    private func logPublishedSummary(phase: String) {
        WithdrawalsTrace.log(
            "published",
            detail: "\(phase) live=\(liveWithdrawals.count) prop=\(propPayouts.count) total=\(totalWithdrawals) ledgerRows=\(withdrawalsHistory.ledgerEntryCount())"
        )
        #if DEBUG
        WithdrawalsTrace.log(
            "withdrawalsPageDisplayedTotal",
            detail: "total=\(totalWithdrawals) ledgerRows=\(withdrawalsHistory.ledgerEntryCount()) achievementExtras=\(withdrawalsHistory.achievementPayouts.count)"
        )
        #endif
    }

    /// Keeps shared prop-firm labels in sync after payout detail edits (amounts unchanged).
    private func reloadPayoutAssignmentsForList() async {
        guard let data, let userID = await data.session.currentUserID else { return }
        let repository = PropFirmExpenseRepository(supabase: data.supabase)
        if let names = try? await repository.payoutAssignments(userID: ProfileID(userID.rawValue)) {
            PropFirmPayoutAssignmentStore.shared.replace(names)
        }
    }

    private func syncWithdrawalsScopeFromAccounts() {
        guard usesWithdrawalsAccountScope else { return }
        guard let profileID = scopeController.profileID ?? withdrawalsHistory.profileID else { return }
        scopeController.hydrate(profileID: profileID, accounts: accountsViewModel.accounts)
    }
}
