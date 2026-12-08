import Foundation

/// Invalidates caches that belong to the authenticated user, not the process.
///
/// Called from ``AuthenticationCoordinator`` on logout and authenticated-user changes.
/// Features must not reset these stores themselves.
@MainActor
enum SessionScopedCaches {
    static func invalidate(
        currentUserProfile: CurrentUserProfileStore,
        data: DataEnvironment
    ) {
        // In-memory dashboard presentation is dropped before any store clear so a
        // surviving Home view cannot keep painting the previous account.
        // Viewer-keyed Dashboard disk, Backend V2 bootstrap disk, and GRDB rows stay.
        // Reads must reject a blob whose owner is not the active viewer.
        DashboardSessionBoundary.resetInMemoryPresentation()
        FeedTabModelStore.resetForSessionBoundary()
        currentUserProfile.clear()
        MessagesInboxStore.shared.invalidate()
        MessagingDomain.shared.invalidate()
        ActivityInboxStore.shared.invalidate()
        NotificationPreferencesSessionStore.shared.resetForSessionBoundary()
        RoomNavigationFocusStore.shared.clear()
        ExploreSessionStore.shared.invalidate()
        LiveBroadcastDiscoverySessionStore.shared.invalidate()
        LiveBroadcastDiscoverySessionStore.shared.configure(explore: data.explore)
        LeaderboardSessionStore.shared.invalidate()
        Task { await LeaderboardTradeRowsCache.shared.invalidate() }
        TradeHistorySessionStore.shared.invalidate()
        FeedSessionStore.shared.invalidate()
        FeedRotatingSessionStore.resetAll()
        FeedImpressionCoordinator.shared.resetForSessionBoundary()
        ProfileSessionStore.shared.invalidate()
        FeedStoriesCatalogStore.shared.invalidate()
        StoryViewerViewRecords.shared.invalidate()
        FeedBlockedAuthorsFilter.shared.clear()
        ViewerActiveStoryStore.shared.invalidate()
        ConversationThreadSessionStore.shared.invalidate()
        DirectConversationPairIndex.shared.invalidate()
        ConversationCreationCoordinator.shared.invalidate()
        CalendarMonthSessionStore.shared.invalidate()
        CalendarAnalyticsSessionStore.shared.invalidate()
        CalendarAnalyticsMonthDiskCache.clearAll()
        SessionAccountsStore.shared.invalidate()
        SessionPayoutCyclesStore.shared.invalidateAll()
        SessionPayoutEntriesStore.shared.invalidate()
        WithdrawalsHistoryStore.shared.invalidate()
        WithdrawalAchievementLinkStore.shared.invalidate()
        SessionProfileStore.shared.invalidate()
        SessionTradeEntityStore.shared.invalidate()
        Task { await TradeDetailSessionStore.shared.resetAll() }
        SessionOwnerTradesStore.shared.invalidate()
        SessionMemberRoomsStore.shared.invalidate()
        SessionTradeRoomsDiscoveryStore.shared.invalidate()
        TradeRoomsHomeScreenStore.retireAll()
        SessionRoomMemberTagsStore.shared.invalidate()
        ProfileRequestFlight.shared.invalidate()
        RepositoryRequestFlight.shared.invalidate()
        Task { await SessionFollowingStore.shared.invalidate() }
        SessionBootstrapStore.shared.clear()
        ViewerSyncStateDiskCache.clear()
        ViewerSyncReconciliationCoordinator.shared.reset()
        ViewerSyncStateRuntime.reset()
        AnalyticsReconciliationRuntime.reset()
        Task { await AnalyticsReconciliationCoordinator.shared.reset() }
        MessagingRealtimeDeliveryCoordinator.resetSession()
        Task { await SocialRealtimeReconciliationCoordinator.shared.reset() }
        Task { await AnalyticsRevisionRepairCoordinator.shared.reset() }
        data.cache.memory.removeAll()
        Task {
            await BackendV2SingleFlight.shared.clear()
            await BackendV2RpcAvailability.shared.clear()
            await SessionBootstrapRefreshCommit.shared.reset()
            await ProfileAnalyticsV2ShadowSession.shared.reset()
            await ProfileAnalyticsGRDBSession.shared.reset()
        }
        SessionDiskCache.clearAll()
        SocialPersistedCacheCoordinator.clearAll()
        FeedPersistedCacheCoordinator.clearAll()
        ProfilePersistedCacheCoordinator.clearAll()
        VaultPersistedCacheCoordinator.clearAll()
        AuthenticatedLaunchPhasing.reset()
        DashboardAuthoritativeRefreshCoordinator.shared.reset()
        TradeJournalMutationStore.shared.invalidate()
        SaveSuccessConfirmationCenter.shared.clear()
        AccountMutationStore.shared.invalidate()
        ContentMutationStore.shared.invalidate()
        OwnerProfileOptimisticStore.shared.invalidate()
        FollowMutationCoordinator.shared.invalidate()
        GettingStartedStore.shared.invalidate()
        TraderDailyCheckInStore.shared.invalidate()
        BrokerImportEligibilityStore.shared.invalidate()
        AppIconBadgeSync.resetSessionMirror()
        Task {
            await DailyCheckInReminderCoordinator.shared.cancelAll()
            await TradeImportReminderCoordinator.shared.cancelAll()
            await PerformanceReportReminderCoordinator.shared.cancelAll()
            await PerformanceReportReminderServerSyncFlight.shared.resetSessionState()
        }
        SessionDailyCheckInsStore.shared.invalidate()
        PsychologyDashboardCheckInsCoordinator.reset()
        AnalyticsDashboardGRDBSessionCache.resetAll()
        TradingRulesCompliancePreferencesCache.resetAll()
        PsychologyAnalyticsSessionStore.shared.clearSession()
        PsychologyCoachSessionStore.shared.invalidate()
        PsychologyGuardrailDismissStore.shared.resetSession()
        PsychologyReportSessionStore.shared.invalidate()
        CheckInHistorySessionStore.shared.invalidate()
        TradingReportSessionStore.shared.invalidate()
        CreateAchievementPrefillStore.shared.clear()
        PendingRoomShareStore.shared.clear()
        Task { await data.cache.images.removeAllImages() }
        GlobalUploadCoordinator.shared.invalidateForSessionChange()
        SessionBillingEntitlementStore.shared.clear()
        MonetizationRuntimeConfiguration.shared.resetToFailClosed()
        data.detailCache.removeAll()
        data.engagementStore.removeAll()
        data.vaultStore.removeAll()
        Task { await data.realtimeHub.stop() }
        Task {
            await RoomLiveVoiceCoordinator.shared.leave(reason: .sessionEnded)
            await RoomBroadcastCoordinator.shared.teardownBroadcastParticipationForAuthenticatedSessionEnd()
        }
        #if DEBUG
        SessionNetworkProbe.resetForTesting()
        SupabaseSessionUsage.resetForTesting()
        FeedPersistentCacheProbe.resetForTesting()
        ProfilePersistentCacheProbe.resetForTesting()
        SocialEntityCacheProbe.resetForTesting()
        TradeHistoryCacheProbe.resetForTesting()
        CalendarCacheProbe.resetForTesting()
        DiskCacheIOProbe.resetForTesting()
        ColdLaunchSummaryProbe.resetForTesting()
        #endif
    }
}
