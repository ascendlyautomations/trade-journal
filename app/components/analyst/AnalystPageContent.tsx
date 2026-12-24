"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { useProGate } from "@/lib/useProGate"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useCachedTrades } from "@/lib/useAppDataCache"
import { getCachedTrades, upsertTradeInCache } from "@/lib/appDataCache"
import { useAnalystTradeCatalog } from "@/lib/trades/useAnalystTradeCatalog"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { SkeletonAnalystPanel } from "@/app/components/ui/skeletons"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { tradeScreenshotPublicUrl } from "@/lib/storagePublicUrl"
import { createAnalyzeProgressController } from "@/lib/analyzeTradeProgress"
import AnalyzeTradeProgressModal from "./AnalyzeTradeProgressModal"
import AnalystTradeList from "./AnalystTradeList"
import AnalystWorkspace from "./AnalystWorkspace"
import AnalystMobileAnalysisSheet from "./AnalystMobileAnalysisSheet"
import type { AnalystChatMessage } from "./AnalystMessageThread"
import { type AnalystTradeRow } from "@/lib/analyst/analystDisplay"
import {
  analyzeTradeErrorMessage,
  analyzeTradeRequiresProUpgrade,
  parseAnalyzeTradeResponse,
} from "@/lib/analyst/analystApi"
import { createAnalystTradeRequestGuard } from "@/lib/analyst/analystRequestGuard"
import {
  loadTradeAnalysisHistory,
  patchTradeAnalysisHistoryCache,
} from "@/lib/analyst/tradeAnalysisHistoryCache"
import { reconcileAnalystPersistence } from "@/lib/analyst/analystCoachPersist"

const MOBILE_ANALYST_MQ = "(max-width: 1023px)"

function isMobileAnalystViewport() {
  if (typeof window === "undefined") return false
  return window.matchMedia(MOBILE_ANALYST_MQ).matches
}

