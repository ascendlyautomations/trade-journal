"use client"

import { normalizeAIGeneratedText } from "@/lib/normalizeAIGeneratedText"

import Link from "next/link"
import { dashV2LinkAction } from "@/app/components/dashboard/v2/dashboardV2Styles"
import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import {
  PSYCHOLOGY_JOURNAL_EMPTY_DASHBOARD_TRADES,
  usePsychologyJournalInputs,
} from "@/lib/psychology/usePsychologyJournalInputs"
import { buildDashboardPsychologyStats } from "@/lib/psychology/dashboardStats"
import { focusPsychologySection } from "@/lib/psychology/psychologySessionStore"
import { psychologySectionIdForCategory } from "@/lib/psychology/sectionId"
import { hydratePsychologySession } from "@/lib/psychology/hydratePsychologySession"
import { setPsychologyAnalyticsScope } from "@/lib/psychology/psychologySessionStore"
import { createPsychologyAnalyticsScope } from "@/lib/psychology/psychologyScope"
import { hasMatchedPsychologyData } from "@/lib/psychology/dailyPsychologyInsights"
import { buildDashboardTraxsProPsychologyPreview } from "@/lib/psychology/psychologyAnalyticsPreviewSupport"
import {
  displayCheckInDayCountForGate,
  displayTradeCountForGate,
  PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT,
} from "@/lib/psychology/unlockProgress"
import type { PsychologyInsightCard } from "@/lib/psychology/reports/types"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { insightToneCssVar } from "./DashboardInsightUi"
import { Brain } from "lucide-react"
import type { CSSProperties } from "react"
import type { DashboardTradeRow } from "./dashboardTypes"

const INSIGHT_PREVIEW_COUNT = 2

type DashboardPsychologyInsightsProps = {
  userId: string
  trades: DashboardTradeRow[]
  /** False while Dashboard trades have not been hydrated — avoids a 0/5 flash. */
  tradesReady?: boolean
  /** Matches dashboard filters — keeps analytics scope aligned with this widget. */
  scopeLabel?: string
  /** TraxsPro dashboard preview — synthetic check-ins/cards only (no Supabase, no AI). */
  samplePreview?: boolean
}

/** One instance is portaled into the slot for the active dashboard layout. */
export const PSYCHOLOGY_INSIGHTS_SLOT_ID = {
  desktop: "tt-dash-psych-slot-desktop",
  tablet: "tt-dash-psych-slot-tablet",
  mobile: "tt-dash-psych-slot-mobile",
} as const

export function DashboardPsychologyInsightsSlot({
  slot,
}: {
  slot: keyof typeof PSYCHOLOGY_INSIGHTS_SLOT_ID
}) {
  return <div id={PSYCHOLOGY_INSIGHTS_SLOT_ID[slot]} className="tt-dash-psych-slot" />
}

export function DashboardPsychologyInsightsPlacement({
  children,
  placementKey,
}: {
  children: ReactNode
  placementKey: string
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const [ready, setReady] = useState(false)

  const resolveSlot = useCallback((): HTMLElement | null => {
    const desktop = window.matchMedia("(min-width: 768px)")
    const tablet = window.matchMedia("(min-width: 768px) and (max-width: 1199px)")
    const id = desktop.matches
      ? PSYCHOLOGY_INSIGHTS_SLOT_ID.desktop
      : tablet.matches
        ? PSYCHOLOGY_INSIGHTS_SLOT_ID.tablet
        : PSYCHOLOGY_INSIGHTS_SLOT_ID.mobile
    return document.getElementById(id)
  }, [])

  useLayoutEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)")
    const tablet = window.matchMedia("(min-width: 768px) and (max-width: 1199px)")

    const pick = () => {
      setTarget(resolveSlot())
      setReady(true)
    }

    pick()
    desktop.addEventListener("change", pick)
    tablet.addEventListener("change", pick)
    return () => {
      desktop.removeEventListener("change", pick)
      tablet.removeEventListener("change", pick)
    }
  }, [placementKey, resolveSlot])

  useEffect(() => {
    if (target) return
    let cancelled = false
    let attempts = 0
    const maxAttempts = 180

    const tick = () => {
      if (cancelled) return
      const node = resolveSlot()
      if (node) {
        setTarget(node)
        return
      }
      attempts += 1
      if (attempts < maxAttempts) {
        requestAnimationFrame(tick)
      }
    }

    requestAnimationFrame(tick)
    return () => {
      cancelled = true
    }
  }, [target, placementKey, resolveSlot])

  if (!ready) return null
  if (target) return createPortal(children, target)
  return (
    <div className="tt-dash-psych-fallback mt-2 max-lg:hidden lg:mt-3">
      {children}
    </div>
  )
}

