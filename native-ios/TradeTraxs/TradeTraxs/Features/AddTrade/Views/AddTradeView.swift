import AVKit
import PhotosUI
import SwiftUI
import UIKit

/// Native Add Trade, compact trading-first layout; progressive disclosure for review/media.
struct AddTradeView: View {
    @State private var viewModel: AddTradeViewModel
    @State private var photoItem: PhotosPickerItem?
    @State private var clipVideoItem: PhotosPickerItem?
    @State private var cropSourceImage: UIImage?
    @State private var showsDiscardConfirm = false
    @State private var showsClipMenu = false
    @State private var showsNewClipComposer = false
    @State private var showsReelPicker = false
    @State private var showsClipPreview = false
    @State private var showsInstrumentPicker = false
    @State private var showsPsychologySheet = false
    @State private var didApplyScreenshotPrefill = false
    @State private var screenshotPickerShowsPreview = false
    @State private var isTradeReviewExpanded = false
    @State private var showsBrokerIntegrations = false
    @State private var showsManageAccountsSheet = false
    @State private var createAccountSheet: CreateAccountSheetPresentation?
    @State private var accountCreateSheetPending = false
    @FocusState private var focusedField: AddTradeViewModel.Field?

    @Environment(\.themeColors) private var colors
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.navigationEnvironment) private var navigationEnvironment

    private let embeddedInTradeEntryHub: Bool
    private let brokerData: DataEnvironment?

    init(
        data: DataEnvironment,
        mode: AddTradeViewModel.Mode = .create,
        embeddedInTradeEntryHub: Bool = false,
        restoredDraft: ContentDraft? = nil,
        importPreviewEdit: (
            draft: TradeDraft,
            pendingScreenshotData: Data?,
            callbacks: ImportPreviewEditCallbacks
        )? = nil,
        onDismiss: @escaping () -> Void
    ) {
        self.embeddedInTradeEntryHub = embeddedInTradeEntryHub
        self.brokerData = data
        _viewModel = State(
            initialValue: AddTradeViewModel(
                trades: data.trades,
                tradeDetailRepository: data.tradeDetailRepository,
                feed: data.feed,
                session: data.session,
                detailCache: data.detailCache,
                uploadService: data.uploadService,
                objectStorage: data.objectStorage,
                uploadServices: data.globalUploadServices(),
                imagePipeline: data.imagePipeline,
                copyTradingGroups: DefaultCopyTradingGroupRepository(
                    supabase: data.supabase,
                    session: data.session
                ),
                contentDrafts: data.contentDraftRepository(),
                restoredDraft: restoredDraft,
                mode: mode,
                onDismiss: onDismiss
            )
        )
        if let importPreviewEdit {
            _viewModel.wrappedValue.configureImportPreviewEdit(
                draft: importPreviewEdit.draft,
                pendingScreenshotData: importPreviewEdit.pendingScreenshotData,
                callbacks: importPreviewEdit.callbacks
            )
        }
    }

    init(viewModel: AddTradeViewModel, embeddedInTradeEntryHub: Bool = false) {
        self.embeddedInTradeEntryHub = embeddedInTradeEntryHub
        self.brokerData = nil
        _viewModel = State(initialValue: viewModel)
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle, .loadingAccounts:
                ExperienceLoadingSpinner(message: "Loading accounts…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            case .failed(let message):
                ExperienceErrorState(
                    title: viewModel.loadFailureTitle,
                    message: message,
                    onRetry: { viewModel.retryLoad() }
                )
            case .ready, .saving:
                formContent
            }
        }
        .experienceScreenBackground()
        .modifier(AddTradeChromeModifier(
            embeddedInTradeEntryHub: embeddedInTradeEntryHub,
            navigationTitle: viewModel.navigationTitle,
            onCancel: requestDismiss
        ))
        .toolbar {
            if viewModel.showsSaveDraft {
                ToolbarItem(placement: .primaryAction) {
                    SaveDraftToolbarButton(
                        isSaving: viewModel.isSavingDraft,
                        isEnabled: viewModel.canSaveDraft
                    ) {
                        viewModel.saveDraft()
                    }
                }
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if viewModel.phase == .ready || viewModel.phase == .saving {
                saveBar
            }
        }
        .sheet(isPresented: $showsInstrumentPicker) {
            NavigationStack {
                AddTradeInstrumentPickerView(
                    snapshot: viewModel.instrumentPickerSnapshot,
                    catalogRevision: viewModel.instrumentCatalogRevision,
                    selectedSymbol: viewModel.symbolText,
                    startInCustomEntry: Self.instrumentPickerStartsInCustomEntry,
                    initialCustomText: Self.instrumentPickerInitialCustomText,
                    onSelect: { ticker in
                        viewModel.applySymbol(ticker)
                        showsInstrumentPicker = false
                    },
                    onCustom: { ticker in
                        viewModel.applyCustomSymbol(ticker)
                        showsInstrumentPicker = false
                    },
                    onDeleteCustom: { ticker in
                        viewModel.deleteCustomInstrument(ticker)
                    },
                    onClose: { showsInstrumentPicker = false }
                )
            }
            .experienceSheetChrome(detents: [.fraction(0.75)])
        }
        .confirmationDialog(
            "Add Clip",
            isPresented: $showsClipMenu,
            titleVisibility: .visible
        ) {
            Button("Create New Clip") { showsNewClipComposer = true }
            Button("Link Existing Clip") {
                showsReelPicker = true
            }
            Button("Cancel", role: .cancel) {}
        }
        .sheet(isPresented: $showsNewClipComposer) {
            NavigationStack {
                AddTradeNewClipComposerView(
                    isPreparing: viewModel.isPreparingClipVideo,
                    draft: viewModel.reelDraft,
                    contextNote: viewModel.clipContextNote,
                    videoItem: $clipVideoItem,
                    onRecord: { url in
                        viewModel.applyClipVideo(from: url, contentType: "video/quicktime")
                    },
                    onClear: {
                        viewModel.clearReelDraft()
                        clipVideoItem = nil
                    },
                    onPreview: { showsClipPreview = true },
                    onCancel: { showsNewClipComposer = false },
                    onDone: { showsNewClipComposer = false }
                )
            }
            .experienceSheetChrome(interactiveDismiss: false)
        }
        .sheet(isPresented: $showsReelPicker) {
            NavigationStack {
                ReelPickerView(
                    reels: viewModel.unattachedReels,
                    imagePipeline: viewModel.clipLinkImagePipeline,
                    objectStorage: viewModel.clipLinkObjectStorage,
                    isLoading: viewModel.isLoadingReels,
                    onSelect: { reel in
                        viewModel.selectLinkedReel(reel)
                        showsReelPicker = false
                    },
                    onClose: { showsReelPicker = false }
                )
            }
            .experienceSheetChrome()
            .onAppear { viewModel.reloadUnattachedReelsForPicker() }
        }
        .sheet(isPresented: $showsPsychologySheet) {
            AddTradePsychologySheet(viewModel: viewModel) {
                showsPsychologySheet = false
            }
            .experienceSheetChrome(interactiveDismiss: false)
        }
        .sheet(isPresented: $showsClipPreview) {
            if let url = viewModel.reelDraft?.localVideoURL {
                NavigationStack {
                    VideoPlayer(player: AVPlayer(url: url))
                        .experienceSwipeToDismiss { showsClipPreview = false }
                        .experienceNavigationTitle("Clip Preview")
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("Done") { showsClipPreview = false }
                            }
                        }
                }
            }
        }
        .confirmationDialog(
            "Discard this trade?",
            isPresented: $showsDiscardConfirm,
            titleVisibility: .visible
        ) {
            Button("Discard", role: .destructive) { viewModel.dismissRequested() }
            Button("Keep Editing", role: .cancel) {}
        }
        .experienceProtectedFormDismiss()
        .sheet(isPresented: $showsBrokerIntegrations) {
            if let brokerData {
                NavigationStack {
                    BrokerIntegrationsView(
                        data: brokerData,
                        navigationCoordinator: navigationEnvironment.coordinator
                    )
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("Close") { showsBrokerIntegrations = false }
                            }
                        }
                }
                .experienceSheetChrome(detents: [.large])
            }
        }
        .sheet(item: $createAccountSheet, onDismiss: {
            accountCreateSheetPending = false
        }) { presentation in
            ManageAccountCreateAccountSheet(
                data: presentation.data,
                navigationCoordinator: navigationEnvironment.coordinator
            )
        }
        .sheet(isPresented: $showsManageAccountsSheet, onDismiss: {
            viewModel.reloadAccountsAfterManageAccountsDismiss()
        }) {
            if let brokerData {
                NavigationStack {
                    SettingsTradingAccountsView(
                        data: brokerData,
                        navigationCoordinator: navigationEnvironment.coordinator
                    )
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Done") { showsManageAccountsSheet = false }
                        }
                    }
                }
                .experienceSheetChrome(detents: [.large])
            }
        }
        .task {
            viewModel.loadIfNeeded()
            if case .create = viewModel.mode {
                BrokerImportEligibilityStore.shared.loadIfNeeded()
            }
        }
        .onChange(of: AccountMutationStore.shared.revision) { _, _ in
            viewModel.reloadAccountsAfterMutation()
            if accountCreateSheetPending, AccountMutationStore.shared.latestAccountID != nil {
                createAccountSheet = nil
                accountCreateSheetPending = false
            }
        }
        .onChange(of: viewModel.phase) { _, phase in
            #if DEBUG
            if phase == .ready || phase == .saving {
                applyScreenshotPrefillIfNeeded()
            }
            #endif
        }
        .onChange(of: viewModel.hasScreenshotPreview) { _, hasPreview in
            screenshotPickerShowsPreview = hasPreview
        }
        .onChange(of: photoItem) { _, item in
            Task { await presentScreenshotCrop(for: item) }
        }
        .imageCropSelection(
            sourceImage: $cropSourceImage,
            preset: .tradeScreenshot,
            onConfirm: { result in
                viewModel.setScreenshot(result)
                cropSourceImage = nil
                photoItem = nil
            },
            onCancel: { photoItem = nil }
        )
        .onChange(of: clipVideoItem) { _, item in
            Task { await loadClipVideo(item) }
        }
        .videoTooLongAlert(isPresented: $viewModel.showsVideoTooLongAlert) {
            clipVideoItem = nil
        }
        .experienceFormKeyboard(focus: $focusedField)
        .accessibilityIdentifier("addTrade.root")
    }

    /// Optional CTA. Hidden with no reserved space once a broker connection exists.
    private var showsConnectBrokerCard: Bool {
        guard case .create = viewModel.mode, !viewModel.isImportPreviewEditing, brokerData != nil else { return false }
        let store = BrokerImportEligibilityStore.shared
        return store.isReady && store.connectionCount == 0 && !store.hasSupportedConnection
    }

    private var connectBrokerCard: some View {
        HStack(spacing: ExperienceSpacing.xs) {
            Image(systemName: "link.circle.fill")
                .font(.body)
                .foregroundStyle(colors.accent)
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 1) {
                Text("Connect a Broker")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(colors.primaryText)
                    .lineLimit(1)
                Text("Import trades automatically")
                    .font(.caption2)
                    .foregroundStyle(colors.secondaryText)
                    .lineLimit(1)
            }

            Spacer(minLength: ExperienceSpacing.xs)

            Button {
                showsBrokerIntegrations = true
            } label: {
                Text("Connect")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(colors.onAccent)
                    .padding(.horizontal, ExperienceSpacing.sm)
                    .padding(.vertical, ExperienceSpacing.xxs)
                    .background(colors.accent, in: Capsule())
            }
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("addTrade.connectBroker")
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.xs)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            RoundedRectangle(cornerRadius: ExperienceRadius.sm, style: .continuous)
                .fill(colorScheme == .dark ? colors.fillSecondary.opacity(0.35) : colors.cardBackground)
        }
        .overlay {
            RoundedRectangle(cornerRadius: ExperienceRadius.sm, style: .continuous)
                .stroke(colors.border.opacity(ExperienceOpacity.subtle), lineWidth: ExperienceBorder.hairline)
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("addTrade.connectBrokerCard")
    }

    private var preTradePsychologyNotice: some View {
        AddTradePreTradePsychologyNotice(
            focusLevel: TraderDailyCheckInStore.shared.todayCheckIn?.focusLevel,
            message: AddTradePreTradePsychologyPolicy.noticeMessage(
                facts: PsychologyCoachSessionStore.shared.facts,
                focusLevel: TraderDailyCheckInStore.shared.todayCheckIn?.focusLevel
            )
        )
    }

    private var formContent: some View {
        Form {
            #if DEBUG
            if ProcessInfo.processInfo.arguments.contains("-uitesting-addtrade-media") {
                screenshotSection
            }
            if ProcessInfo.processInfo.arguments.contains("-uitesting-addtrade-reel-draft"),
               viewModel.reelDraft != nil
            {
                clipDraftScreenshotSection
            }
            #endif

            if AddTradePreTradePsychologyPolicy.noticeMessage(
                facts: PsychologyCoachSessionStore.shared.facts,
                focusLevel: TraderDailyCheckInStore.shared.todayCheckIn?.focusLevel
            ) != nil {
                Section {
                    preTradePsychologyNotice
                        .listRowInsets(AddTradeFormLayout.rowInsets)
                        .listRowBackground(Color.clear)
                }
            }

            if showsConnectBrokerCard {
                Section {
                    connectBrokerCard
                        .listRowInsets(AddTradeFormLayout.brokerRowInsets)
                        .listRowBackground(Color.clear)
                        .listRowSeparator(.hidden)
                }
            }

            Section {
                if viewModel.showsCopyGroupPicker {
                    Picker("Copy Trading Group", selection: Binding(
                        get: { viewModel.selectedCopyGroupID ?? "" },
                        set: { newValue in
                            viewModel.selectCopyGroup(newValue.isEmpty ? nil : newValue)
                        }
                    )) {
                        Text("None")
                            .foregroundStyle(colors.tertiaryText)
                            .tag("")
                        ForEach(viewModel.copyGroups) { group in
                            Text(group.name)
                                .foregroundStyle(colors.primaryText)
                                .tag(group.id)
                        }
                    }
                    .accessibilityIdentifier("addTrade.copyGroup")
                    .addTradeFormRow()
                    if let group = viewModel.selectedCopyGroup {
                        let count = viewModel.resolvedCopyAccounts(group).count
                        Text("Journals this trade on \(count) linked account\(count == 1 ? "" : "s").")
                            .experienceStyle(.caption, color: colors.secondaryText)
                            .addTradeFormRow()
                    }
                }
                if viewModel.isImportPreviewEditing, let account = viewModel.selectedAccount {
                    HStack {
                        Text("Account")
                            .foregroundStyle(colors.primaryText)
                        Spacer(minLength: ExperienceSpacing.sm)
                        Text(account.name)
                            .foregroundStyle(colors.secondaryText)
                    }
                    .addTradeFormRow()
                } else if viewModel.selectedCopyGroup == nil {
                    accountPicker
                        .addTradeFormRow()
                }
                if let accountError = viewModel.fieldErrors[.account] {
                    Text(accountError)
                        .foregroundStyle(colors.loss)
                        .font(.footnote)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .addTradeFormRow()
                        .accessibilityIdentifier("addTrade.accountError")
                }
                instrumentRow
                    .addTradeFormRow()
                if viewModel.prioritizesStrategySetupField {
                    VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                        strategySetupField
                        if let error = viewModel.fieldErrors[.strategy] {
                            Text(error)
                                .foregroundStyle(colors.loss)
                                .font(.caption)
                        }
                    }
                    .addTradeFormRow()
                }
                Picker("Direction", selection: $viewModel.side) {
                    Text("Long").tag(TradeSide.long)
                    Text("Short").tag(TradeSide.short)
                }
                .pickerStyle(.segmented)
                .addTradeFormRow()
                .accessibilityLabel("Trade direction")
            } header: {
                addTradeSectionHeader("Trade")
            } footer: {
                if !viewModel.hasNoTradingAccounts, viewModel.eligibleAccounts.isEmpty {
                    Text("No accounts can accept new trades. Free plan allows up to \(FreeTierPolicy.maxTradeEntryAccounts) entry-enabled accounts.")
                }
            }

            Section {
                HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                    VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                        Text("P&L")
                            .experienceStyle(.caption, color: colors.secondaryText)
                        TextField("-660", text: $viewModel.pnlText.numericInput(.signedPnL))
                            .keyboardType(.numbersAndPunctuation)
                            .focused($focusedField, equals: .pnl)
                            .font(.headline.weight(.semibold))
                            .foregroundStyle(pnlFieldColor)
                            .accessibilityLabel("Profit and loss")
                            .accessibilityIdentifier("addTrade.pnl")
                        if let error = viewModel.fieldErrors[.pnl] {
                            Text(error).foregroundStyle(colors.loss).font(.caption)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                        Text(viewModel.isImportPreviewEditing ? "Targeted Risk/Reward" : "Targeted Risk/Reward *")
                            .experienceStyle(.caption, color: colors.secondaryText)
                        HStack(alignment: .center, spacing: ExperienceSpacing.xs) {
                            HStack(spacing: ExperienceSpacing.xxs) {
                                Text("1 :")
                                    .experienceStyle(.body, color: colors.secondaryText)
                                TextField("2.35", text: $viewModel.rrText.numericInput(.riskReward))
                                    .keyboardType(.decimalPad)
                                    .focused($focusedField, equals: .rr)
                                    .accessibilityLabel("Risk reward ratio")
                                    .accessibilityIdentifier("addTrade.rr")
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)

                            VStack(alignment: .leading, spacing: 2) {
                                outcomeModeCheckbox(
                                    title: "Full TP?",
                                    isOn: viewModel.fullTakeProfit,
                                    id: "addTrade.fullTp"
                                ) {
                                    viewModel.toggleFullTakeProfit()
                                }
                                outcomeModeCheckbox(
                                    title: "Early Exit?",
                                    isOn: viewModel.earlyExit,
                                    id: "addTrade.earlyExit"
                                ) {
                                    viewModel.toggleEarlyExit()
                                }
                            }
                            .fixedSize(horizontal: true, vertical: false)
                        }
                        if let error = viewModel.fieldErrors[.realizedRr] {
                            Text(error).foregroundStyle(colors.loss).font(.caption)
                        }
                        if let error = viewModel.fieldErrors[.rr] {
                            Text(error).foregroundStyle(colors.loss).font(.caption)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .listRowInsets(AddTradeFormLayout.rowInsets)

                if viewModel.earlyExit, viewModel.showsMaxRrReachedField {
                    HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                        earlyExitMaxRrReachedField
                            .frame(maxWidth: .infinity, alignment: .leading)
                        if viewModel.showsExitRrField {
                            earlyExitExitRrField
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .listRowInsets(AddTradeFormLayout.rowInsets)
                } else if viewModel.showsMaxRrReachedField {
                    earlyExitMaxRrReachedField
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .listRowInsets(AddTradeFormLayout.rowInsets)
                }
            } header: {
                addTradeSectionHeader("Risk & Result")
            }

            Section {
                HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                    compactNumericField(
                        "Entry Price",
                        text: $viewModel.entryPriceText,
                        field: .entry,
                        error: viewModel.fieldErrors[.entry],
                        style: .tradePrice
                    )
                    compactNumericField(
                        "Exit Price",
                        text: $viewModel.exitPriceText,
                        field: .exit,
                        error: viewModel.fieldErrors[.exit],
                        style: .tradePrice
                    )
                }
                .listRowInsets(AddTradeFormLayout.rowInsets)

                HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                    compactNumericField(
                        "Contracts *",
                        text: $viewModel.contractsText,
                        field: .contracts,
                        error: viewModel.fieldErrors[.contracts],
                        style: .tradeQuantity
                    )
                    compactNumericField(
                        "Points Targeted *",
                        text: $viewModel.pointsText,
                        field: .points,
                        error: viewModel.fieldErrors[.points],
                        style: .tradeQuantity
                    )
                }
                .listRowInsets(AddTradeFormLayout.rowInsets)

                compactNumericField(
                    "Planned Risk ($)",
                    text: $viewModel.plannedRiskText,
                    field: .plannedRisk,
                    error: viewModel.fieldErrors[.plannedRisk],
                    style: .propFirmAmount
                )
                .listRowInsets(AddTradeFormLayout.rowInsets)
            } header: {
                addTradeSectionHeader("Execution")
            }

            Section {
                AddTradeFormWheelDatePicker(
                    title: "Entry",
                    selection: $viewModel.entryAt,
                    accessibilityIdentifier: "addTrade.entryAt"
                )
                    .listRowInsets(AddTradeFormLayout.rowInsets)
                if viewModel.includeExitTime {
                    AddTradeFormWheelDatePicker(
                        title: "Exit",
                        selection: $viewModel.exitAt,
                        accessibilityIdentifier: "addTrade.exitAt"
                    )
                        .listRowInsets(AddTradeFormLayout.rowInsets)
                    Button("Remove exit time", role: .destructive) {
                        viewModel.removeExitTime()
                    }
                    .font(ExperienceTypography.subheadline)
                    if let duration = viewModel.computedHoldDurationLabel {
                        HStack {
                            Text("Duration")
                                .experienceStyle(.body, color: colors.primaryText)
                            Spacer()
                            Text(duration)
                                .experienceStyle(.body, color: colors.secondaryText)
                                .accessibilityIdentifier("addTrade.duration")
                        }
                    }
                } else {
                    Button("Add exit time") {
                        viewModel.addExitTime()
                    }
                    .font(ExperienceTypography.subheadline.weight(.semibold))
                    .foregroundStyle(colors.accent)
                    .accessibilityIdentifier("addTrade.addExitTime")
                }
            } header: {
                addTradeSectionHeader("Timing")
            }

            tradeReviewSection

            #if DEBUG
            if !ProcessInfo.processInfo.arguments.contains("-uitesting-addtrade-media") {
                mediaContentSection
            }
            #else
            mediaContentSection
            #endif

            Section {
                Toggle("Share to Profile", isOn: $viewModel.shareToProfile)
                if viewModel.shareToProfile {
                    HStack {
                        Spacer(minLength: 0)
                        Button("Use Notes") {
                            viewModel.copyNotesToCaption()
                        }
                        .font(ExperienceTypography.subheadline.weight(.semibold))
                        .foregroundStyle(colors.accent)
                        .disabled(
                            viewModel.notesText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                        )
                    }
                    TextField("Caption (optional)", text: $viewModel.publicCaptionText, axis: .vertical)
                        .lineLimit(1...4)
                }
            } header: {
                addTradeSectionHeader("Sharing")
            }

            if let formError = viewModel.formError {
                Section {
                    Text(formError)
                        .foregroundStyle(colors.loss)
                        .font(.footnote)
                        .accessibilityIdentifier("addTrade.formError")
                }
            }
        }
        .addTradeFormScrollBehavior()
        .experienceTradeTraxsFormStyle(pageBackground: false)
        .disabled(viewModel.phase == .saving)
        .listSectionSpacing(AddTradeFormLayout.sectionSpacing)
        .contentMargins(.top, ExperienceSpacing.xxs, for: .scrollContent)
        .onAppear {
            if viewModel.isEditing, viewModel.hasTradeReviewContent {
                isTradeReviewExpanded = true
            }
        }
    }

    private var strategySetupField: some View {
        TextField("Strategy / setup", text: $viewModel.strategyText)
            .textInputAutocapitalization(.sentences)
            .accessibilityIdentifier("addTrade.strategy")
    }

    private var tradeReviewSection: some View {
        Section {
            DisclosureGroup(isExpanded: $isTradeReviewExpanded) {
                if !viewModel.prioritizesStrategySetupField {
                    strategySetupField
                }

                inlineNotesEditor(
                    text: $viewModel.notesText,
                    placeholder: "Notes: Top confluences, context, what you saw…",
                    minHeight: 64,
                    accessibilityIdentifier: "addTrade.notes"
                )

                Picker("Timeframe", selection: $viewModel.timeframeSelection) {
                    Text("Not set").tag("")
                    ForEach(TradeReviewCatalog.timeframeOptions, id: \.self) { option in
                        Text(option).tag(option)
                    }
                }
                .accessibilityIdentifier("addTrade.timeframe")

                if viewModel.timeframeSelection == TradeReviewCatalog.customTimeframeToken {
                    TextField("Custom timeframe", text: $viewModel.customTimeframeText)
                        .textInputAutocapitalization(.never)
                        .accessibilityIdentifier("addTrade.timeframe.custom")
                }

                Picker("Followed plan?", selection: followedPlanBinding) {
                    Text("Not set").tag(AddTradeFollowedPlanPickerValue.unset)
                    Text("Yes").tag(AddTradeFollowedPlanPickerValue.yes)
                    Text("No").tag(AddTradeFollowedPlanPickerValue.no)
                }
                .accessibilityIdentifier("addTrade.followedPlan")

                Picker("Market condition", selection: $viewModel.marketConditionPickerSelection) {
                    Text("Not set").tag("")
                    ForEach(TradeReviewCatalog.marketConditionOptions, id: \.self) { condition in
                        Text(condition).tag(condition)
                    }
                }
                .accessibilityIdentifier("addTrade.marketCondition")

                if viewModel.marketConditionPickerSelection == TradeReviewCatalog.customPsychologyToken {
                    TextField("Custom market condition", text: $viewModel.marketConditionCustomText)
                        .textInputAutocapitalization(.sentences)
                        .accessibilityIdentifier("addTrade.marketCondition.custom")
                }

                Toggle("News event", isOn: $viewModel.newsEvent)
                    .accessibilityIdentifier("addTrade.newsEvent")

                psychologyRow
            } label: {
                Text("Trade Review")
                    .experienceStyle(.headline, color: colors.primaryText)
            }
            .accessibilityIdentifier("addTrade.tradeReview")
        }
    }

    private var followedPlanBinding: Binding<AddTradeFollowedPlanPickerValue> {
        Binding(
            get: {
                switch viewModel.followedPlan {
                case nil: return .unset
                case true: return .yes
                case false: return .no
                }
            },
            set: { value in
                switch value {
                case .unset: viewModel.followedPlan = nil
                case .yes: viewModel.followedPlan = true
                case .no: viewModel.followedPlan = false
                }
            }
        )
    }

    private var psychologyRow: some View {
        Button {
            showsPsychologySheet = true
        } label: {
            HStack(spacing: ExperienceSpacing.sm) {
                VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                    Text("Psychology")
                        .experienceStyle(.body, color: colors.primaryText)
                    Text(viewModel.psychologySummary)
                        .experienceStyle(
                            .footnote,
                            color: viewModel.hasPsychologyDetails
                                ? colors.secondaryText
                                : colors.tertiaryText
                        )
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                }
                Spacer(minLength: ExperienceSpacing.xs)
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(colors.tertiaryText)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.experiencePlain)
        .accessibilityIdentifier("addTrade.psychologyRow")
    }

    private func inlineNotesEditor(
        text: Binding<String>,
        placeholder: String,
        minHeight: CGFloat,
        accessibilityIdentifier: String
    ) -> some View {
        ZStack(alignment: .topLeading) {
            if text.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                Text(placeholder)
                    .experienceStyle(.body, color: colors.tertiaryText)
                    .padding(.top, 8)
                    .padding(.leading, 5)
                    .allowsHitTesting(false)
            }
            TextEditor(text: text)
                .font(ExperienceTypography.body)
                .foregroundStyle(colors.primaryText)
                .frame(minHeight: minHeight, alignment: .top)
                .scrollContentBackground(.hidden)
                .background(Color.clear)
                .accessibilityIdentifier(accessibilityIdentifier)
                .experienceTextInputProbe(
                    screen: "addTrade",
                    field: accessibilityIdentifier,
                    text: text.wrappedValue,
                    isFocused: false
                )
        }
    }

    private var pnlFieldColor: Color {
        let trimmed = viewModel.pnlText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let value = NumericInputFieldSupport.parse(trimmed, style: .signedPnL)
        else { return colors.primaryText }
        if value > 0 { return colors.profit }
        if value < 0 { return colors.loss }
        return colors.primaryText
    }

    private var instrumentRow: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            Button {
                showsInstrumentPicker = true
            } label: {
                HStack {
                    VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                        Text("Instrument")
                            .experienceStyle(.caption, color: colors.secondaryText)
                        Text(viewModel.symbolText.isEmpty ? "Choose Instrument" : viewModel.symbolText)
                            .experienceStyle(
                                .body,
                                color: viewModel.symbolText.isEmpty ? colors.tertiaryText : colors.primaryText
                            )
                    }
                    Spacer()
                    Image(systemName: "chevron.up.chevron.down")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(colors.accent)
                }
            }
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("addTrade.instrument")
            .accessibilityLabel(
                viewModel.symbolText.isEmpty
                    ? "Instrument, not selected"
                    : "Instrument \(viewModel.symbolText)"
            )
            if let error = viewModel.fieldErrors[.symbol] {
                Text(error)
                    .foregroundStyle(colors.loss)
                    .font(.caption)
            }
        }
    }

    private var mediaContentSection: some View {
        Section {
            if let preview = viewModel.screenshotPreview {
                AdaptiveMediaPreviewImage(image: preview)
                    .accessibilityLabel("Trade screenshot preview")
                Button("Remove Screenshot", role: .destructive) {
                    viewModel.clearScreenshot()
                    photoItem = nil
                }
            }
            AddTradeScreenshotPicker(
                hasPreview: screenshotPickerShowsPreview,
                photoItem: $photoItem
            )
            .accessibilityIdentifier("addTrade.media.picker")

            if viewModel.showsClipAndReelAttachments {
                if let draft = viewModel.reelDraft {
                    HStack(spacing: ExperienceSpacing.sm) {
                        if let thumb = draft.thumbnailPreview {
                            Image(uiImage: thumb)
                                .resizable()
                                .scaledToFill()
                                .frame(width: 44, height: 64)
                                .clipped()
                                .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
                        } else {
                            Image(systemName: "play.rectangle.fill")
                                .foregroundStyle(colors.accent)
                                .frame(width: 44, height: 64)
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            Text("New clip draft")
                                .experienceStyle(.body, color: colors.primaryText)
                            Text(draft.formattedDuration)
                                .experienceStyle(.caption, color: colors.secondaryText)
                            Text(viewModel.clipContextNote)
                                .experienceStyle(.caption, color: colors.tertiaryText)
                                .lineLimit(2)
                        }
                        Spacer()
                        Button {
                            viewModel.clearClip()
                            clipVideoItem = nil
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .foregroundStyle(colors.secondaryText)
                        }
                        .accessibilityLabel("Remove clip draft")
                    }
                    .accessibilityIdentifier("addTrade.reelDraft")
                } else if let reel = viewModel.linkedReel {
                    HStack(spacing: ExperienceSpacing.sm) {
                        TradeClipLinkRowView(
                            reel: reel,
                            imagePipeline: viewModel.clipLinkImagePipeline,
                            objectStorage: viewModel.clipLinkObjectStorage,
                            presentation: .linkedSelection
                        )
                        Button {
                            viewModel.clearClip()
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .foregroundStyle(colors.secondaryText)
                        }
                        .accessibilityLabel("Remove linked clip")
                    }
                    .accessibilityIdentifier("addTrade.linkedReel")
                }

                Button {
                    showsClipMenu = true
                } label: {
                    Label(
                        (viewModel.reelDraft == nil && viewModel.linkedReel == nil)
                            ? "Add Clip"
                            : "Change Clip",
                        systemImage: "play.rectangle"
                    )
                }
                .accessibilityIdentifier("addTrade.addClip")
            }
        } header: {
            addTradeSectionHeader("Media & Content")
        }
    }

    #if DEBUG
    private var clipDraftScreenshotSection: some View {
        Section("Clip") {
            if let draft = viewModel.reelDraft {
                HStack(spacing: ExperienceSpacing.sm) {
                    if let thumb = draft.thumbnailPreview {
                        Image(uiImage: thumb)
                            .resizable()
                            .scaledToFill()
                            .frame(width: 44, height: 64)
                            .clipped()
                            .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text("New clip draft")
                            .experienceStyle(.body, color: colors.primaryText)
                        Text(draft.formattedDuration)
                            .experienceStyle(.caption, color: colors.secondaryText)
                        Text(viewModel.clipContextNote)
                            .experienceStyle(.caption, color: colors.tertiaryText)
                            .lineLimit(2)
                    }
                }
                .accessibilityIdentifier("addTrade.reelDraft")
            }
        }
    }
    #endif

    private var screenshotSection: some View {
        Section("Screenshot") {
            if let preview = viewModel.screenshotPreview {
                AdaptiveMediaPreviewImage(image: preview)
                Button("Remove Screenshot", role: .destructive) {
                    viewModel.clearScreenshot()
                    photoItem = nil
                }
            }
            AddTradeScreenshotPicker(
                hasPreview: screenshotPickerShowsPreview,
                photoItem: $photoItem
            )
            if viewModel.hasScreenshotAttached {
                Picker("Display", selection: $viewModel.screenshotDisplayMode) {
                    Text("Fit").tag(TradeScreenshotDisplayMode.fit)
                    Text("Fill").tag(TradeScreenshotDisplayMode.fill)
                }
                .pickerStyle(.segmented)
                .accessibilityIdentifier("addTrade.screenshotDisplayMode")
            }
        }
    }

    @ViewBuilder
    private var accountPicker: some View {
        if viewModel.hasNoTradingAccounts {
            Button {
                presentCreateTradingAccount()
            } label: {
                HStack {
                    Text("Account")
                        .foregroundStyle(colors.primaryText)
                    Spacer(minLength: ExperienceSpacing.sm)
                    Text("Add Account")
                        .foregroundStyle(colors.accent)
                }
            }
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("addTrade.account")
        } else {
            Picker("Account", selection: Binding(
                get: { viewModel.accountPickerSelectionTag },
                set: { newValue in
                    if newValue == AddTradeViewModel.addAccountPickerTag {
                        presentCreateTradingAccount()
                    } else if newValue == AddTradeViewModel.manageAccountPickerTag {
                        presentManageAccounts()
                    } else if newValue.isEmpty {
                        viewModel.clearAccountSelection()
                    } else {
                        viewModel.selectAccount(TradingAccountID(newValue))
                    }
                }
            )) {
                Text("Choose Account")
                    .foregroundStyle(colors.tertiaryText)
                    .tag("")
                ForEach(viewModel.accountsForPicker) { account in
                    OwnerAccountDropdownPickerLabel(account: account)
                        .tag(account.id.rawValue)
                }
                Divider()
                OwnerAccountDropdownManageAccountsPickerLabel()
                    .tag(AddTradeViewModel.manageAccountPickerTag)
                    .accessibilityIdentifier("addTrade.account.manageAccounts")
                Divider()
                Text("+ Add Account")
                    .foregroundStyle(colors.accent)
                    .tag(AddTradeViewModel.addAccountPickerTag)
            }
            .accessibilityIdentifier("addTrade.account")
            .onAppear {
                OwnerAccountDropdownSupport.logBoundary(
                    .addTrade,
                    accounts: viewModel.accountsForPicker,
                    profileID: viewModel.ownerAccountsProfileID
                )
            }
        }
    }

    private func presentCreateTradingAccount() {
        guard let brokerData else {
            presentManageAccounts()
            return
        }
        accountCreateSheetPending = true
        createAccountSheet = CreateAccountSheetPresentation(data: brokerData)
    }

    private func presentManageAccounts() {
        if brokerData != nil {
            showsManageAccountsSheet = true
        } else {
            viewModel.openManageAccounts()
        }
    }

    private var earlyExitMaxRrReachedField: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            Text("Max R:R Reached\(viewModel.requiresMaxRrReached ? " *" : "")")
                .experienceStyle(.caption, color: colors.secondaryText)
            TextField("2.5", text: $viewModel.maxRrReachedText.numericInput(.riskReward))
                .keyboardType(.decimalPad)
                .focused($focusedField, equals: .maxRrReached)
                .accessibilityLabel("Maximum risk reward reached")
                .accessibilityIdentifier("addTrade.maxRrReached")
            if let error = viewModel.fieldErrors[.maxRrReached] {
                Text(error).foregroundStyle(colors.loss).font(.caption)
            }
        }
    }

    private var earlyExitExitRrField: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            Text("Exit R:R *")
                .experienceStyle(.caption, color: colors.secondaryText)
            TextField("1.0", text: $viewModel.exitRrText.numericInput(.riskReward))
                .keyboardType(.decimalPad)
                .focused($focusedField, equals: .exitRr)
                .accessibilityLabel("Exit risk reward ratio")
                .accessibilityIdentifier("addTrade.exitRr")
            if let error = viewModel.fieldErrors[.exitRr] {
                Text(error).foregroundStyle(colors.loss).font(.caption)
            }
        }
    }

    private func compactNumericField(
        _ title: String,
        text: Binding<String>,
        field: AddTradeViewModel.Field,
        error: String?,
        style: NumericInputStyle,
        keyboard: UIKeyboardType = .decimalPad
    ) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            Text(title)
                .experienceStyle(.caption, color: colors.secondaryText)
            TextField(title.hasPrefix("Contracts") ? "0" : title, text: text.numericInput(style))
                .keyboardType(keyboard)
                .focused($focusedField, equals: field)
            if let error {
                Text(error).foregroundStyle(colors.loss).font(.caption)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    #if DEBUG
    private func applyScreenshotPrefillIfNeeded() {
        guard !didApplyScreenshotPrefill else { return }
        let args = ProcessInfo.processInfo.arguments
        let wantsAny = args.contains("-uitesting-addtrade-home")
            || args.contains("-uitesting-addtrade-filled")
            || args.contains("-uitesting-addtrade-review")
            || args.contains("-uitesting-addtrade-media")
            || args.contains("-uitesting-addtrade-validation")
            || args.contains("-uitesting-addtrade-reel")
            || args.contains("-uitesting-addtrade-reel-draft")
            || args.contains("-uitesting-addtrade-reel-picker")
            || args.contains("-uitesting-addtrade-reel-selected")
            || args.contains("-uitesting-addtrade-custom")
            || args.contains("-uitesting-addtrade-compact")
        guard wantsAny else { return }
        didApplyScreenshotPrefill = true

        if args.contains("-uitesting-addtrade-home") {
            viewModel.applySymbol("MNQ")
            viewModel.side = .long
        }
        if args.contains("-uitesting-addtrade-filled")
            || args.contains("-uitesting-addtrade-review")
            || args.contains("-uitesting-addtrade-media")
            || args.contains("-uitesting-addtrade-reel")
            || args.contains("-uitesting-addtrade-reel-draft")
            || args.contains("-uitesting-addtrade-reel-picker")
            || args.contains("-uitesting-addtrade-reel-selected")
            || args.contains("-uitesting-addtrade-compact")
        {
            viewModel.applyScreenshotFixture()
        }
        if args.contains("-uitesting-addtrade-custom") {
            // Keep form behind picker light; custom entry UI is the focus.
            viewModel.side = .long
        }
        if args.contains("-uitesting-addtrade-media") {
            viewModel.applyScreenshotMediaFixture()
        }
        if args.contains("-uitesting-addtrade-validation") {
            viewModel.symbolText = ""
            viewModel.pnlText = "not-a-number"
            viewModel.save()
        }
        if args.contains("-uitesting-addtrade-review") {
            viewModel.strategyText = "Breakout retest"
            viewModel.notesText = "UI test trade notes"
            viewModel.timeframeSelection = "5m"
            viewModel.newsEvent = true
            viewModel.confidenceLevel = 4
            viewModel.emotionPickerSelection = "Confident"
            viewModel.followedPlan = true
            viewModel.marketConditionPickerSelection = "Trending"
            viewModel.psychologyNotesText = "UI test psychology notes"
            showsPsychologySheet = true
        }
        if args.contains("-uitesting-addtrade-custom") {
            showsInstrumentPicker = true
        }
        if args.contains("-uitesting-addtrade-reel-draft")
            || args.contains("-uitesting-addtrade-reel")
        {
            viewModel.applyClipDraftFixture()
            if args.contains("-uitesting-addtrade-reel") {
                showsNewClipComposer = true
            }
        }
        if args.contains("-uitesting-addtrade-reel-picker")
            || args.contains("-uitesting-addtrade-reel-selected")
        {
            viewModel.loadUnattachedReelsIfNeeded()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                if args.contains("-uitesting-addtrade-reel-selected"),
                   let reel = viewModel.unattachedReels.first
                {
                    viewModel.selectLinkedReel(reel)
                }
                if args.contains("-uitesting-addtrade-reel-picker") {
                    showsReelPicker = true
                }
            }
        }
    }
    #endif

    private func loadClipVideo(_ item: PhotosPickerItem?) async {
        guard let item else { return }
        do {
            try VideoUploadDurationValidation.throwIfPhotoLibraryExceedsReelUploadLimit(item)
        } catch {
            if VideoUploadDurationValidation.isTooLong(error) {
                viewModel.showsVideoTooLongAlert = true
                return
            }
        }

        do {
            if let movie = try await item.loadTransferable(type: MovieFileTransferable.self) {
                viewModel.applyClipVideo(from: movie.url, contentType: "video/quicktime")
            } else {
                viewModel.formError = "Couldn't read that video. Try MP4 or MOV."
            }
        } catch {
            if VideoUploadDurationValidation.isTooLong(error) {
                viewModel.showsVideoTooLongAlert = true
            } else {
                viewModel.formError = "Couldn't read that video. Try MP4 or MOV."
            }
        }
    }

    private var saveBar: some View {
        VStack(spacing: 0) {
            Divider()
            ExperienceButton(
                title: viewModel.phase == .saving
                    ? (viewModel.isUploadingMedia ? "Uploading…" : "Saving…")
                    : viewModel.primarySaveTitle,
                kind: .primary,
                isEnabled: viewModel.canSave && viewModel.phase != .saving,
                isLoading: viewModel.phase == .saving,
                accessibilityIdentifier: "addTrade.save"
            ) {
                focusedField = nil
                viewModel.save()
            }
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.sm)
            .background(colors.backgroundPrimary.opacity(0.96))
        }
    }

    private func requestDismiss() {
        if viewModel.hasUnsavedChanges {
            showsDiscardConfirm = true
        } else {
            viewModel.dismissRequested()
        }
    }

    private func presentScreenshotCrop(for item: PhotosPickerItem?) async {
        guard let image = await ImageCropSelectionSupport.loadUIImage(from: item) else { return }
        cropSourceImage = image
    }

    private static var instrumentPickerStartsInCustomEntry: Bool {
        #if DEBUG
        ProcessInfo.processInfo.arguments.contains("-uitesting-addtrade-custom")
        #else
        false
        #endif
    }

    private static var instrumentPickerInitialCustomText: String {
        #if DEBUG
        instrumentPickerStartsInCustomEntry ? "MGC" : ""
        #else
        ""
        #endif
    }

    @ViewBuilder
    private func addTradeSectionHeader(_ title: LocalizedStringKey) -> some View {
        Text(title)
            .padding(.top, -ExperienceSpacing.xxs)
    }

    private func outcomeModeCheckbox(
        title: String,
        isOn: Bool,
        id: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Image(systemName: isOn ? "checkmark.square.fill" : "square")
                Text(title)
            }
            .font(.caption)
            .foregroundStyle(colors.secondaryText)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(id)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

