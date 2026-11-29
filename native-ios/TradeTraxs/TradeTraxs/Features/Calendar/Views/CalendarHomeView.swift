import SwiftUI

struct CalendarHomeView: View {
    @State private var viewModel: CalendarViewModel

    @Environment(\.themeColors) private var colors
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.appEnvironment) private var appEnvironment
    @Environment(CurrentUserProfileStore.self) private var currentUserProfile

    init(data: DataEnvironment, navigationCoordinator: NavigationCoordinator) {
        _viewModel = State(
            initialValue: CalendarViewModel(
                trades: data.trades,
                session: data.session,
                detailCache: data.detailCache,
                navigationCoordinator: navigationCoordinator,
                realtimeHub: data.realtimeHub,
                rpc: data.rpc
            )
        )
    }

    /// Tests / previews.
    init(viewModel: CalendarViewModel) {
        _viewModel = State(initialValue: viewModel)
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle, .loading:
                if viewModel.month == nil {
                    ExperienceListSkeleton(style: .calendarGrid)
                } else {
                    content
                }
            case .failed(let message):
                if viewModel.month == nil {
                    ExperienceErrorState(
                        title: "Couldn't load calendar",
                        message: message,
                        onRetry: { Task { await viewModel.refresh() } }
                    )
                } else {
                    content
                }
            case .loaded:
                content
            }
        }
        .experienceScreenBackground()
        .experienceNavigationTitle("Calendar")
        .toolbar { toolbar }
        .refreshable { await viewModel.refresh() }
        .onAppear {
            viewModel.primeFromKnownViewer(currentUserProfile.profile?.id)
            viewModel.loadIfNeeded()
        }
        .onReceive(NotificationCenter.default.publisher(for: .dashboardDestinationAccountFilterSeedDidSet)) { _ in
            guard viewModel.applyInheritedDashboardAccountFilterIfNeeded() else { return }
            viewModel.loadIfNeeded()
        }
        .onChange(of: TradeJournalMutationStore.shared.revision) { _, _ in
            viewModel.handleJournalMutation()
        }
        .onChange(of: AccountMutationStore.shared.revision) { _, _ in
            viewModel.handleAccountMutation()
        }
        .onChange(of: CopyTradingGroupsMutationStore.shared.revision) { _, _ in
            OwnerAccountFilterDropdownController.shared.dismiss()
            viewModel.handleCopyTradingGroupsMutation()
        }
        .onDisappear { viewModel.onDisappear() }
        .accessibilityIdentifier("calendar.home")
    }

    private var content: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                scopePicker

                switch viewModel.displayScope {
                case .month:
                    monthHeader
                    if let month = viewModel.month {
                        CalendarMonthGrid(month: month, selectedDayKey: nil) { dayKey in
                            viewModel.selectDay(dayKey)
                        }
                        .opacity(viewModel.isMonthTransitioning && !reduceMotion ? 0.55 : 1)
                        .animation(
                            ExperienceMotion.preferred(ExperienceMotion.navigation, reduceMotion: reduceMotion),
                            value: viewModel.isMonthTransitioning
                        )
                        .animation(
                            ExperienceMotion.preferred(ExperienceMotion.navigation, reduceMotion: reduceMotion),
                            value: month.title
                        )

                        CalendarMonthSummaryBar(summary: month.monthSummary)
                    }
                case .year:
                    yearHeader
                    if let overview = viewModel.yearOverview {
                        CalendarYearView(overview: overview) { month in
                            viewModel.openMonthFromYear(month)
                        }
                        .opacity(viewModel.isYearTransitioning && !reduceMotion ? 0.55 : 1)
                        .animation(
                            ExperienceMotion.preferred(ExperienceMotion.navigation, reduceMotion: reduceMotion),
                            value: viewModel.isYearTransitioning
                        )
                    } else if viewModel.phase == .loaded {
                        ExperienceIndeterminateProgress()
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, ExperienceSpacing.xl)
                    }
                }
            }
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.top, ExperienceSpacing.xs)
            .padding(.bottom, ExperienceSpacing.lg)
        }
    }

    private var scopePicker: some View {
        Picker("Calendar view", selection: Binding(
            get: { viewModel.displayScope },
            set: { viewModel.setDisplayScope($0) }
        )) {
            Text("Month").tag(CalendarDisplayScope.month)
            Text("Year").tag(CalendarDisplayScope.year)
        }
        .pickerStyle(.segmented)
        .accessibilityIdentifier("calendar.scopePicker")
    }

    private var monthHeader: some View {
        HStack {
            Button {
                viewModel.goToPreviousMonth()
            } label: {
                Image(systemName: "chevron.left")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(colors.primaryText)
                    .frame(width: 36, height: 36)
                    .experienceFilterIconCircle()
                    .experienceTouchTarget()
            }
            .buttonStyle(.experiencePlain)
            .accessibilityLabel("Previous month")

            Spacer()

            VStack(spacing: 2) {
                Text(viewModel.month?.title ?? "–")
                    .experienceStyle(.headline, color: colors.primaryText)
                Button("Today") {
                    viewModel.goToCurrentMonth()
                }
                .font(.system(.caption, design: .default).weight(.semibold))
                .foregroundStyle(colors.accent)
            }

            Spacer()

            Button {
                viewModel.goToNextMonth()
            } label: {
                Image(systemName: "chevron.right")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(colors.primaryText)
                    .frame(width: 36, height: 36)
                    .experienceFilterIconCircle()
                    .experienceTouchTarget()
            }
            .buttonStyle(.experiencePlain)
            .accessibilityLabel("Next month")
        }
        .padding(.bottom, ExperienceSpacing.xxs)
        .accessibilityIdentifier("calendar.header")
    }

    private var yearHeader: some View {
        HStack {
            Button {
                viewModel.goToPreviousYear()
            } label: {
                Image(systemName: "chevron.left")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(colors.primaryText)
                    .frame(width: 36, height: 36)
                    .experienceFilterIconCircle()
                    .experienceTouchTarget()
            }
            .buttonStyle(.experiencePlain)
            .accessibilityLabel("Previous year")

            Spacer()

            VStack(spacing: 2) {
                Text(String(viewModel.visibleYear))
                    .experienceStyle(.headline, color: colors.primaryText)
                Button("This Year") {
                    viewModel.goToCurrentYear()
                }
                .font(.system(.caption, design: .default).weight(.semibold))
                .foregroundStyle(colors.accent)
            }

            Spacer()

            Button {
                viewModel.goToNextYear()
            } label: {
                Image(systemName: "chevron.right")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(colors.primaryText)
                    .frame(width: 36, height: 36)
                    .experienceFilterIconCircle()
                    .experienceTouchTarget()
            }
            .buttonStyle(.experiencePlain)
            .accessibilityLabel("Next year")
        }
        .padding(.bottom, ExperienceSpacing.xxs)
        .accessibilityIdentifier("calendar.yearHeader")
    }

    private var accountMenu: some View {
        let profileID = viewModel.ownerAccountsProfileID ?? currentUserProfile.profile?.id
        return OwnerAccountFilterDropdown(
            accounts: viewModel.menuAccounts(
                viewerID: currentUserProfile.profile?.id,
                detailCache: appEnvironment.data.detailCache
            ),
            selectedFilter: viewModel.accountFilter,
            copyGroups: OwnerAccountFilterMenuSupport.copyGroups(for: profileID),
            isLoadingCopyGroups: OwnerAccountFilterMenuSupport.isLoadingCopyGroups(for: profileID),
            onSelectFilter: { viewModel.setAccountFilter($0) },
            onManageAccounts: { viewModel.openManageAccounts() },
            onManageCopyGroups: { viewModel.openManageCopyTradingGroups() },
            onRequestCopyGroups: {
                OwnerAccountFilterMenuSupport.requestCopyGroupsLoad(profileID: profileID)
            },
            accessibilityIdentifier: "calendar.account",
            boundary: .calendar,
            profileID: profileID,
            detailCache: appEnvironment.data.detailCache
        ) {
            HStack(spacing: 4) {
                Text(viewModel.accountFilterToolbarTitle)
                    .experienceStyle(.footnote, color: colors.accent)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .frame(maxWidth: compactAccountSelectorWidth, alignment: .trailing)
                ExperienceIcon(icon: .chevronDown, size: .xs, color: colors.accent)
            }
            .fixedSize(horizontal: true, vertical: false)
        }
        .accessibilityLabel("Account")
        .accessibilityValue(viewModel.accountFilterTitle)
    }

    /// Width budget for truncated account label (footnote, up to ``CalendarPresentation`` limit).
    private var compactAccountSelectorWidth: CGFloat {
        let sample = String(repeating: "M", count: CalendarPresentation.compactAccountSelectorMaxLength)
        let font = UIFont.preferredFont(forTextStyle: .footnote)
        return (sample as NSString).size(withAttributes: [.font: font]).width + 2
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            HStack(spacing: ExperienceSpacing.sm) {
                if viewModel.isMonthTransitioning || viewModel.isYearTransitioning {
                    ExperienceIndeterminateProgress()
                }
                accountMenu
            }
        }
    }
}
