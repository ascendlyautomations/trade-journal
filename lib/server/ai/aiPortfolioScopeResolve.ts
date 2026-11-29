import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"

const COPY_TRADING_ALL_KEY = "copy-trading-all"

/** Canonical scope shape before lock/persist (iOS decodes accountIds as string[] only). */
export function normalizePortfolioScopeForPersistence(
  scope: AiPortfolioScope
): AiPortfolioScope {
  const next: AiPortfolioScope = { ...scope }
  const raw = next.accountIds
  if (raw === "all" || (Array.isArray(raw) && raw.length === 0)) {
    next.accountIds = undefined
  }
  const key = next.accountFilterKey?.trim()
  if (!key) {
    if (Array.isArray(next.accountIds) && next.accountIds.length === 1) {
      next.accountFilterKey = next.accountIds[0]!.trim()
    } else if (
      Array.isArray(next.accountIds) &&
      next.accountIds.length > 1
    ) {
      next.accountFilterKey = COPY_TRADING_ALL_KEY
    } else if (!next.accountIds?.length) {
      next.accountFilterKey = "all"
    }
  }
  return next
}

export type ResolvedPortfolioScopeDates = {
  scopeLabel: string
  resolvedStartDate: string | null
  resolvedEndDate: string | null
  priorPeriodStart: string | null
  priorPeriodEnd: string | null
}

export type ResolvedPortfolioScope = AiPortfolioScope & ResolvedPortfolioScopeDates

function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function addDays(d: Date, delta: number): Date {
  const next = new Date(d)
  next.setUTCDate(next.getUTCDate() + delta)
  return next
}

export function resolvePortfolioScopeDates(
  scope: AiPortfolioScope,
  now: Date = new Date()
): ResolvedPortfolioScopeDates {
  const end = scope.endDate?.trim() || scope.resolvedEndDate?.trim() || utcDay(now)

  const rangeDays = (startKey: string, endKey: string) => {
    const start = new Date(`${startKey}T12:00:00Z`)
    const endDate = new Date(`${endKey}T12:00:00Z`)
    return Math.max(
      1,
      Math.round((endDate.getTime() - start.getTime()) / 86_400_000)
    )
  }

  switch (scope.preset) {
    case "last_7": {
      const endDate = new Date(`${end}T12:00:00Z`)
      const start = addDays(endDate, -7)
      const priorEnd = addDays(start, -1)
      const priorStart = addDays(priorEnd, -7)
      return {
        scopeLabel: "Last 7 days",
        resolvedStartDate: utcDay(start),
        resolvedEndDate: end,
        priorPeriodStart: utcDay(priorStart),
        priorPeriodEnd: utcDay(priorEnd),
      }
    }
    case "last_30": {
      const endDate = new Date(`${end}T12:00:00Z`)
      const start = addDays(endDate, -30)
      const priorEnd = addDays(start, -1)
      const priorStart = addDays(priorEnd, -30)
      return {
        scopeLabel: "Last 30 days",
        resolvedStartDate: utcDay(start),
        resolvedEndDate: end,
        priorPeriodStart: utcDay(priorStart),
        priorPeriodEnd: utcDay(priorEnd),
      }
    }
    case "last_90": {
      const endDate = new Date(`${end}T12:00:00Z`)
      const start = addDays(endDate, -90)
      const priorEnd = addDays(start, -1)
      const priorStart = addDays(priorEnd, -90)
      return {
        scopeLabel: "Last 90 days",
        resolvedStartDate: utcDay(start),
        resolvedEndDate: end,
        priorPeriodStart: utcDay(priorStart),
        priorPeriodEnd: utcDay(priorEnd),
      }
    }
    case "custom": {
      const start = scope.startDate?.trim() || scope.resolvedStartDate?.trim() || null
      const endKey = scope.endDate?.trim() || scope.resolvedEndDate?.trim() || end
      let priorStart: string | null = null
      let priorEnd: string | null = null
      if (start && endKey) {
        const days = rangeDays(start, endKey)
        const startDate = new Date(`${start}T12:00:00Z`)
        const pEnd = addDays(startDate, -1)
        const pStart = addDays(pEnd, -days)
        priorStart = utcDay(pStart)
        priorEnd = utcDay(pEnd)
      }
      return {
        scopeLabel: start ? `Custom · ${start} – ${endKey}` : "Custom date range",
        resolvedStartDate: start,
        resolvedEndDate: endKey,
        priorPeriodStart: priorStart,
        priorPeriodEnd: priorEnd,
      }
    }
    case "all_time":
    default:
      return {
        scopeLabel: "All time",
        resolvedStartDate: null,
        resolvedEndDate: null,
        priorPeriodStart: null,
        priorPeriodEnd: null,
      }
  }
}

/** Freeze relative presets into absolute boundaries for locked conversations. */
export function lockPortfolioScope(
  scope: AiPortfolioScope,
  now: Date = new Date()
): AiPortfolioScope {
  const normalized = normalizePortfolioScopeForPersistence(scope)
  const resolved = resolvePortfolioScopeDates(normalized, now)
  const locked: AiPortfolioScope = {
    ...normalized,
    preset: scope.preset === "all_time" ? "all_time" : "custom",
    startDate: resolved.resolvedStartDate,
    endDate: resolved.resolvedEndDate,
    resolvedStartDate: resolved.resolvedStartDate,
    resolvedEndDate: resolved.resolvedEndDate,
    scopeLabel: scope.scopeLabel?.trim() || resolved.scopeLabel,
    scopeLocked: true,
    lockedAt: now.toISOString(),
  }
  if (scope.preset !== "all_time" && resolved.resolvedStartDate) {
    locked.preset = "custom"
  }
  const detail = locked.scopeDetailLabel?.trim()
  const primary = locked.scopeLabel?.trim() || resolved.scopeLabel
  locked.scopeDescription =
    scope.scopeDescription?.trim() ||
    (detail ? `${primary}\n${detail}` : primary)
  return locked
}

export function mergeResolvedScope(
  scope: AiPortfolioScope,
  now?: Date
): ResolvedPortfolioScope {
  const resolved = resolvePortfolioScopeDates(scope, now)
  return {
    ...scope,
    ...resolved,
    resolvedStartDate:
      scope.resolvedStartDate ?? resolved.resolvedStartDate ?? null,
    resolvedEndDate: scope.resolvedEndDate ?? resolved.resolvedEndDate ?? null,
    scopeLabel: scope.scopeLabel?.trim() || resolved.scopeLabel,
  }
}