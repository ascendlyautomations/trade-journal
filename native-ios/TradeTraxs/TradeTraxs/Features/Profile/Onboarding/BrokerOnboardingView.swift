import SwiftUI

struct BrokerOnboardingView: View {
    let data: DataEnvironment
    let gateStore: ProfileOnboardingGateStore

    @State private var viewModel: BrokerIntegrationsViewModel
    @State private var manageAccountsViewModel: ManageAccountsViewModel
    @State private var linkTarget: BrokerIntegrationLinkTarget?
    @State private var createLinkTarget: BrokerIntegrationCreateLinkTarget?
    @State private var pendingLinkSetupTarget: BrokerTradovatePendingLinkSetupTarget?
    @State private var pendingLinkCreateTarget: BrokerTradovatePendingLinkSetupTarget?
    @State private var pendingConfirmTarget: BrokerPendingTradovateLinkConfirmTarget?
    @State private var linkPromptGate = BrokerIntegrationLinkPromptGate()

    @Environment(\.themeColors) private var colors

    init(data: DataEnvironment, gateStore: ProfileOnboardingGateStore) {
        self.data = data
        self.gateStore = gateStore
        let manage = ManageAccountsViewModel(
            trades: data.trades,
            session: data.session,
            detailCache: data.detailCache
        )
        _manageAccountsViewModel = State(initialValue: manage)
        _viewModel = State(
            initialValue: BrokerIntegrationsViewModel(
                broker: data.brokerIntegrations,
                trades: data.trades,
                manageAccounts: manage,
                session: data.session,
                detailCache: data.detailCache
            )
        )
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: ExperienceSpacing.lg) {
                header

                if viewModel.hasActiveConnectedBroker {
                    connectedBrokersSection
                    tradovateNoAccountsSection
                    if !allSupportedProvidersConnected {
                        connectAnotherBrokerSection
                    }
                } else {
                    brokerConnectOptionsSection
                }

                if viewModel.unlinkedBrokerAccountsCount > 0 {
                    linkingHint
                }
                if let message = viewModel.oauthErrorMessage ?? nonOAuthActionMessage {
                    Text(message)
                        .experienceStyle(.footnote, color: colors.error)
                }

                optionalConnectLaterHint

                if viewModel.hasActiveConnectedBroker {
                    continueButton
                } else {
                    maybeLaterButton
                }
            }
            .experiencePadding(.xl)
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .experienceScreenBackground()
        .overlay {
            BrokerIntegrationConnectionCoordinator(
                viewModel: viewModel,
                manageAccountsViewModel: manageAccountsViewModel,
                data: data,
                linkTarget: $linkTarget,
                createLinkTarget: $createLinkTarget,
                pendingLinkSetupTarget: $pendingLinkSetupTarget,
                pendingLinkCreateTarget: $pendingLinkCreateTarget,
                pendingConfirmTarget: $pendingConfirmTarget,
                linkPromptGate: linkPromptGate,
                showsImportedTradesReview: false,
                connectFlowLogSource: "onboarding.broker"
            )
        }
        .brokerIntegrationAutoLinkPrompt(
            viewModel: viewModel,
            gate: linkPromptGate,
            linkTarget: $linkTarget,
            createLinkTarget: $createLinkTarget,
            pendingConfirmTarget: $pendingConfirmTarget
        )
        .onAppear {
            BrokerIntegrationsLoadPriorityGate.setScreenActive(true)
            manageAccountsViewModel.loadIfNeeded()
            Task { await viewModel.refreshAll() }
        }
        .onDisappear {
            BrokerIntegrationsLoadPriorityGate.setScreenActive(false)
        }
        .accessibilityIdentifier("onboarding.broker")
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            Text("TradeTraxs")
                .font(.system(.largeTitle, design: .rounded).weight(.bold))
                .foregroundStyle(colors.primaryText)