// MARK: - Create account sheet (matches Manage Accounts `.sheet(item:)` pattern)

enum AddTradeFollowedPlanPickerValue: Hashable {
    case unset
    case yes
    case no
}

private struct CreateAccountSheetPresentation: Identifiable {
    let id = UUID()
    let data: DataEnvironment
}

// MARK: - Add Trade form rhythm

private enum AddTradeFormLayout {
    /// ~50% tighter than prior `ExperienceSpacing.xs` section gaps.
    static let sectionSpacing = ExperienceSpacing.xxs

    static let rowInsets = EdgeInsets(
        top: ExperienceSpacing.xxs,
        leading: ExperienceSpacing.md,
        bottom: ExperienceSpacing.xxs,
        trailing: ExperienceSpacing.md
    )

    /// Banner spans the same width as the section cards. Bottom inset separates it from the Trade heading.
    static let brokerRowInsets = EdgeInsets(
        top: ExperienceSpacing.xs / 2,
        leading: 0,
        bottom: ExperienceSpacing.lg / 4,
        trailing: 0
    )
}

private extension View {
    /// Matches Manage Account / Add Trade pickers, cool grouped row lift in dark mode (not system brown).
    func addTradeFormRow() -> some View {
        experienceDashboardListRow()
            .listRowInsets(AddTradeFormLayout.rowInsets)
    }
}

