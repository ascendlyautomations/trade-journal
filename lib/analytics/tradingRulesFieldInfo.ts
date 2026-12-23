/** Native-aligned field help copy (TradingRulesFieldInfo.swift). Presentation only. */

export type TradingRulesFieldInfoKey =
  | "targetRr"
  | "maxTradesPerDay"
  | "dailyLossLimit"
  | "consecutiveLossPause"
  | "breakevenTolerance"
  | "minAcceptableRr"
  | "maxRiskPerTrade"
  | "maxContractsPerTrade"
  | "ruleTemplate"
  | "tradingStyle"
  | "preferredSessions"
  | "primaryInstruments"
  | "allowedTradingDays"
  | "dailyProfitTarget"
  | "stopAfterDailyProfitTarget"
  | "maxDrawdownGoal"
  | "maxWeeklyLoss"
  | "waitAfterLossMinutes"
  | "plannedStart"
  | "tradingRuleScope"
  | "accountPicker"
  | "accountDailyLossLimit"
  | "accountDailyProfitTarget"
  | "accountMaxDrawdownGoal"
  | "applyRulesToPastTrades"

export const TRADING_RULES_FIELD_INFO: Record<
  TradingRulesFieldInfoKey,
  { title: string; body: string }
> = {
  targetRr: {
    title: "Target R:R",
    body: "The reward multiple you plan to aim for. Performance and your scorecard can compare max R reached to this target when enough trades have max R data.",
  },
  maxTradesPerDay: {
    title: "Max Trades / Day",
    body: "Your personal daily trade cap. Dashboard, reports, and Psychology Insights can flag days and trades above this count when it is set.",
  },
  dailyLossLimit: {
    title: "Daily loss limit",
    body: "The dollar loss that counts as your daily stop. When cumulative losses cross the limit, the day is marked and later entries can flag as post-limit. Trades before the breach are not scored as followed; only post-breach checks appear.",
  },
  consecutiveLossPause: {
    title: "Consecutive losses before a break",
    body: "How many priced losses in a row before you plan to pause. Compliance flags new entries while the priced loss streak stays at or above this count. A priced win resets the streak; breakeven and unpriced trades do not.",
  },
  breakevenTolerance: {
    title: "Breakeven tolerance",
    body: "A dollar band around zero for labeling breakeven trades. TradeTraxs stores this for you but does not use it in performance or psychology analytics today.",
  },
  minAcceptableRr: {
    title: "Min Acceptable R:R",
    body: "The lowest planned R:R you still consider acceptable at entry. Performance and reports compare this to each trade's planned R:R when recorded.",
  },
  maxRiskPerTrade: {
    title: "Max Risk / Trade",
    body: "Your personal dollar risk cap at entry. Analytics checks this only when trades record dollar risk at entry; P&L is not used as a substitute.",
  },
  maxContractsPerTrade: {
    title: "Max Contracts / Trade",
    body: "The largest contract or share size you allow on one trade. Analytics checks recorded size when this is set.",
  },
  ruleTemplate: {
    title: "Rule template",
    body: "Starter drafts for scalping, day trading, or prop-firm style limits. Applying fills the form only; nothing saves until you tap Save.",
  },
  tradingStyle: {
    title: "Trading style",
    body: "How you usually trade (scalper, day, or swing). Saved on your profile for reference; not used in analytics comparisons.",
  },
  preferredSessions: {
    title: "Preferred trading sessions",
    body: "Sessions you plan to trade. Performance and weekly or monthly reports can compare results inside those sessions versus outside them.",
  },
  primaryInstruments: {
    title: "Primary instruments",
    body: "Symbols you focus on. Analytics can compare P&L on these symbols versus everything else when this list is not empty.",
  },
  allowedTradingDays: {
    title: "Allowed trading days",
    body: "Weekdays you plan to trade in Eastern time. Leave empty to keep this rule off. Trades on other weekdays can be flagged in reports.",
  },
  dailyProfitTarget: {
    title: "Daily profit target",
    body: "A personal dollar goal for the day. When set, analytics can measure trades taken after the target is reached if stop-after-target is on.",
  },
  stopAfterDailyProfitTarget: {
    title: "Stop after daily profit target",
    body: "When on, compliance flags trades after your daily profit target is reached. Checks apply to post-target entries only, not every trade before the target.",
  },
  maxDrawdownGoal: {
    title: "Max Drawdown Goal",
    body: "A personal drawdown goal in dollars. TradeTraxs saves it but does not use it in performance or psychology analytics today.",
  },
  maxWeeklyLoss: {
    title: "Max Loss / Week",
    body: "A dollar loss cap for an Eastern Monday-start week. Compliance marks the week when losses cross the cap; later trades may flag as post-limit.",
  },
  waitAfterLossMinutes: {
    title: "Waiting time after a loss",
    body: "Minimum minutes after a priced loss before your next entry on the same account. Compliance measures from that loss's exit time to your next entry.",
  },
  plannedStart: {
    title: "Planned trading hours",
    body: "Your planned trading window in U.S. Eastern time. Performance and reports can compare trades inside this window versus outside it when both times are set.",
  },
  tradingRuleScope: {
    title: "Applies to",
    body: "All Accounts Combined adds trades across accounts before checking the rule. Per Account checks each account on its own.",
  },
  accountPicker: {
    title: "Account",
    body: "Pick which account gets custom dollar limits. Overrides apply only to that account; other rules stay global.",
  },
  accountDailyLossLimit: {
    title: "Daily loss limit",
    body: "Replaces the global daily loss limit for this account in analytics when you enter an amount. Other accounts still use your global limit.",
  },
  accountDailyProfitTarget: {
    title: "Daily profit target",
    body: "A custom daily profit target for this account only. Profit-target and stop-after-target analytics respect this amount for the account.",
  },
  accountMaxDrawdownGoal: {
    title: "Max Drawdown Goal",
    body: "A custom drawdown goal for this account only. TradeTraxs saves it but does not use it in analytics calculations today.",
  },
  applyRulesToPastTrades: {
    title: "Apply rules to past trades",
    body: "Score trades from before your first saved rule using your current trading rules. When off, only trades on or after your first saved configuration count toward compliance.",
  },
}