export function DashboardPsychologyInsightsSkeleton() {
  return (
    <div
      className="tt-dash-psych-metric h-24 animate-pulse rounded-xl border border-white/10 bg-white/5"
      aria-hidden
    />
  )
}

function PsychologyUpgradeSection() {
  return (
    <TraxProFeaturePreviewCard
      title="TraxPro psychology analytics"
      message="Advanced psychology analytics and coaching are included with TraxPro."
      feature="premium_analytics"
      testId="dashboard.psychology.upgrade.traxpro"
    />
  )
}

function PsychologyInsightCardRow({
  card,
  onSelect,
}: {
  card: PsychologyInsightCard
  onSelect: () => void
}) {
  const accent = insightToneCssVar("neutral")
  return (
    <button
      type="button"
      onClick={onSelect}
      className="tt-dash-insight-row w-full text-left"
      data-testid={`dashboard.psychologyInsight.${card.id}`}
      style={{ "--tt-dash-insight-accent": accent } as CSSProperties}
    >
      <span className="tt-dash-insight-row-icon" aria-hidden>
        <Brain className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="tt-dash-insight-row-title block">
          {normalizeAIGeneratedText(card.headline)}
        </span>
        <span className="tt-dash-insight-row-body mt-0.5 block">
          {normalizeAIGeneratedText(card.detail)}
        </span>
        <span className="tt-dash-insight-row-metric mt-1 block">
          {card.sectionTitle}
        </span>
      </span>
    </button>
  )
}