// MARK: - Instrument picker

struct AddTradeInstrumentPickerView: View {
    let snapshot: InstrumentPickerSnapshot
    var catalogRevision: Int = 0
    let selectedSymbol: String
    var startInCustomEntry: Bool = false
    var initialCustomText: String = ""
    var onSelect: (String) -> Void
    var onCustom: (String) -> Void
    var onDeleteCustom: ((String) -> Void)? = nil
    var onClose: () -> Void

    @State private var searchText = ""
    @State private var customText = ""
    @State private var showsCustomEntry = false
    @Environment(\.themeColors) private var colors

    private var filtered: InstrumentPickerSnapshot {
        _ = catalogRevision
        return snapshot.filtering(matching: searchText)
    }

    @ViewBuilder
    private var customInstrumentSection: some View {
        Section {
            if showsCustomEntry {
                TextField("Symbol", text: $customText)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .accessibilityIdentifier("addTrade.instrument.customField")
                Button("Use \(AddTradeViewModel.normalizeSymbol(customText).isEmpty ? "Symbol" : AddTradeViewModel.normalizeSymbol(customText))") {
                    onCustom(customText)
                }
                .disabled(AddTradeViewModel.normalizeSymbol(customText).isEmpty)
                .accessibilityIdentifier("addTrade.instrument.customConfirm")
            } else {
                Button {
                    showsCustomEntry = true
                    customText = searchText
                } label: {
                    Label("Add Custom Instrument", systemImage: "plus.circle")
                }
                .accessibilityIdentifier("addTrade.instrument.custom")
            }
        } header: {
            Text(showsCustomEntry ? "Custom Instrument" : "")
        } footer: {
            Text("Custom symbols are saved for your account and stored on trades as the ticker, same as web.")
        }
    }

