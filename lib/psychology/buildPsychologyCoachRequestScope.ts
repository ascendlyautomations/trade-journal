import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import {
  isCopyGroupFilterValue,
  resolveCopyGroupAccountIdsForFilter,
} from "@/lib/tradeAccountSelection"
import {
  psychologyPrefsToPortfolioScope,
  type PsychologyPortfolioScopeOptions,
} from "./psychologyPrefsToPortfolioScope"
import type { PsychologyAnalyticsScopePrefs } from "./psychologyAnalyticsScopePrefs"

const COPY_TRADING_ALL = "copy-trading-all"

/** Union of account ids across all copy-trading groups (All Copy Trading Accounts filter). */
export function resolveCopyTradingAllAccountIds(
  copyGroups: readonly CopyTradingGroup[]
): string[] {
  const ids = new Set<string>()
  for (const group of copyGroups) {
    for (const id of group.accountIds ?? []) {
      const trimmed = String(id ?? "").trim()
      if (trimmed) ids.add(trimmed)
    }
  }
  return [...ids]
}

export function psychologyCoachCopyScopeIds(
  prefs: PsychologyAnalyticsScopePrefs,
  copyGroups: readonly CopyTradingGroup[]
): Pick<
  PsychologyPortfolioScopeOptions,
  "copyGroupAccountIds" | "copyTradingAllAccountIds"
> {
  const accountFilter = prefs.accountFilter?.trim() || "all"
  const copyGroupAccountIds = isCopyGroupFilterValue(accountFilter)
    ? resolveCopyGroupAccountIdsForFilter(accountFilter, copyGroups) ?? undefined
    : undefined
  const copyTradingAllAccountIds =
    accountFilter === COPY_TRADING_ALL
      ? resolveCopyTradingAllAccountIds(copyGroups)
      : undefined
  return {
    copyGroupAccountIds:
      copyGroupAccountIds && copyGroupAccountIds.length > 0
        ? copyGroupAccountIds
        : undefined,
    copyTradingAllAccountIds:
      copyTradingAllAccountIds && copyTradingAllAccountIds.length > 0
        ? copyTradingAllAccountIds
        : undefined,
  }
}

export type PsychologyCoachRequestScope = {
  portfolioScope: AiPortfolioScope | null
  psychologyScopePrefs: PsychologyAnalyticsScopePrefs
  copyGroupAccountIds: string[] | undefined
  copyTradingAllAccountIds: string[] | undefined
}

export function buildPsychologyCoachRequestScope(input: {
  prefs: PsychologyAnalyticsScopePrefs
  scopeLabel?: string | null
  copyGroups: readonly CopyTradingGroup[]
}): PsychologyCoachRequestScope {
  const copyIds = psychologyCoachCopyScopeIds(input.prefs, input.copyGroups)
  const portfolioScope = psychologyPrefsToPortfolioScope(input.prefs, {
    scopeLabel: input.scopeLabel,
    ...copyIds,
  })
  return {
    portfolioScope,
    psychologyScopePrefs: input.prefs,
    copyGroupAccountIds: copyIds.copyGroupAccountIds,
    copyTradingAllAccountIds: copyIds.copyTradingAllAccountIds,
  }
}