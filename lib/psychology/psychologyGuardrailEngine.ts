import { isElevatedStress, stressDisplayText } from "@/lib/dailyCheckIn/types"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyCoachGuardrailFacts } from "./reports/types"
import type { PsychologyEnrichedTrade } from "./reports/types"
import type { PsychologyGuardrailNotice } from "./psychologyGuardrailTypes"

function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

export function psychologyGuardrailDedupeKey(
  notice: PsychologyGuardrailNotice,
  tradingDay: string
): string {
  return `${notice.kind}.${tradingDay}`
}

export function activePsychologyGuardrailNotices(input: {
  guardrailFacts: PsychologyCoachGuardrailFacts
  todayCheckIn: TraderDailyCheckIn | null
  enrichedTradesToday: readonly PsychologyEnrichedTrade[]
  dismissedKeys: ReadonlySet<string>
  tradingDay: string
}): PsychologyGuardrailNotice[] {
  const notices: PsychologyGuardrailNotice[] = []

  const consecutive = consecutiveLossNotice(
    input.guardrailFacts,
    input.enrichedTradesToday
  )
  if (consecutive) notices.push(consecutive)

  const sleep = lowSleepNotice(input.guardrailFacts, input.todayCheckIn)
  if (sleep) notices.push(sleep)

  const stress = highStressNotice(input.guardrailFacts, input.todayCheckIn)
  if (stress) notices.push(stress)

  const focus = lowFocusNotice(input.guardrailFacts, input.todayCheckIn)
  if (focus) notices.push(focus)

  const tradeCount = tradeCountNotice(
    input.guardrailFacts,
    input.enrichedTradesToday
  )
  if (tradeCount) notices.push(tradeCount)

  return notices.filter(
    (notice) =>
      !input.dismissedKeys.has(
        psychologyGuardrailDedupeKey(notice, input.tradingDay)
      )
  )
}

function consecutiveLossNotice(
  facts: PsychologyCoachGuardrailFacts,
  enriched: readonly PsychologyEnrichedTrade[]
): PsychologyGuardrailNotice | null {
  const checkpoint = facts.consecutiveLossCheckpoint
  if (checkpoint == null) return null
  const last = enriched[enriched.length - 1]
  if (!last || last.consecutiveLossesBefore < checkpoint) return null

  const wrAfter = facts.consecutiveLossWinRateAfter
  const wrBase = facts.consecutiveLossBaselineWinRate
  let wrText: string
  if (wrAfter != null && wrBase != null) {
    wrText = `Historically your win rate drops to ${formatPercent(wrAfter)} after this point vs ${formatPercent(wrBase)} baseline.`
  } else {
    wrText = "Historically your performance declines after this point."
  }

  const message = facts.personalLossPause
    ? `You've reached your pause of ${checkpoint} consecutive losses. ${wrText}`
    : `You've taken ${checkpoint} consecutive losses. ${wrText}`

  return {
    id: `guardrail.consecutiveLoss.${checkpoint}`,
    title: "Psychology Check",
    message,
    kind: "consecutiveLosses",
  }
}

function lowSleepNotice(
  facts: PsychologyCoachGuardrailFacts,
  checkIn: TraderDailyCheckIn | null
): PsychologyGuardrailNotice | null {
  const threshold = facts.lowSleepHoursThreshold
  if (threshold == null || checkIn?.sleepHours == null) return null
  if (checkIn.sleepHours >= threshold) return null

  return {
    id: "guardrail.lowSleep",
    title: "Low Sleep",
    message: `You logged ${checkIn.sleepHours.toFixed(1)} hours of sleep today. Your historical performance has been weaker below ${threshold} hours.`,
    kind: "lowSleep",
  }
}

function highStressNotice(
  facts: PsychologyCoachGuardrailFacts,
  checkIn: TraderDailyCheckIn | null
): PsychologyGuardrailNotice | null {
  const stress = checkIn?.stressLevel
  if (stress == null || !isElevatedStress(stress)) return null
  if (!facts.highStressWeaker) return null
  return {
    id: "guardrail.highStress",
    title: "High Stress",
    message: `You logged ${stressDisplayText(stress)} today. Your journal shows weaker results on high-stress days.`,
    kind: "highStress",
  }
}

function lowFocusNotice(
  facts: PsychologyCoachGuardrailFacts,
  checkIn: TraderDailyCheckIn | null
): PsychologyGuardrailNotice | null {
  const focus = checkIn?.focusLevel
  if (focus == null || focus > 2) return null
  if (!facts.lowFocusWeaker) return null
  return {
    id: "guardrail.lowFocus",
    title: "Low Focus",
    message: `Focus today: ${focus}/5. Your historical expectancy is lower on low-focus days.`,
    kind: "lowFocus",
  }
}

function tradeCountNotice(
  facts: PsychologyCoachGuardrailFacts,
  enriched: readonly PsychologyEnrichedTrade[]
): PsychologyGuardrailNotice | null {
  const limit = facts.maxTradesDaySoftLimit
  if (limit == null) return null
  const last = enriched[enriched.length - 1]
  if (!last || last.tradeNumberInDay <= limit) return null

  const message = facts.personalTradeCap
    ? `You're on trade #${last.tradeNumberInDay} today, past your daily cap of ${limit}. Trades within that cap have been stronger in your history.`
    : `You're on trade #${last.tradeNumberInDay} today. Your first three trades have been stronger than later ones.`

  return {
    id: `guardrail.tradeCount.${limit}`,
    title: "Trade Count",
    message,
    kind: "tradeCount",
  }
}