    @ViewBuilder
    private func symbolSection(
        _ title: String,
        symbols: [String],
        allowDelete: Bool = false
    ) -> some View {
        if !symbols.isEmpty {
            Section(title) {
                ForEach(symbols, id: \.self) { ticker in
                    Button {
                        onSelect(ticker)
                    } label: {
                        HStack {
                            Text(ticker)
                                .experienceStyle(.body, color: colors.primaryText)
                            Spacer()
                            if ticker == selectedSymbol.uppercased() {
                                Image(systemName: "checkmark")
                                    .foregroundStyle(colors.accent)
                            }
                        }
                    }
                    .accessibilityIdentifier("addTrade.instrument.\(ticker)")
                    .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                        if allowDelete, let onDeleteCustom {
                            Button(role: .destructive) {
                                onDeleteCustom(ticker)
                            } label: {
                                Label("Delete", systemImage: "trash")
                            }
                        }
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var catalogSections: some View {
        symbolSection("Recent / Most Used", symbols: filtered.mostUsed)
        symbolSection("Custom", symbols: filtered.custom, allowDelete: onDeleteCustom != nil)
        symbolSection("Futures", symbols: filtered.futures)
        symbolSection("Stocks", symbols: filtered.stocks)
        symbolSection("Options", symbols: filtered.options)
        symbolSection("Crypto", symbols: filtered.crypto)
        symbolSection("Forex", symbols: filtered.forex)

        if !searchText.isEmpty, !filtered.hasVisibleSymbols {
            Section {
                Text("No match, add a custom instrument below.")
                    .experienceStyle(.footnote, color: colors.secondaryText)
            }
        }
    }

    var body: some View {
        List {
            if showsCustomEntry {
                customInstrumentSection
                catalogSections
            } else {
                catalogSections
                customInstrumentSection
            }
        }
        .experienceInsetGroupedListStyle(pageBackground: true)
        .searchable(text: $searchText, prompt: "Search instruments")
        .experienceNavigationTitle("Instrument")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Close", action: onClose)
            }
        }
        .accessibilityIdentifier("addTrade.instrumentPicker")
        .onAppear {
            if startInCustomEntry {
                showsCustomEntry = true
                if !initialCustomText.isEmpty {
                    customText = initialCustomText
                }
            }
        }
    }
}

/// Legacy sheet views removed, Trade Review is inline on ``AddTradeView``.
struct AddTradeNewClipComposerView: View {
    var isPreparing: Bool
    var draft: ReelDraft?
    var contextNote: String
    @Binding var videoItem: PhotosPickerItem?
    var onRecord: (URL) -> Void
    var onClear: () -> Void
    var onPreview: () -> Void
    var onCancel: () -> Void
    var onDone: () -> Void

    @State private var showsCamera = false

    @Environment(\.themeColors) private var colors

    var body: some View {
        Form {
            Section {
                if isPreparing {
                    ExperienceLoadingSpinner(message: "Preparing video…")
                } else if let draft, let thumb = draft.thumbnailPreview {
                    Button(action: onPreview) {
                        HStack(spacing: ExperienceSpacing.sm) {
                            Image(uiImage: thumb)
                                .resizable()
                                .scaledToFill()
                                .frame(width: 56, height: 84)
                                .clipped()
                                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Clip ready")
                                    .experienceStyle(.headline, color: colors.primaryText)
                                Text(draft.formattedDuration)
                                    .experienceStyle(.caption, color: colors.secondaryText)
                                Text("Tap to preview")
                                    .experienceStyle(.caption, color: colors.accent)
                            }
                            Spacer()
                        }
                    }
                    .buttonStyle(.experiencePlain)
                    .accessibilityIdentifier("addTrade.newClip.preview")

                    PhotosPicker(selection: $videoItem, matching: MediaPickerPolicy.videoOnly.matching) {
                        Label("Replace Video", systemImage: "arrow.triangle.2.circlepath")
                    }
                    Button("Remove Video", role: .destructive, action: onClear)
                } else {
                    PhotosPicker(selection: $videoItem, matching: MediaPickerPolicy.videoOnly.matching) {
                        Label("Choose Video", systemImage: "photo.on.rectangle")
                    }
                    .accessibilityIdentifier("addTrade.newClip.choose")
                    if UIImagePickerController.isSourceTypeAvailable(.camera) {
                        Button("Record Video") { showsCamera = true }
                            .accessibilityIdentifier("addTrade.newClip.record")
                    }
                }
            } footer: {
                Text("MP4/MOV · max 90s · 100 MB. Uploads when you Save Trade.")
            }

            Section {
                Text(contextNote)
                    .experienceStyle(.footnote, color: colors.secondaryText)
            } header: {
                Text("Linked to this trade")
            }
        }
        .experienceTradeTraxsFormStyle(pageBackground: false)
        .experienceNavigationTitle("New Clip")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel", action: onCancel)
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("Done", action: onDone)
                    .disabled(draft == nil && !isPreparing)
            }
        }
        .fullScreenCover(isPresented: $showsCamera) {
            CameraVideoPicker(
                onPicked: { url in
                    showsCamera = false
                    onRecord(url)
                },
                onCancel: { showsCamera = false }
            )
            .ignoresSafeArea()
        }
        .accessibilityIdentifier("addTrade.newClip")
    }
}

private struct ScreenshotPickerLabel: View {
    let hasPreview: Bool

    var body: some View {
        Label(
            hasPreview ? "Replace Screenshot" : "Add Screenshot",
            systemImage: "photo.on.rectangle"
        )
    }
}

private struct AddTradeScreenshotPicker: View {
    let hasPreview: Bool
    @Binding var photoItem: PhotosPickerItem?

    var body: some View {
        PhotosPicker(selection: $photoItem, matching: MediaPickerPolicy.imageOnly.matching) {
            ScreenshotPickerLabel(hasPreview: hasPreview)
        }
    }
}

private struct AddTradeChromeModifier: ViewModifier {
    let embeddedInTradeEntryHub: Bool
    let navigationTitle: String
    let onCancel: () -> Void

    func body(content: Content) -> some View {
        if embeddedInTradeEntryHub {
            content
        } else {
            content
                .experienceNavigationTitle(navigationTitle)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel", action: onCancel)
                    }
                }
        }
    }
}
