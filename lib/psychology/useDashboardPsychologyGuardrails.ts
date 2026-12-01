"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { loadTradingPreferenceBundle } from "@/lib/analytics/tradingPreferencesStore"
import { supabase } from "@/lib/supabaseClient"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import { todayCheckInDateKey } from "@/lib/dailyCheckIn/dateKey"
import { useTodayDailyCheckIn } from "@/lib/dailyCheckIn/useTodayDailyCheckIn"
import { loadPsychologyJournalInputs } from "./hydratePsychologySession"
import { derivePsychologyGuardrails } from "./reports/comparisons"
import { enrichPsychologyTrades } from "./reports/enrich"
import { psychologyTradeDateKey } from "./tradeDateKey"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "./reports/types"
import {
  activePsychologyGuardrailNotices,
  psychologyGuardrailDedupeKey,
} from "./psychologyGuardrailEngine"
import {
  dismissGuardrailNotice,
  readDismissedGuardrailKeys,
} from "./psychologyGuardrailDismissStore"
import type { PsychologyGuardrailNotice } from "./psychologyGuardrailTypes"

export function useDashboardPsychologyGuardrails(
  userId: string | null | undefined,
  scopedTrades: ReadonlyArray<Record<string, unknown>>,
  enabled: boolean
) {
  const tradingDay = todayCheckInDateKey()
  const { checkIn: todayCheckIn } = useTodayDailyCheckIn(userId)
  const [preferences, setPreferences] = useState<PreferenceRuleContext | null>(
    null
  )
  const [journalTrades, setJournalTrades] = useState<PsychologyReportTrade[]>(
    []
  )
  const [checkIns, setCheckIns] = useState<TraderDailyCheckIn[]>([])
  const [loading, setLoading] = useState(false)
  const [dismissedRevision, setDismissedRevision] = useState(0)

  useEffect(() => {
    if (!enabled || !userId) {
      setPreferences(null)
      setJournalTrades([])
      setCheckIns([])
      return
    }
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const [prefs, inputs] = await Promise.all([
          loadTradingPreferenceBundle(supabase, userId),
          loadPsychologyJournalInputs(userId, scopedTrades),
        ])
        if (cancelled) return
        setPreferences(prefs)
        setJournalTrades(inputs.journalTrades)
        setCheckIns(inputs.checkIns)
      } catch {
        if (!cancelled) {
          setPreferences(null)
          setJournalTrades([])
          setCheckIns([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, userId, scopedTrades])

  const guardrailFacts = useMemo(() => {
    if (!enabled || journalTrades.length === 0) return null
    const enriched = enrichPsychologyTrades(journalTrades, checkIns, preferences)
    return derivePsychologyGuardrails(enriched, preferences)
  }, [enabled, journalTrades, checkIns, preferences])

  const enrichedToday = useMemo(() => {
    if (!enabled || journalTrades.length === 0) return []
    const todayTrades = journalTrades.filter(
      (trade) => psychologyTradeDateKey(trade) === tradingDay
    )
    if (todayTrades.length === 0) return []
    const enriched = enrichPsychologyTrades(todayTrades, checkIns, preferences)
    return enriched
  }, [enabled, journalTrades, checkIns, preferences, tradingDay])

  const notices: PsychologyGuardrailNotice[] = useMemo(() => {
    if (!enabled || !guardrailFacts) return []
    void dismissedRevision
    const dismissed = readDismissedGuardrailKeys(tradingDay)
    return activePsychologyGuardrailNotices({
      guardrailFacts,
      todayCheckIn: todayCheckIn ?? null,
      enrichedTradesToday: enrichedToday,
      dismissedKeys: dismissed,
      tradingDay,
    })
  }, [
    enabled,
    guardrailFacts,
    todayCheckIn,
    enrichedToday,
    tradingDay,
    dismissedRevision,
  ])

  const dismiss = useCallback(
    (notice: PsychologyGuardrailNotice) => {
      dismissGuardrailNotice(
        psychologyGuardrailDedupeKey(notice, tradingDay),
        tradingDay
      )
      setDismissedRevision((v) => v + 1)
    },
    [tradingDay]
  )

  return { notices, loading, dismiss }
}