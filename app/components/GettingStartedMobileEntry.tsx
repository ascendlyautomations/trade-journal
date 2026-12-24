"use client"

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { usePathname } from "next/navigation"
import GettingStartedChecklist from "@/app/components/dashboard/GettingStartedChecklist"
import TraxsProForLifeCard from "@/app/components/dashboard/TraxsProForLifeCard"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useGettingStartedProgress } from "@/lib/GettingStartedProgressProvider"
import { shouldOfferGettingStartedChecklist } from "@/lib/gettingStartedChecklist"
import { shouldShowProForLifeCard } from "@/lib/earlyAccess"
import { useEarlyAccessChallengeProgress } from "@/lib/useEarlyAccessChallengeProgress"
import { auditLogNavbarDecision } from "@/lib/onboardingChecklistAudit"
import { useUserProfile } from "@/lib/useUserProfile"
import "@/app/components/gettingStartedNavBadge.css"
import "@/app/components/gettingStartedOnboardingPanel.css"
import {
  getTourOnboardingGateState,
  subscribeTourOnboardingGate,
  type TourOnboardingGateState,
} from "@/lib/contextualTour/tourOnboardingGate"

const FOUNDING_CHALLENGE_TASK_COUNT = 3
const PANEL_WIDTH_PX = 380
const PANEL_ID = "tt-getting-started-onboarding-panel"

type GettingStartedMobileEntryProps = {
  /**
   * `menu` — large item inside the mobile slide-out nav.
   * `header` — compact chip (legacy mobile header).
   * `desktop-nav` — compact chip between notifications and profile.
   */
  placement?: "header" | "menu" | "desktop-nav"
}

type PanelPosition = {
  top: number
  left: number
  width: number
}

