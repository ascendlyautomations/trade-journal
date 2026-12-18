"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { FeedbackModal, useFeedbackPopup, useToast } from "@/app/components/ui"
import type { FeedbackPopupInput } from "@/app/components/ui/feedback-popup-types"
import {
  computeGettingStartedProgress,
  type GettingStartedProgress,
} from "@/lib/gettingStartedChecklist"
import {
  fetchGettingStartedChecklistSignals,
  type GettingStartedChecklistSignals,
} from "@/lib/gettingStartedChecklistSignals"
import { gsDebug } from "@/lib/gettingStartedDebug"
import {
  auditLogProfileLoaded,
  auditLogSignalsResolved,
} from "@/lib/onboardingChecklistAudit"
import {
  resolveBaselineProgressPopups,
  resolveGettingStartedProgressPopups,
} from "@/lib/gettingStartedProgressPopups"
import {
  subscribeGettingStartedSignalsRefresh,
  type GettingStartedRefreshDetail,
} from "@/lib/gettingStartedProgressSync"
import { subscribeStripeReconciliationComplete } from "@/lib/stripeReconciliation"
import { scheduleDeferredWork } from "@/lib/scheduleDeferredWork"
import { applyStickyGettingStartedProgress } from "@/lib/gettingStartedSticky"
import {
  readCachedGettingStartedSignals,
  writeCachedGettingStartedSignals,
} from "@/lib/gettingStartedSignalsCache"
import {
  GETTING_STARTED_INTRO_POPUP_TITLE,
  markGettingStartedIntroSeen,
} from "@/lib/gettingStartedIntro"
import {
  ONBOARDING_COMPLETE_POPUP_TITLE,
  markOnboardingCompletePopupSeen,
} from "@/lib/gettingStartedOnboardingComplete"
import {
  feedbackPresets,
  GETTING_STARTED_PROGRESS_POPUP_TITLE,
} from "@/lib/feedbackPresets"
import {
  isGettingStartedStepProgressPopup,
  toastMessageForGettingStartedProgress,
} from "@/lib/gettingStartedProgressToast"
import {
  shouldSuppressGettingStartedProgressUi,
  subscribeTourOnboardingGate,
  TOUR_ONBOARDING_ENDED_EVENT,
} from "@/lib/contextualTour/tourOnboardingGate"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { supabase } from "@/lib/supabaseClient"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import {
  readSessionBootstrapCache,
  subscribeSessionBootstrapCache,
} from "@/lib/backendV2/sessionBootstrapCache.ts"
import {
  readDashboardBootstrapCache,
  subscribeDashboardBootstrapCache,
} from "@/lib/backendV2/dashboardBootstrapCache.ts"

const EMPTY_SIGNALS: GettingStartedChecklistSignals = {
  onboardingCompleted: false,
  hasSeenGettingStartedIntro: false,
  hasSeenOnboardingCompletePopup: false,
  tradeCount: 0,
  profilePostCount: 0,
  followCount: 0,
  hasEverJoinedOtherRoom: false,
  hasPublicTrade: false,
  hasCompletedDailyCheckIn: false,
  firstPrivateTradeId: null,
}

function computeRawProgress(
  signals: GettingStartedChecklistSignals
): GettingStartedProgress {
  return computeGettingStartedProgress({
    onboardingCompleted: signals.onboardingCompleted,
    tradeCount: signals.tradeCount,
    profilePostCount: signals.profilePostCount,
    followCount: signals.followCount,
    hasEverJoinedOtherRoom: signals.hasEverJoinedOtherRoom,
    hasPublicTrade: signals.hasPublicTrade,
    hasCompletedDailyCheckIn: signals.hasCompletedDailyCheckIn,
  })
}

function computeProgressFromSignals(
  signals: GettingStartedChecklistSignals,
  userId: string,
  options?: { readOnly?: boolean }
) {
  const base = computeRawProgress(signals)
  return applyStickyGettingStartedProgress(base, userId, {
    profilePostCount: signals.profilePostCount,
    readOnly: options?.readOnly,
  })
}