export default function AnalystPageContent() {
  const { user, profile, loading: profileLoading } = useUserProfile()
  const {
    verifiedTraxPro,
    restrictsPremiumFeatures,
    showsEntitlementVerification,
    shouldGateFeature,
    presentFeature,
    entitlementStatus,
    refreshEntitlement,
    access,
  } = useProGate(profile)
  const canUseAnalyst = verifiedTraxPro
  const analystCatalogV2 =
    isBackendV2Enabled("tradesList") &&
    isBackendV2Enabled("tradeJournalSummaryV2")
  const {
    trades: catalogV2Trades,
    loading: catalogV2Loading,
    hasMore: catalogV2HasMore,
    loadMore: catalogV2LoadMore,
    loadingMore: catalogV2LoadingMore,
  } = useAnalystTradeCatalog(user?.id)
  const { trades: legacyTrades, loading: legacyTradesLoading } = useCachedTrades(
    user?.id,
    { fullHistory: !analystCatalogV2 }
  )
  const trades = analystCatalogV2 ? catalogV2Trades : legacyTrades
  const tradesLoading = analystCatalogV2 ? catalogV2Loading : legacyTradesLoading
  const pageReady =
    (!profileLoading || profile != null) &&
    !(tradesLoading && trades.length === 0 && getCachedTrades(user?.id) == null)

  const [selectedTrade, setSelectedTrade] = useState<AnalystTradeRow | null>(null)
  const [messages, setMessages] = useState<AnalystChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [analysisInProgress, setAnalysisInProgress] = useState(false)
  const [progressOpen, setProgressOpen] = useState(false)
  const [progressPercent, setProgressPercent] = useState(0)
  const [progressLabel, setProgressLabel] = useState("Preparing analysis...")
  const analysisRunningRef = useRef(false)
  const requestGuardRef = useRef(createAnalystTradeRequestGuard())
  const coachConversationIdRef = useRef<string | null>(null)
  const [tradePanelExpanded, setTradePanelExpanded] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [mobileAnalysisOpen, setMobileAnalysisOpen] = useState(false)
  const searchParams = useSearchParams()

  const tradeRows = useMemo(() => trades as AnalystTradeRow[], [trades])

  function tradeScreenshotUrl(trade: AnalystTradeRow | null) {
    if (!trade) return null
    return tradeScreenshotPublicUrl(trade.image_url)
  }

  const selectTradeForReview = useCallback(
    (trade: AnalystTradeRow) => {
      if (!canUseAnalyst || !user?.id) return
      const tradeId = String(trade.id)
      const generation = requestGuardRef.current.beginTrade(tradeId)
      coachConversationIdRef.current = null
      setSelectedTrade(trade)
      setInput("")
      setMessages([])
      setTradePanelExpanded(false)
      setHistoryLoading(true)
      if (isMobileAnalystViewport()) {
        setMobileAnalysisOpen(true)
      }

      void loadTradeAnalysisHistory({
        userId: user.id,
        tradeId,
        aiFeedback: trade.ai_feedback,
      })
        .then((history) => {
          if (!requestGuardRef.current.isCurrent(tradeId, generation)) return
          coachConversationIdRef.current = history.conversationId
          setMessages(history.messages)
        })
        .finally(() => {
          if (requestGuardRef.current.isCurrent(tradeId, generation)) {
            setHistoryLoading(false)
          }
        })
    },
    [canUseAnalyst, user?.id]
  )

  const closeMobileAnalysis = useCallback(() => {
    setMobileAnalysisOpen(false)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_ANALYST_MQ)
    function onViewportChange() {
      if (!mq.matches) setMobileAnalysisOpen(false)
    }
    mq.addEventListener("change", onViewportChange)
    return () => mq.removeEventListener("change", onViewportChange)
  }, [])

  useEffect(() => {
    if (!pageReady || tradeRows.length === 0) return
    const tradeId = searchParams.get("trade")?.trim()
    if (!tradeId) return
    const trade = tradeRows.find((t) => String(t.id) === tradeId)
    if (trade && String(selectedTrade?.id) !== tradeId) {
      selectTradeForReview(trade)
    }
  }, [pageReady, tradeRows, searchParams, selectedTrade?.id, selectTradeForReview])

  async function runTradeAnalysis() {
    if (!selectedTrade || !canUseAnalyst) return
    if (selectedTrade.ai_feedback) return
    if (analysisRunningRef.current || analysisInProgress || loading) return
    if (isExploreWriteBlocked()) {
      requestDemoSignup("ai")
      return
    }

    const trade = selectedTrade
    const tradeId = String(trade.id)
    const generation = requestGuardRef.current.beginTrade(tradeId)
    const hasScreenshot = Boolean(tradeScreenshotUrl(trade))
    analysisRunningRef.current = true
    setAnalysisInProgress(true)
    setTradePanelExpanded(false)
    setProgressPercent(0)
    setProgressLabel("Preparing analysis...")
    setProgressOpen(true)

    const controller = createAnalyzeProgressController(
      hasScreenshot,
      (percent, label) => {
        if (requestGuardRef.current.isCurrent(tradeId, generation)) {
          setProgressPercent(percent)
          setProgressLabel(label)
        }
      }
    )
    controller.start()

    const {
      data: { session },
    } = await supabase.auth.getSession()

    try {
      const res = await fetch("/api/analyze-trade", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          trade,
          messages: [],
        }),
      })

      if (!requestGuardRef.current.isCurrent(tradeId, generation)) return

      const { ok, data } = await parseAnalyzeTradeResponse(res)

      if (analyzeTradeRequiresProUpgrade(res, data)) {
        presentFeature("ai_analyst")
        return
      }

      if (!ok || !data?.reply) {
        const errorMessage = analyzeTradeErrorMessage(
          data,
          "We couldn't complete the analysis. Please try again."
        )
        setMessages([{ role: "assistant", content: errorMessage }])
        return
      }

      const reply = data.reply
      const thread: AnalystChatMessage[] = [
        { role: "assistant", content: reply },
      ]
      setMessages(thread)
      if (user?.id) {
        upsertTradeInCache(user.id, { ...trade, ai_feedback: reply })
        const conversationId = await reconcileAnalystPersistence({
          tradeId,
          conversationId: coachConversationIdRef.current,
          thread: [],
          assistantReply: reply,
        })
        if (conversationId) coachConversationIdRef.current = conversationId
        patchTradeAnalysisHistoryCache({
          userId: user.id,
          tradeId,
          conversationId: coachConversationIdRef.current,
          messages: thread,
          aiFeedback: reply,
        })
      }
      setSelectedTrade((s) =>
        s && String(s.id) === tradeId ? { ...s, ai_feedback: reply } : s
      )
    } finally {
      controller.markApiComplete()
      await controller.waitForCompletion()
      controller.stop()
      if (requestGuardRef.current.isCurrent(tradeId, generation)) {
        setProgressOpen(false)
        setAnalysisInProgress(false)
        analysisRunningRef.current = false
      }
    }
  }

  async function sendMessage(textOverride?: string) {
    const draft = (textOverride ?? input).trim()
    if (!draft || !selectedTrade) return
    if (access === "free" && shouldGateFeature(true)) {
      presentFeature("ai_analyst")
      return
    }
    if (isExploreWriteBlocked()) {
      requestDemoSignup("ai")
      return
    }
    if (loading) return

    const trade = selectedTrade
    const tradeId = String(trade.id)
    const generation = requestGuardRef.current.beginTrade(tradeId)
    const priorMessages = messages
    const userId = crypto.randomUUID()
    const newMessages: AnalystChatMessage[] = [
      ...priorMessages,
      { role: "user", content: draft, id: userId },
    ]

    setMessages(newMessages)
    if (!textOverride) setInput("")
    setTradePanelExpanded(false)
    setLoading(true)

    const {
      data: { session },
    } = await supabase.auth.getSession()

    const res = await fetch("/api/analyze-trade", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token}`,
      },
      body: JSON.stringify({
        trade: selectedTrade,
        messages: newMessages,
      }),
    })

    if (!requestGuardRef.current.isCurrent(tradeId, generation)) {
      setLoading(false)
      return
    }

    const { ok, data } = await parseAnalyzeTradeResponse(res)

    if (analyzeTradeRequiresProUpgrade(res, data)) {
      setMessages(priorMessages)
      setLoading(false)
      presentFeature("ai_analyst")
      return
    }

    if (!ok || !data?.reply) {
      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: analyzeTradeErrorMessage(
            data,
            "We couldn't complete the analysis. Please try again."
          ),
        },
      ])
      setLoading(false)
      return
    }

    const fullThread: AnalystChatMessage[] = [
      ...newMessages,
      {
        role: "assistant",
        content: data.reply,
        id: crypto.randomUUID(),
      },
    ]
    setMessages(fullThread)
    if (user?.id) {
      upsertTradeInCache(user.id, {
        ...trade,
        ai_feedback: data.reply,
      })
    }
    setSelectedTrade((s) =>
      s && String(s.id) === tradeId ? { ...s, ai_feedback: data.reply } : s
    )
    if (user?.id) {
      const conversationId = await reconcileAnalystPersistence({
        tradeId,
        conversationId: coachConversationIdRef.current,
        thread: newMessages,
        assistantReply: data.reply,
      })
      if (conversationId) coachConversationIdRef.current = conversationId
      patchTradeAnalysisHistoryCache({
        userId: user.id,
        tradeId,
        conversationId: coachConversationIdRef.current,
        messages: fullThread,
        aiFeedback: data.reply,
      })
    }
    setLoading(false)
  }

  const screenshotUrl = tradeScreenshotUrl(selectedTrade)

  const workspaceProps = {
    selectedTrade,
    tradePanelExpanded,
    setTradePanelExpanded,
    messages,
    loading,
    historyLoading,
    analysisInProgress,
    input,
    setInput,
    onRunAnalysis: () => void runTradeAnalysis(),
    onSendMessage: (text?: string) => void sendMessage(text),
    screenshotUrl,
  }

  return (
    <>
      <AnalyzeTradeProgressModal
        open={progressOpen}
        percent={progressPercent}
        status={progressLabel}
      />

      <main
        data-tt-analyst-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={`tt-analyst-v2-page tt-analyst-v2-page--workspace tt-analyst ${AUTH_PAGE_CONTAINER_CLASS} flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:min-h-0`}
      >
        {!pageReady ? (
          <SkeletonAnalystPanel count={4} />
        ) : showsEntitlementVerification ? (
          <EntitlementStatusNotice
            status={entitlementStatus}
            onRetry={() => void refreshEntitlement()}
            className="mx-auto w-full max-w-lg"
          />
        ) : !canUseAnalyst ? (
          <TraxProFeaturePreviewCard
            variant="page"
            title="AI Analyst"
            message="Ask trade-by-trade questions, surface mistakes, and get structured feedback from your journal—powered by AI on TraxPro."
            feature="ai_analyst"
            showPreview={false}
            testId="analyst.upgrade"
          />
        ) : (
          <>
            <div className="tt-analyst-v2-workspace tt-analyst-v2-workspace--fill">
              <aside className="tt-analyst-v2-panel tt-analyst-v2-sidebar hidden lg:flex">
                <div className="tt-analyst-v2-sidebar-head tt-analyst-v2-sidebar-head--compact">
                  <div className="tt-analyst-v2-sidebar-head-row">
                    <p className="tt-analyst-v2-sidebar-kicker">Your trades</p>
                    <span className="tt-analyst-v2-sidebar-head-divider" aria-hidden />
                    <p className="tt-analyst-v2-sidebar-head-meta">
                      <span className="tabular-nums">{tradeRows.length}</span> in journal
                    </p>
                  </div>
                </div>
                <div className="tt-analyst-v2-sidebar-scroll">
                  <AnalystTradeList
                    trades={tradeRows}
                    selectedTradeId={selectedTrade?.id ?? null}
                    onSelect={selectTradeForReview}
                  />
                  {analystCatalogV2 && catalogV2HasMore ? (
                    <button
                      type="button"
                      className="tt-analyst-v2-btn-primary mt-3 w-full"
                      disabled={catalogV2LoadingMore}
                      onClick={() => void catalogV2LoadMore()}
                    >
                      {catalogV2LoadingMore ? "Loading…" : "Load more trades"}
                    </button>
                  ) : null}
                </div>
              </aside>

              <div className="tt-analyst-v2-panel tt-analyst-v2-mobile-trade-picker flex min-h-0 flex-1 flex-col overflow-hidden lg:hidden">
                <div className="tt-analyst-v2-sidebar-head shrink-0">
                  <p className="tt-analyst-v2-sidebar-kicker">Select a trade</p>
                  <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                    {tradeRows.length} in journal — tap to open AI review
                  </p>
                </div>
                <div className="tt-analyst-v2-sidebar-scroll min-h-0 flex-1">
                  <AnalystTradeList
                    trades={tradeRows}
                    selectedTradeId={selectedTrade?.id ?? null}
                    onSelect={selectTradeForReview}
                  />
                  {analystCatalogV2 && catalogV2HasMore ? (
                    <button
                      type="button"
                      className="tt-analyst-v2-btn-primary mt-3 w-full"
                      disabled={catalogV2LoadingMore}
                      onClick={() => void catalogV2LoadMore()}
                    >
                      {catalogV2LoadingMore ? "Loading…" : "Load more trades"}
                    </button>
                  ) : null}
                </div>
              </div>

              <section className="tt-analyst-v2-panel tt-analyst-v2-main hidden lg:flex">
                <AnalystWorkspace {...workspaceProps} />
              </section>
            </div>
          </>
        )}
      </main>

      {selectedTrade && canUseAnalyst && pageReady ? (
        <AnalystMobileAnalysisSheet
          open={mobileAnalysisOpen}
          onClose={closeMobileAnalysis}
          selectedTrade={selectedTrade}
          tradePanelExpanded={workspaceProps.tradePanelExpanded}
          setTradePanelExpanded={workspaceProps.setTradePanelExpanded}
          messages={workspaceProps.messages}
          loading={workspaceProps.loading}
          historyLoading={workspaceProps.historyLoading}
          analysisInProgress={workspaceProps.analysisInProgress}
          input={workspaceProps.input}
          setInput={workspaceProps.setInput}
          onRunAnalysis={workspaceProps.onRunAnalysis}
          onSendMessage={workspaceProps.onSendMessage}
          screenshotUrl={workspaceProps.screenshotUrl}
        />
      ) : null}
    </>
  )
}