export default function DashboardPsychologyInsights({
  userId,
  trades,
  tradesReady = true,
  scopeLabel = "Dashboard filters",
  samplePreview = false,
}: DashboardPsychologyInsightsProps) {
  const router = useRouter()
  const { profile } = useUserProfile()
  const { proFeatureUnlocked } = useProGate(profile)
  const previewPresentation = useMemo(
    () => (samplePreview ? buildDashboardTraxsProPsychologyPreview() : null),
    [samplePreview]
  )
  const { checkIns, ready, loadError, refresh } = usePsychologyJournalInputs(
    samplePreview ? null : userId,
    PSYCHOLOGY_JOURNAL_EMPTY_DASHBOARD_TRADES
  )
  const [reportReady, setReportReady] = useState(true)
  const [cards, setCards] = useState<PsychologyInsightCard[]>([])

  const resolvedCheckIns = samplePreview ? (previewPresentation?.checkIns ?? []) : checkIns
  const showsPremiumPsychology = proFeatureUnlocked || samplePreview

  const stats = useMemo(() => {
    if (samplePreview && previewPresentation) {
      const matched = buildDashboardPsychologyStats(trades, previewPresentation.checkIns)
      return { ...matched, unlock: previewPresentation.unlockProgress }
    }
    return buildDashboardPsychologyStats(trades, checkIns)
  }, [checkIns, previewPresentation, samplePreview, trades])

  const tradeRecords = useMemo(
    () => trades as ReadonlyArray<Record<string, unknown>>,
    [trades]
  )

  useEffect(() => {
    if (samplePreview && previewPresentation) {
      setCards(previewPresentation.report.dashboardCards)
      setReportReady(true)
      return
    }
    if (!ready || !tradesReady || !proFeatureUnlocked) {
      return
    }
    let cancelled = false
    void (async () => {
      try {
        setPsychologyAnalyticsScope(
          createPsychologyAnalyticsScope(userId, scopeLabel, tradeRecords)
        )
        const snapshot = await hydratePsychologySession(userId, tradeRecords, {
          scopeLabel,
        })
        if (cancelled) return
        setCards(snapshot.report?.dashboardCards ?? [])
      } catch {
        if (!cancelled) {
          setCards([])
        }
      } finally {
        if (!cancelled) setReportReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [
    checkIns,
    previewPresentation,
    ready,
    proFeatureUnlocked,
    samplePreview,
    scopeLabel,
    tradeRecords,
    tradesReady,
    userId,
  ])

  const displayCards = samplePreview
    ? (previewPresentation?.report.dashboardCards ?? [])
    : cards

  const hasMatched = useMemo(
    () => hasMatchedPsychologyData(trades, resolvedCheckIns),
    [resolvedCheckIns, trades]
  )

  if ((!samplePreview && !ready) || !tradesReady) {
    return <DashboardPsychologyInsightsSkeleton />
  }

  const { unlock } = stats

  function openAnalytics(highlightSection: string | null) {
    if (!samplePreview) {
      setPsychologyAnalyticsScope(
        createPsychologyAnalyticsScope(userId, scopeLabel, tradeRecords)
      )
    }
    focusPsychologySection(highlightSection)
    const query = highlightSection
      ? `?section=${encodeURIComponent(highlightSection)}`
      : ""
    router.push(`/psychology/analytics${query}`)
  }

  return (
    <section
      className="tt-dash-psych tt-dash-insight-panel"
      data-testid="dashboard.psychologyInsights"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="tt-dash-insight-panel-title">Psychology Insights</h3>
          <p className="mt-0.5 text-xs leading-snug text-[color:var(--tt-text-secondary)]">
            Patterns from your trades and daily check-ins
          </p>
        </div>
        {showsPremiumPsychology ? (
          <Link
            href="/psychology/analytics"
            className={`shrink-0 ${dashV2LinkAction}`}
            data-testid="dashboard.psychologyInsights.seeAll"
            onClick={() => {
              if (samplePreview) return
              setPsychologyAnalyticsScope(
                createPsychologyAnalyticsScope(userId, scopeLabel, tradeRecords)
              )
            }}
          >
            See all
          </Link>
        ) : null}
      </div>

      <div className="tt-dash-insight-panel-body">
        {loadError && !samplePreview && checkIns.length === 0 ? (
          <p className="text-xs text-[color:var(--tt-negative)]">
            {loadError}{" "}
            <button type="button" className="underline" onClick={() => void refresh()}>
              Retry
            </button>
          </p>
        ) : !showsPremiumPsychology ? (
          <PsychologyUpgradeSection />
        ) : !reportReady ? (
          <DashboardPsychologyInsightsSkeleton />
        ) : displayCards.length === 0 ? (
          <div data-testid="dashboard.psychologyInsights.empty">
            <p className="tt-dash-insight-row-title">No matched days yet</p>
            <p className="tt-dash-insight-empty tt-dash-insight-empty--compact">
              Log a daily check-in on the same Eastern trading day as a journal trade in
              this filter to unlock sleep, mood, and performance comparisons.
            </p>
            {!hasMatched && trades.length > 0 && checkIns.length > 0 ? (
              <p className="tt-dash-insight-empty tt-dash-insight-empty--compact">
                You have trades and check-ins, but none share the same trading day yet.
              </p>
            ) : null}
          </div>
        ) : (
          <>
            {unlock.tradingDayCheckInCount < PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT ||
            unlock.tradeCount < PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT ? (
              <p
                className="text-[10px] tabular-nums text-[color:var(--tt-text-muted)]"
                data-testid="dashboard.psychologyInsights.progress"
              >
                Full analytics depth: check-in days{" "}
                {displayCheckInDayCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
                {" · "}
                trades {displayTradeCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
              </p>
            ) : null}
            <PsychologyInsightCardList
              cards={displayCards}
              onOpenAnalytics={openAnalytics}
            />
          </>
        )}
      </div>
    </section>
  )
}

function PsychologyInsightCardList({
  cards,
  onOpenAnalytics,
}: {
  cards: PsychologyInsightCard[]
  onOpenAnalytics: (sectionId: string | null) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const visible =
    cards.length > INSIGHT_PREVIEW_COUNT && !expanded
      ? cards.slice(0, INSIGHT_PREVIEW_COUNT)
      : cards
  const canExpand = cards.length > INSIGHT_PREVIEW_COUNT

  return (
    <div className="space-y-2">
      {visible.map((card) => (
        <PsychologyInsightCardRow
          key={card.id}
          card={card}
          onSelect={() =>
            onOpenAnalytics(psychologySectionIdForCategory(card.category))
          }
        />
      ))}
      {canExpand ? (
        <button
          type="button"
          className={`w-full py-1 ${dashV2LinkAction}`}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded
            ? "Show fewer insights"
            : `Show ${cards.length - INSIGHT_PREVIEW_COUNT} more insights`}
        </button>
      ) : null}
    </div>
  )
}