export default function GettingStartedMobileEntry({
  placement = "header",
}: GettingStartedMobileEntryProps) {
  const pathname = usePathname()
  const { user, profile, refreshProfile } = useUserProfile()
  const {
    progress,
    signals,
    signalsReady,
    refreshChecklistSignals,
  } = useGettingStartedProgress()

  const foundingChallengeEligible =
    Boolean(user?.id) && shouldShowProForLifeCard(profile)
  const { progress: challengeProgress } = useEarlyAccessChallengeProgress(
    foundingChallengeEligible
  )
  const challengeCompletedCount = foundingChallengeEligible
    ? Math.min(
        challengeProgress?.completedCount ?? 0,
        FOUNDING_CHALLENGE_TASK_COUNT
      )
    : 0

  const [panelOpen, setPanelOpen] = useState(false)
  const [panelPosition, setPanelPosition] = useState<PanelPosition | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const tradeTaskComplete = progress.items.some(
    (item) => item.id === "trade" && item.complete
  )
  const hasFirstTrade = signals.tradeCount > 0 || tradeTaskComplete

  const combinedAllComplete =
    progress.allComplete &&
    (!foundingChallengeEligible ||
      challengeCompletedCount >= FOUNDING_CHALLENGE_TASK_COUNT)

  const canOffer =
    signalsReady &&
    shouldOfferGettingStartedChecklist(user?.id, {
      allComplete: combinedAllComplete,
      hasSeenOnboardingCompletePopup: signals.hasSeenOnboardingCompletePopup,
    })

  const visible = canOffer

  useEffect(() => {
    if (!user?.id) return
    const reason = !signalsReady
      ? "signals not ready"
      : combinedAllComplete
        ? "all tasks complete"
        : visible
          ? "show navbar onboarding"
          : "hidden"
    auditLogNavbarDecision({
      placement,
      visible,
      reason,
      signalsReady,
      tradeCount: signals.tradeCount,
      completedCount: progress.completedCount,
      totalCount: progress.totalCount,
      allComplete: progress.allComplete,
      hasSeenOnboardingCompletePopup: signals.hasSeenOnboardingCompletePopup,
      hasFirstTrade,
    })
  }, [
    user?.id,
    placement,
    visible,
    signalsReady,
    signals.tradeCount,
    signals.hasSeenOnboardingCompletePopup,
    progress.completedCount,
    progress.totalCount,
    progress.allComplete,
    combinedAllComplete,
    hasFirstTrade,
  ])

  const closePanel = useCallback(() => {
    setPanelOpen(false)
  }, [])

  const togglePanel = useCallback(() => {
    setPanelOpen((prev) => {
      if (prev) return false
      const gate = getTourOnboardingGateState()
      if (gate.inviteOpen || gate.tourActive) return false
      return true
    })
  }, [])

  const updatePanelPosition = useCallback(() => {
    const triggerEl = triggerRef.current
    if (!triggerEl) return
    const rect = triggerEl.getBoundingClientRect()
    const width = Math.min(PANEL_WIDTH_PX, window.innerWidth - 16)
    const gap = 6
    const top = rect.bottom + gap
    const left = Math.max(
      8,
      Math.min(rect.right - width, window.innerWidth - width - 8)
    )
    setPanelPosition({ top, left, width })
    document.documentElement.style.setProperty(
      "--tt-getting-started-panel-top",
      `${top}px`
    )
  }, [])

  useEffect(() => {
    closePanel()
  }, [pathname, closePanel])

  useLayoutEffect(() => {
    if (!panelOpen) {
      setPanelPosition(null)
      return
    }
    updatePanelPosition()
    window.addEventListener("resize", updatePanelPosition)
    window.addEventListener("scroll", updatePanelPosition, true)
    return () => {
      window.removeEventListener("resize", updatePanelPosition)
      window.removeEventListener("scroll", updatePanelPosition, true)
    }
  }, [panelOpen, updatePanelPosition])

  useEffect(() => {
    if (!panelOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closePanel()
    }
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node
      if (rootRef.current?.contains(target)) return
      const panel = document.getElementById(PANEL_ID)
      if (panel?.contains(target)) return
      closePanel()
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("mousedown", onDocClick)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onDocClick)
    }
  }, [panelOpen, closePanel])

  useEffect(() => {
    function maybeClose(state: TourOnboardingGateState) {
      if (state.inviteOpen || state.tourActive) {
        setPanelOpen(false)
      }
    }
    return subscribeTourOnboardingGate(maybeClose)
  }, [])

  if (!visible || !user?.id) return null

  const completedCount =
    progress.completedCount + challengeCompletedCount
  const totalCount =
    progress.totalCount +
    (foundingChallengeEligible ? FOUNDING_CHALLENGE_TASK_COUNT : 0)
  const buttonTitle = foundingChallengeEligible
    ? "Getting Started"
    : placement === "desktop-nav"
      ? "Onboarding"
      : "Complete Onboarding"
  const panelTitle = foundingChallengeEligible
    ? "Getting Started"
    : "Complete Onboarding"
  const countLabel = `(${completedCount}/${totalCount})`
  const ariaLabel = `${panelTitle}, ${completedCount} of ${totalCount} tasks done`
  const ariaExpanded = panelOpen

  const openButton =
    placement === "menu" ? (
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePanel}
        data-tt-tour-target="dashboardGettingStarted"
        aria-expanded={ariaExpanded}
        aria-controls={PANEL_ID}
        className="tt-getting-started-nav-badge tt-getting-started-nav-badge--menu w-full rounded-lg px-3 py-2 text-left text-sm font-medium"
        aria-label={ariaLabel}
      >
        {buttonTitle}
        <span className="tt-getting-started-nav-badge__count ml-1 tabular-nums">
          {countLabel}
        </span>
      </button>
    ) : placement === "desktop-nav" ? (
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePanel}
        aria-expanded={ariaExpanded}
        aria-controls={PANEL_ID}
        className="tt-getting-started-nav-badge hidden shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold md:inline-flex"
        aria-label={ariaLabel}
      >
        {buttonTitle}
        <span className="tt-getting-started-nav-badge__count ml-1 tabular-nums">
          {countLabel}
        </span>
      </button>
    ) : (
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePanel}
        data-tt-tour-target="dashboardGettingStarted"
        aria-expanded={ariaExpanded}
        aria-controls={PANEL_ID}
        className="tt-getting-started-nav-badge md:hidden shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
        aria-label={ariaLabel}
      >
        {buttonTitle}
        <span className="tt-getting-started-nav-badge__count ml-1 tabular-nums">
          {countLabel}
        </span>
      </button>
    )

  const panel =
    panelOpen && panelPosition && typeof document !== "undefined"
      ? createPortal(
          <div
            id={PANEL_ID}
            role="dialog"
            aria-modal="false"
            aria-label={`${panelTitle} checklist`}
            className="tt-getting-started-onboarding-panel fixed z-[10065] overflow-hidden rounded-lg"
            style={{
              top: panelPosition.top,
              left: panelPosition.left,
              width: panelPosition.width,
            }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[color:var(--tt-border)] px-4 py-2.5">
              <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">
                {panelTitle}
              </h2>
              <ModalCloseButton onClick={closePanel} />
            </div>
            <div className="tt-getting-started-onboarding-panel__scroll px-4 py-3 pb-[max(0.75rem,var(--safe-area-bottom))]">
              <GettingStartedChecklist
                progress={progress}
                userId={user.id}
                profileId={user.id}
                firstPrivateTradeId={signals.firstPrivateTradeId}
                onChecklistRefresh={() => void refreshChecklistSignals()}
                alwaysExpanded
                embedded
                variant="dropdown"
              />
              {foundingChallengeEligible ? (
                <div className="mt-5 border-t border-[color:var(--tt-border)] pt-4">
                  <TraxsProForLifeCard
                    referralCode={profile?.referral_code}
                    onAwarded={refreshProfile}
                  />
                </div>
              ) : null}
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <>
      <TriggerRoot ref={rootRef}>{openButton}</TriggerRoot>
      {panel}
    </>
  )
}

const TriggerRoot = forwardRef<
  HTMLDivElement,
  { children: ReactNode }
>(function GettingStartedTriggerRoot({ children }, ref) {
  return (
    <div ref={ref} className="inline-flex">
      {children}
    </div>
  )
})