export type ContextualTourId = "dashboard"

export type ContextualTourSurface =
  | "dashboard"
  | "feed"
  | "profile"
  | "settings"
  | "payouts"
  | "expenseTracker"

export type ContextualTourStepRole =
  | "spotlight"
  | "narration"
  | "sectionContinue"
  | "finish"
  | "tradingRulesPrompt"

export type ContextualTourTargetId =
  | "mainTabHome"
  | "mainTabFeed"
  | "mainTabCreate"
  | "mainTabMessages"
  | "mainTabProfile"
  | "desktopNavDashboard"
  | "desktopNavTrades"
  | "desktopNavCalendar"
  | "desktopNavScorecard"
  | "desktopNavPsychologyAnalytics"
  | "desktopNavPropFirm"
  | "desktopNavPayouts"
  | "desktopNavExpenseTracker"
  | "desktopNavAnalyst"
  | "desktopNavPsychologyCoach"
  | "desktopNavBacktest"
  | "desktopNavFeed"
  | "desktopNavMessages"
  | "desktopNavTradeRooms"
  | "desktopNavExplore"
  | "desktopNavCreate"
  | "desktopNavProfile"
  | "desktopNavSettings"
  | "dashboardAccountAndDates"
  | "dashboardGettingStarted"
  | "dashboardPerformance"
  | "dashboardTrades"
  | "dashboardReports"
  | "dashboardWithdrawals"
  | "dashboardCalendar"
  | "dashboardNotifications"
  | "feedContentFilters"
  | "feedTradeRooms"
  | "feedExplore"
  | "profileIdentity"
  | "profileTradeRoom"
  | "profileInsights"
  | "profileSettings"
  | "settingsBroker"
  | "settingsAppearance"
  | "settingsTradingRules"
  | "payoutsHistory"
  | "expenseTrackerAdd"
  | "expenseTrackerIncome"
  | "expenseTrackerAnalytics"
  | "expenseTrackerExport"

export type ContextualTourStep = {
  target?: ContextualTourTargetId
  /** Phone / tablet shell (≤1023px) when the spotlight differs from desktop sidebar. */
  mobileTarget?: ContextualTourTargetId
  title: string
  message: string
  surface: ContextualTourSurface
  role?: ContextualTourStepRole
  presentsIfUnmeasured?: boolean
}

export type ContextualTourDefinition = {
  id: ContextualTourId
  version: number
  steps: ContextualTourStep[]
}

export type ContextualTourPhase = "idle" | "measuring" | "presenting"

export function stepRole(step: ContextualTourStep): ContextualTourStepRole {
  return step.role ?? "spotlight"
}

export function countsTowardProgress(role: ContextualTourStepRole): boolean {
  switch (role) {
    case "spotlight":
    case "narration":
    case "finish":
    case "tradingRulesPrompt":
      return true
    case "sectionContinue":
      return false
  }
}