            Text("Connect Your Broker")
                .font(ExperienceTypography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(colors.accent)

            Text("Automatically import your trades into TradeTraxs.")
                .experienceStyle(.body, color: colors.secondaryText)
        }
        .padding(.top, ExperienceSpacing.lg)
    }

    private var connectedProviderRows: [BrokerIntegrationProvider] {
        var rows: [BrokerIntegrationProvider] = []
        if viewModel.tradovateConnections.contains(where: \.connected) {
            rows.append(.tradovate)
        }
        if viewModel.isRithmicBrokerIntegrationVisible,
           viewModel.rithmicConnections.contains(where: \.connected)
        {
            rows.append(.rithmic)
        }
        return rows
    }

    private var unconnectedSupportedProviders: [BrokerIntegrationProvider] {
        BrokerIntegrationsCatalog.providers.filter { provider in
            guard isProviderOfferedOnOnboarding(provider) else { return false }
            switch provider {
            case .tradovate:
                return !viewModel.tradovateConnections.contains(where: \.connected)
            case .rithmic:
                return !viewModel.rithmicConnections.contains(where: \.connected)
            }
        }
    }

    private var allSupportedProvidersConnected: Bool {
        unconnectedSupportedProviders.isEmpty
    }

    private func isProviderOfferedOnOnboarding(_ provider: BrokerIntegrationProvider) -> Bool {
        switch provider {
        case .tradovate:
            return true
        case .rithmic:
            return viewModel.showsRithmicBrokerOnboardingOption
        }
    }

    private var connectedBrokersSection: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            ForEach(connectedProviderRows, id: \.self) { provider in
                connectedBrokerRow(provider)
            }
        }
        .accessibilityIdentifier("onboarding.broker.connectedSection")
    }

    private func connectedBrokerRow(_ provider: BrokerIntegrationProvider) -> some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Image(systemName: "checkmark.circle.fill")
                .font(.body.weight(.semibold))
                .foregroundStyle(colors.profit)
                .accessibilityHidden(true)

            Text(BrokerIntegrationsCatalog.displayName(for: provider))
                .font(ExperienceTypography.headline)
                .foregroundStyle(colors.primaryText)

            Spacer(minLength: ExperienceSpacing.sm)

            if provider == .tradovate,
               let connection = viewModel.tradovateConnections.first(where: \.connected),
               viewModel.tradovateConnectionHasNoBrokerAccounts(connection.id)
            {
                Text(BrokerTradovateNoAccountsCopy.connectedStatus)
                    .experienceStyle(.footnote, color: colors.secondaryText)
                    .multilineTextAlignment(.trailing)
            } else {
                Text("Connected")
                    .experienceStyle(.footnote, color: colors.secondaryText)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: ExperienceAccessibility.minTouchTarget)
        .padding(.horizontal, ExperienceSpacing.md)
        .background(colors.surfacePrimary)
        .clipShape(RoundedRectangle(cornerRadius: ExperienceRadius.button, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: ExperienceRadius.button, style: .continuous)
                .stroke(colors.border, lineWidth: ExperienceBorder.thin)
        }
        .accessibilityIdentifier("onboarding.broker.connected.\(provider.rawValue)")
    }

    private var connectAnotherBrokerSection: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                Text("Want to connect another broker?")
                    .experienceStyle(.subheadline, color: colors.primaryText)
                    .fontWeight(.semibold)
                Text("You can connect another account now or add one anytime in Settings.")
                    .experienceStyle(.footnote, color: colors.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.top, ExperienceSpacing.xs)

            BrokerIntegrationProviderConnectOptionsStack(
                providers: unconnectedSupportedProviders,
                isConnectDisabled: isConnectDisabled(for:),
                onConnect: connect
            )
        }
    }

    private var brokerConnectOptionsSection: some View {
        BrokerIntegrationProviderConnectOptionsStack(
            providers: onboardingConnectProviders,
            isConnectDisabled: isConnectDisabled(for:),
            onConnect: connect
        )
        .accessibilityIdentifier("onboarding.broker.connectOptions")
    }

    private var onboardingConnectProviders: [BrokerIntegrationProvider] {
        BrokerIntegrationsCatalog.providers.filter(isProviderOfferedOnOnboarding)
    }

    private func isConnectDisabled(for provider: BrokerIntegrationProvider) -> Bool {
        viewModel.isConnectDisabled(for: provider)
    }

    private func connect(_ provider: BrokerIntegrationProvider) {
        viewModel.beginConnect(for: provider, flowSource: "onboarding.broker")
    }

    private var tradovateNoAccountsSection: some View {
        Group {
            if let connection = viewModel.tradovateConnections.first(where: { $0.connected }),
               viewModel.tradovateConnectionHasNoBrokerAccounts(connection.id)
            {
                VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                    if let pending = viewModel.pendingTradovateLink(for: connection.id) {
                        Text(
                            "Reserved for \(pending.tradetraxsAccountName ?? "your TradeTraxs account"). We will prompt you when Tradovate accounts appear."
                        )
                        .experienceStyle(.footnote, color: colors.secondaryText)
                        .fixedSize(horizontal: false, vertical: true)

                        Button("Change Reserved Account") {
                            pendingLinkSetupTarget = BrokerTradovatePendingLinkSetupTarget(
                                connectionId: connection.id
                            )
                        }
                        .font(ExperienceTypography.callout)
                        .foregroundStyle(colors.accent)
                    } else {
                        Text(
                            "Choose a TradeTraxs account now and we will link it automatically when Tradovate makes trading accounts available."
                        )
                        .experienceStyle(.footnote, color: colors.secondaryText)
                        .fixedSize(horizontal: false, vertical: true)

                        ExperienceButton(
                            title: "Choose TradeTraxs Account",
                            kind: .secondary,
                            accessibilityIdentifier: "onboarding.broker.tradovate.pendingLink"
                        ) {
                            pendingLinkSetupTarget = BrokerTradovatePendingLinkSetupTarget(
                                connectionId: connection.id
                            )
                        }
                    }
                }
                .padding(.top, ExperienceSpacing.xs)
            }
        }
    }

    private var linkingHint: some View {
        Text("Link your broker account to a TradeTraxs trading account to continue.")
            .experienceStyle(.footnote, color: colors.secondaryText)
    }

    private var continueButton: some View {
        ExperienceButton(
            title: "Continue to TradeTraxs",
            kind: .primary,
            isEnabled: true,
            isLoading: false,
            accessibilityIdentifier: "onboarding.broker.continue"
        ) {
            finishBrokerOnboarding()
        }
        .padding(.top, ExperienceSpacing.sm)
    }

    private var optionalConnectLaterHint: some View {
        (
            Text("Not ready to connect? You can connect or manage your trading platforms anytime in ")
            + Text("Settings → Manage Accounts").fontWeight(.semibold)
            + Text(".")
        )
        .experienceStyle(.footnote, color: colors.secondaryText)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, ExperienceSpacing.xs)
        .accessibilityIdentifier("onboarding.broker.optionalHint")
    }

    private var maybeLaterButton: some View {
        Button("Maybe Later") {
            finishBrokerOnboarding()
        }
        .font(ExperienceTypography.callout)
        .foregroundStyle(colors.accent)
        .frame(maxWidth: .infinity)
        .frame(minHeight: ExperienceAccessibility.minTouchTarget)
        .padding(.top, ExperienceSpacing.sm)
        .accessibilityIdentifier("onboarding.broker.skip")
    }

    private var nonOAuthActionMessage: String? {
        guard viewModel.actionIsError, let message = viewModel.actionMessage else { return nil }
        return message
    }

    private func finishBrokerOnboarding() {
        if blocksBrokerOnboardingAdvance {
            return
        }
        ExperienceHaptics.play(.selection)
        BrokerIntegrationMutationStore.shared.noteBrokerIntegrationChanged()
        BrokerImportEligibilityStore.shared.refresh(fromUserAction: false)
        gateStore.markBrokerOnboardingFinished()
    }

    private var blocksBrokerOnboardingAdvance: Bool {
        linkPromptGate.autoLinkSequenceActive
            || linkTarget != nil
            || createLinkTarget != nil
            || pendingLinkSetupTarget != nil
            || pendingLinkCreateTarget != nil
            || pendingConfirmTarget != nil
            || viewModel.isBrokerConnectionMutationActive
            || viewModel.showsRithmicConnectSheet
            || viewModel.showsTradovateEnvironmentPicker
    }

}