type RefreshOptions = {
  fromUserAction?: boolean
}

type GettingStartedProgressContextValue = {
  signals: GettingStartedChecklistSignals
  progress: ReturnType<typeof computeGettingStartedProgress>
  signalsReady: boolean
  refreshChecklistSignals: (options?: RefreshOptions) => Promise<void>
}

const GettingStartedProgressContext =
  createContext<GettingStartedProgressContextValue | null>(null)

export function GettingStartedProgressProvider({
  children,
}: {
  children: ReactNode
}) {
  const { user, profile, loading: profileLoading, membershipReconciling } =
    useUserProfile()
  const { showPopup, closePopup, feedbackModalProps } = useFeedbackPopup()
  const toast = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast
  const [signals, setSignals] =
    useState<GettingStartedChecklistSignals>(EMPTY_SIGNALS)
  const [signalsReady, setSignalsReady] = useState(false)
  const signalsRef = useRef<GettingStartedChecklistSignals>(EMPTY_SIGNALS)
  const signalsReadyRef = useRef(false)
  const baselineResolvedRef = useRef(false)
  const refreshGenerationRef = useRef(0)
  const scheduleGenerationRef = useRef(0)
  const refreshInFlightRef = useRef<Promise<void> | null>(null)
  const baselineKickScheduledRef = useRef(false)
  const userIdRef = useRef<string | null>(null)
  const pendingRefreshRef = useRef(false)
  const popupQueueRef = useRef<FeedbackPopupInput[]>([])
  const popupOpenRef = useRef(false)
  const activePopupTitleRef = useRef<string | undefined>(undefined)
  const introPopupActiveRef = useRef(false)
  const completionPopupActiveRef = useRef(false)
  const showPopupRef = useRef(showPopup)
  const closePopupRef = useRef(closePopup)
  const prevMountedUserIdRef = useRef<string | null>(null)
  const mountCountRef = useRef(0)
  const pendingCompletionPopupRef = useRef<FeedbackPopupInput | null>(null)

  userIdRef.current = user?.id ?? null
  showPopupRef.current = showPopup
  closePopupRef.current = closePopup
  signalsRef.current = signals
  signalsReadyRef.current = signalsReady

  useEffect(() => {
    mountCountRef.current += 1
    gsDebug("provider mount", {
      mountCount: mountCountRef.current,
      userId: user?.id ?? null,
    })
    return () => {
      gsDebug("provider unmount", { mountCount: mountCountRef.current })
    }
  }, [user?.id])

  const drainPopupQueue = useCallback(() => {
    if (popupOpenRef.current) {
      gsDebug("drain blocked: popup already open", {
        queueLength: popupQueueRef.current.length,
      })
      return
    }
    if (popupQueueRef.current.length === 0) {
      gsDebug("drain skipped: empty queue")
      return
    }
    const next = popupQueueRef.current.shift()
    if (!next) return
    popupOpenRef.current = true
    activePopupTitleRef.current = next.title
    gsDebug("dispatching popup", {
      title: next.title,
      queueRemaining: popupQueueRef.current.length,
    })
    showPopupRef.current(next)
  }, [])

  const stripQueuedStepProgressPopups = useCallback(() => {
    popupQueueRef.current = popupQueueRef.current.filter(
      (p) => !isGettingStartedStepProgressPopup(p)
    )
  }, [])

  const enqueuePopups = useCallback(
    (popups: FeedbackPopupInput[]) => {
      if (popups.length === 0) {
        gsDebug("enqueue skipped: no popups")
        return
      }

      const suppressed = shouldSuppressGettingStartedProgressUi()
      const toQueue: FeedbackPopupInput[] = []

      for (const popup of popups) {
        if (isGettingStartedStepProgressPopup(popup)) {
          if (suppressed) {
            toastRef.current.success(
              toastMessageForGettingStartedProgress(popup)
            )
            continue
          }
          toQueue.push(popup)
          continue
        }

        if (popup.title === ONBOARDING_COMPLETE_POPUP_TITLE && suppressed) {
          pendingCompletionPopupRef.current = popup
          completionPopupActiveRef.current = true
          gsDebug("deferred onboarding completion popup (tour active)")
          continue
        }

        toQueue.push(popup)
      }

      if (toQueue.length === 0) {
        gsDebug("enqueue skipped: all popups handled (toast/deferred)")
        return
      }

      gsDebug("enqueue popups", {
        count: toQueue.length,
        titles: toQueue.map((p) => p.title),
        queueBefore: popupQueueRef.current.length,
        suppressed,
      })
      popupQueueRef.current.push(...toQueue)
      gsDebug("queue length:", popupQueueRef.current.length)
      drainPopupQueue()
    },
    [drainPopupQueue]
  )

  const flushPendingCompletionAfterTour = useCallback(() => {
    if (shouldSuppressGettingStartedProgressUi()) return
    stripQueuedStepProgressPopups()
    const pending = pendingCompletionPopupRef.current
    if (!pending) return
    pendingCompletionPopupRef.current = null
    gsDebug("flushing deferred onboarding completion popup")
    enqueuePopups([pending])
  }, [enqueuePopups, stripQueuedStepProgressPopups])

  useEffect(() => {
    return subscribeTourOnboardingGate((gate) => {
      if (gate.inviteOpen || gate.tourActive) {
        stripQueuedStepProgressPopups()
        if (
          popupOpenRef.current &&
          activePopupTitleRef.current === GETTING_STARTED_PROGRESS_POPUP_TITLE
        ) {
          closePopupRef.current()
          popupOpenRef.current = false
          activePopupTitleRef.current = undefined
          requestAnimationFrame(() => drainPopupQueue())
        }
      }
    })
  }, [drainPopupQueue, stripQueuedStepProgressPopups])

  useEffect(() => {
    const onTourEnded = () => {
      flushPendingCompletionAfterTour()
    }
    window.addEventListener(TOUR_ONBOARDING_ENDED_EVENT, onTourEnded)
    return () => window.removeEventListener(TOUR_ONBOARDING_ENDED_EVENT, onTourEnded)
  }, [flushPendingCompletionAfterTour])

  const handlePopupClose = useCallback(() => {
    const closedTitle = activePopupTitleRef.current
    const isIntroPopup =
      introPopupActiveRef.current ||
      closedTitle === GETTING_STARTED_INTRO_POPUP_TITLE
    const isCompletionPopup =
      completionPopupActiveRef.current ||
      closedTitle === ONBOARDING_COMPLETE_POPUP_TITLE
    const userId = userIdRef.current

    gsDebug("modal close", {
      closedTitle,
      isIntroPopup,
      isCompletionPopup,
      userId: userId?.slice(0, 8),
    })

    closePopupRef.current()
    popupOpenRef.current = false
    activePopupTitleRef.current = undefined

    if (isIntroPopup && userId) {
      introPopupActiveRef.current = false
      void (async () => {
        const ok = await markGettingStartedIntroSeen(supabase, userId)
        gsDebug("intro dismiss persisted", { ok })
        if (ok) {
          setSignals((prev) => ({ ...prev, hasSeenGettingStartedIntro: true }))
          signalsRef.current = {
            ...signalsRef.current,
            hasSeenGettingStartedIntro: true,
          }
          if (signalsReadyRef.current) {
            writeCachedGettingStartedSignals(userId, signalsRef.current)
          }
        }
      })()
    }

    if (isCompletionPopup && userId) {
      completionPopupActiveRef.current = false
      void (async () => {
        const ok = await markOnboardingCompletePopupSeen(supabase, userId)
        gsDebug("completion popup dismiss persisted", { ok })
        if (ok) {
          setSignals((prev) => ({
            ...prev,
            hasSeenOnboardingCompletePopup: true,
          }))
          signalsRef.current = {
            ...signalsRef.current,
            hasSeenOnboardingCompletePopup: true,
          }
          if (signalsReadyRef.current) {
            writeCachedGettingStartedSignals(userId, signalsRef.current)
          }
        }
      })()
    }

    requestAnimationFrame(() => {
      drainPopupQueue()
    })
  }, [drainPopupQueue])

  const refreshChecklistSignals = useCallback(
    async (options?: RefreshOptions) => {
      const userId = userIdRef.current
      const fromUserAction = options?.fromUserAction === true

      if (!userId) {
        gsDebug("refresh skipped: no userId")
        setSignals(EMPTY_SIGNALS)
        signalsRef.current = EMPTY_SIGNALS
        setSignalsReady(false)
        signalsReadyRef.current = false
        return
      }

      // Coalesce concurrent baseline refreshes (StrictMode / overlapping schedules).
      if (!fromUserAction && refreshInFlightRef.current) {
        await refreshInFlightRef.current
        return
      }

      const run = (async () => {
      const generation = ++refreshGenerationRef.current
      const isBaselineFetch = !baselineResolvedRef.current
      const prevOnboardingCompleted = signalsRef.current.onboardingCompleted
      const preFetchSnapshot = computeRawProgress(signalsRef.current)

      gsDebug("refresh start", {
        generation,
        fromUserAction,
        isBaselineFetch,
        prevOnboardingCompleted,
        preFetchCompletedCount: preFetchSnapshot.completedCount,
        signalsReady: signalsReadyRef.current,
      })

      // After onboarding save, UserProfileProvider may still hold stale flags — read DB.
      const preloadedProfileSignals =
        !fromUserAction && profile != null
          ? {
              onboardingCompleted: profile.onboarding_completed === true,
              hasSeenGettingStartedIntro:
                profile.has_seen_getting_started_intro === true,
              hasSeenOnboardingCompletePopup:
                profile.has_seen_onboarding_complete_popup === true,
            }
          : undefined

      const next = await fetchGettingStartedChecklistSignals(
        supabase,
        userId,
        preloadedProfileSignals
      )
      if (generation !== refreshGenerationRef.current) {
        gsDebug("refresh discarded: stale generation", {
          generation,
          current: refreshGenerationRef.current,
        })
        return
      }

      const newRawProgress = computeRawProgress(next)

      gsDebug("refresh fetched", {
        generation,
        tradeCount: next.tradeCount,
        completedCount: newRawProgress.completedCount,
        hasSeenGettingStartedIntro: next.hasSeenGettingStartedIntro,
        hasSeenOnboardingCompletePopup: next.hasSeenOnboardingCompletePopup,
        onboardingCompleted: next.onboardingCompleted,
        completeIds: newRawProgress.items
          .filter((i) => i.complete)
          .map((i) => i.id),
      })

      auditLogSignalsResolved({
        userId,
        signalsReady: true,
        onboardingCompleted: next.onboardingCompleted,
        hasSeenGettingStartedIntro: next.hasSeenGettingStartedIntro,
        hasSeenOnboardingCompletePopup: next.hasSeenOnboardingCompletePopup,
        preloadedFromProfile: preloadedProfileSignals != null,
      })

      if (preloadedProfileSignals != null) {
        auditLogProfileLoaded({
          userId,
          onboarding_completed: profile?.onboarding_completed,
          has_seen_getting_started_intro: profile?.has_seen_getting_started_intro,
          has_seen_onboarding_complete_popup:
            profile?.has_seen_onboarding_complete_popup,
          profileLoading,
          profileLoaded: profile != null,
        })
      }

      setSignals(next)
      signalsRef.current = next
      setSignalsReady(true)
      signalsReadyRef.current = true
      writeCachedGettingStartedSignals(userId, next)

      const batch = isBaselineFetch
        ? fromUserAction
          ? resolveGettingStartedProgressPopups(
              preFetchSnapshot,
              newRawProgress,
              userId,
              next.hasSeenOnboardingCompletePopup
            )
          : resolveBaselineProgressPopups(
              newRawProgress,
              userId,
              next.hasSeenOnboardingCompletePopup
            )
        : resolveGettingStartedProgressPopups(
            preFetchSnapshot,
            newRawProgress,
            userId,
            next.hasSeenOnboardingCompletePopup
          )

      if (isBaselineFetch) {
        baselineResolvedRef.current = true
        gsDebug("baseline resolved", { fromUserAction })
      }

      const popups: FeedbackPopupInput[] = [...batch.stepPopups]
      if (batch.completionPopup) {
        completionPopupActiveRef.current = true
        popups.push(batch.completionPopup)
      }

      gsDebug("popup batch", {
        stepCount: batch.stepPopups.length,
        hasCompletion: Boolean(batch.completionPopup),
        hasSeenOnboardingCompletePopup: next.hasSeenOnboardingCompletePopup,
        enqueueCount: popups.length,
      })

      enqueuePopups(popups)
      })()

      if (!fromUserAction) {
        refreshInFlightRef.current = run
        try {
          await run
        } finally {
          if (refreshInFlightRef.current === run) {
            refreshInFlightRef.current = null
          }
        }
      } else {
        await run
      }
    },
    [enqueuePopups, profile, profileLoading]
  )

  useEffect(() => {
    return subscribeStripeReconciliationComplete(() => {
      if (!userIdRef.current) return
      void refreshChecklistSignals({ fromUserAction: true })
    })
  }, [refreshChecklistSignals])

  useEffect(() => {
    const nextUserId = user?.id ?? null

    if (nextUserId !== prevMountedUserIdRef.current) {
      pendingRefreshRef.current = false
      popupQueueRef.current = []
      popupOpenRef.current = false
      introPopupActiveRef.current = false
      completionPopupActiveRef.current = false
      baselineResolvedRef.current = false
      baselineKickScheduledRef.current = false
      prevMountedUserIdRef.current = nextUserId
      // Never carry one user's resolved signals over to another user.
      setSignals(EMPTY_SIGNALS)
      signalsRef.current = EMPTY_SIGNALS
      setSignalsReady(false)
      signalsReadyRef.current = false
      gsDebug("user changed, reset baseline", { userId: nextUserId })
    }

    if (!nextUserId) {
      setSignals(EMPTY_SIGNALS)
      signalsRef.current = EMPTY_SIGNALS
      setSignalsReady(false)
      signalsReadyRef.current = false
      baselineResolvedRef.current = false
      return
    }

    // Cache-first: restore the last resolved signals for this user from
    // sessionStorage so reloads never regress to the "nothing completed"
    // defaults (which flashes onboarding UI for completed users). The
    // deferred fetch below still runs and reconciles with the database.
    if (!signalsReadyRef.current) {
      const cached = readCachedGettingStartedSignals(nextUserId)
      if (cached) {
        setSignals(cached)
        signalsRef.current = cached
        setSignalsReady(true)
        signalsReadyRef.current = true
        gsDebug("signals hydrated from session cache", {
          userId: nextUserId,
          tradeCount: cached.tradeCount,
          onboardingCompleted: cached.onboardingCompleted,
        })
      }
    }

    if (profileLoading && !profile) return
    if (membershipReconciling) return

    let cancelled = false
    let unsubSession: (() => void) | undefined
    let unsubDashboard: (() => void) | undefined
    let bootstrapWaitTimeout: ReturnType<typeof setTimeout> | undefined
    const scheduleGen = ++scheduleGenerationRef.current

    const criticalBootstrapsReady = (uid: string) => {
      if (!isBackendV2Enabled("session")) return true
      if (readSessionBootstrapCache(uid) == null) return false
      if (
        isBackendV2Enabled("dashboard") &&
        readDashboardBootstrapCache(uid) == null
      ) {
        return false
      }
      return true
    }

    const kickDeferredFetch = () => {
      if (baselineKickScheduledRef.current || baselineResolvedRef.current) {
        return
      }
      baselineKickScheduledRef.current = true
      scheduleDeferredWork(() => {
        if (cancelled || scheduleGen !== scheduleGenerationRef.current) return
        void refreshChecklistSignals().then(() => {
          if (cancelled || scheduleGen !== scheduleGenerationRef.current) return
          if (pendingRefreshRef.current) {
            pendingRefreshRef.current = false
            void refreshChecklistSignals({ fromUserAction: true })
          }
        })
      }, 2500)
    }

    const tryScheduleAfterCriticalBootstrap = (uid: string) => {
      if (!criticalBootstrapsReady(uid)) return false
      unsubSession?.()
      unsubSession = undefined
      unsubDashboard?.()
      unsubDashboard = undefined
      if (bootstrapWaitTimeout != null) {
        clearTimeout(bootstrapWaitTimeout)
        bootstrapWaitTimeout = undefined
      }
      kickDeferredFetch()
      return true
    }

    // Wait for Session + Dashboard bootstrap before checklist RPC (no race with critical path).
    if (isBackendV2Enabled("session")) {
      if (tryScheduleAfterCriticalBootstrap(nextUserId)) {
        return () => {
          cancelled = true
          scheduleGenerationRef.current += 1
        }
      }

      const onBootstrapReady = () => {
        if (cancelled) return
        tryScheduleAfterCriticalBootstrap(nextUserId)
      }

      unsubSession = subscribeSessionBootstrapCache(onBootstrapReady)
      if (isBackendV2Enabled("dashboard")) {
        unsubDashboard = subscribeDashboardBootstrapCache(onBootstrapReady)
      }

      bootstrapWaitTimeout = setTimeout(() => {
        if (cancelled) return
        unsubSession?.()
        unsubSession = undefined
        unsubDashboard?.()
        unsubDashboard = undefined
        bootstrapWaitTimeout = undefined
        kickDeferredFetch()
      }, 3000)

      return () => {
        cancelled = true
        scheduleGenerationRef.current += 1
        unsubSession?.()
        unsubDashboard?.()
        if (bootstrapWaitTimeout != null) {
          clearTimeout(bootstrapWaitTimeout)
        }
      }
    }

    kickDeferredFetch()
    return () => {
      cancelled = true
      scheduleGenerationRef.current += 1
    }
  }, [
    user?.id,
    profileLoading,
    membershipReconciling,
    refreshChecklistSignals,
  ])

  useEffect(() => {
    return subscribeGettingStartedSignalsRefresh(
      (detail?: GettingStartedRefreshDetail) => {
        const fromUserAction = detail?.fromUserAction === true
        gsDebug("signals refresh event", { fromUserAction })
        if (!userIdRef.current) {
          pendingRefreshRef.current = true
          return
        }
        void refreshChecklistSignals({ fromUserAction })
      }
    )
  }, [refreshChecklistSignals])

  const progress = useMemo(() => {
    if (!user?.id) {
      return computeGettingStartedProgress({
        onboardingCompleted: false,
        tradeCount: 0,
        profilePostCount: 0,
        followCount: 0,
        hasEverJoinedOtherRoom: false,
        hasPublicTrade: false,
        hasCompletedDailyCheckIn: false,
      })
    }
    // Before the signals resolve (fetch or session-cache hydration) the
    // defaults would make the sticky reconciliation wipe valid local
    // milestones — merge read-only until real signals are in.
    return computeProgressFromSignals(signals, user.id, {
      readOnly: !signalsReady,
    })
  }, [user?.id, signals, signalsReady])

  const value = useMemo(
    () => ({
      signals,
      progress,
      signalsReady,
      refreshChecklistSignals,
    }),
    [signals, progress, signalsReady, refreshChecklistSignals]
  )

  useEffect(() => {
    gsDebug("modal open state", {
      isOpen: feedbackModalProps.isOpen,
      title: feedbackModalProps.title,
    })
  }, [
    feedbackModalProps.isOpen,
    feedbackModalProps.title,
    feedbackModalProps.message,
  ])

  return (
    <GettingStartedProgressContext.Provider value={value}>
      {children}
      {user?.id ? (
        <FeedbackModal
          {...feedbackModalProps}
          onClose={handlePopupClose}
          overlayClassName="z-[1200]"
        />
      ) : null}
    </GettingStartedProgressContext.Provider>
  )
}

export function useGettingStartedProgress() {
  const context = useContext(GettingStartedProgressContext)
  if (!context) {
    throw new Error(
      "useGettingStartedProgress must be used within GettingStartedProgressProvider"
    )
  }
  return context
}

