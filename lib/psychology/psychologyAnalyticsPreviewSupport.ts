import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import { buildPsychologyCoachDeterministicSummary } from "./reports/coach.ts"
import { buildPsychologyAnalyticsReport } from "./reports/engine.ts"
import { buildPsychologyCoachFacts } from "./reports/facts.ts"
import type { PsychologyCoachSummary } from "./reports/coach.ts"
import type {
  PsychologyAnalyticsReport,
  PsychologyCoachFacts,
  PsychologyReportTrade,
} from "./reports/types.ts"
import {
  computePsychologyInsightsUnlockProgress,
  type PsychologyInsightsUnlockProgress,
} from "./unlockProgress.ts"

function sampleTrade(
  id: string,
  iso: string,
  pnl: number,
  extra: Partial<PsychologyReportTrade> = {}
): PsychologyReportTrade {
  return {
    id,
    entryAtMs: Date.parse(iso),
    entry_time: iso,
    created_at: iso,
    pnl,
    rr: 1.5,
    emotion: "Calm",
    confidence: 4,
    followedPlan: true,
    executionRating: 4,
    ...extra,
    mistakeType: extra.mistakeType ?? null,
  }
}

function sampleCheckIn(
  date: string,
  extra: Partial<TraderDailyCheckIn> = {}
): TraderDailyCheckIn {
  return {
    id: `preview-c-${date}`,
    ownerProfileId: "preview",
    checkInDate: date,
    sleepHours: 7.5,
    sleepQuality: 4,
    morningRating: 4,
    stressLevel: 2,
    energyLevel: 4,
    focusLevel: 4,
    notes: null,
    createdAt: `${date}T12:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
    ...extra,
  }
}

export type PsychologyAnalyticsSamplePresentation = {
  report: PsychologyAnalyticsReport
  unlockProgress: PsychologyInsightsUnlockProgress
  coachSummary: PsychologyCoachSummary
  journalTrades: PsychologyReportTrade[]
  checkIns: TraderDailyCheckIn[]
}

/** In-memory sample for Free History preview — mirrors iOS `PsychologyAnalyticsPreviewSupport`. */
/** Dashboard psychology block during TraxsPro `dashboard` preview — sample trades + check-ins only. */
export function buildDashboardTraxsProPsychologyPreview(): Pick<
  PsychologyAnalyticsSamplePresentation,
  "report" | "checkIns" | "unlockProgress"
> {
  const full = buildPsychologyAnalyticsSamplePresentation()
  return {
    report: full.report,
    checkIns: full.checkIns,
    unlockProgress: full.unlockProgress,
  }
}

export function buildPsychologyAnalyticsSamplePresentation(): PsychologyAnalyticsSamplePresentation {
  const journalTrades: PsychologyReportTrade[] = [
    sampleTrade("p-1", "2026-09-02T14:00:00.000Z", 120, { confidence: 5 }),
    sampleTrade("p-2", "2026-09-02T15:30:00.000Z", -45, { confidence: 3 }),
    sampleTrade("p-3", "2026-09-03T14:00:00.000Z", 80, { emotion: "Focused" }),
    sampleTrade("p-4", "2026-09-04T10:00:00.000Z", -60, { followedPlan: false }),
    sampleTrade("p-5", "2026-09-05T13:00:00.000Z", 200, { executionRating: 5 }),
    ...Array.from({ length: 12 }, (_, i) =>
      sampleTrade(
        `p-extra-${i}`,
        `2026-09-${String(6 + (i % 20)).padStart(2, "0")}T14:00:00.000Z`,
        i % 3 === 0 ? -30 : 50
      )
    ),
  ]
  const checkIns: TraderDailyCheckIn[] = [
    sampleCheckIn("2026-09-02"),
    sampleCheckIn("2026-09-03", { stressLevel: 3 }),
    sampleCheckIn("2026-09-04"),
    sampleCheckIn("2026-09-05", { morningRating: 5 }),
    sampleCheckIn("2026-09-06"),
  ]
  const report = buildPsychologyAnalyticsReport(journalTrades, checkIns, new Date())
  const unlockProgress = computePsychologyInsightsUnlockProgress(journalTrades, checkIns)
  const facts: PsychologyCoachFacts = buildPsychologyCoachFacts(
    report,
    journalTrades,
    checkIns,
    new Date(),
    null
  )
  const coachSummary = buildPsychologyCoachDeterministicSummary(facts)
  return {
    report,
    unlockProgress,
    coachSummary,
    journalTrades,
    checkIns,
  }
}