import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import {
  mergeResolvedScope,
  normalizePortfolioScopeForPersistence,
  resolvePortfolioScopeDates,
} from "@/lib/server/ai/aiPortfolioScopeResolve"

type Db = SupabaseClient<Database>

const COPY_GROUP_PREFIX = "copygroup:"
const COPY_TRADING_ALL_KEY = "copy-trading-all"

const ACCOUNT_MODE_TITLES: Record<string, string> = {
  all: "All",
  live: "Live",
  funded: "Funded",
  eval: "Evaluation",
  evaluation: "Evaluation",
  sim: "Sim",
  backtest: "Backtest",
}

export function isDateOnlyScopeLabel(label: string | null | undefined): boolean {
  const trimmed = String(label ?? "").trim()
  if (!trimmed) return true
  if (trimmed.includes("·")) return false
  const lower = trimmed.toLowerCase()
  if (lower === "all time") return true
  if (lower.startsWith("last ") && lower.includes("day")) return true
  if (lower.startsWith("custom")) return true
  if (/^last_\d+$/.test(lower.replace(/\s/g, "_"))) return true
  return false
}

function accountModeTitle(raw: string | null | undefined): string | null {
  const mode = String(raw ?? "all")
    .trim()
    .toLowerCase()
  if (!mode || mode === "all") return null
  return ACCOUNT_MODE_TITLES[mode] ?? mode.replace(/_/g, " ")
}

function resolveTimeLabel(scope: AiPortfolioScope): string {
  if (scope.preset === "custom" && scope.startDate?.trim() && scope.endDate?.trim()) {
    return `${scope.startDate.trim()} – ${scope.endDate.trim()}`
  }
  return resolvePortfolioScopeDates(scope).scopeLabel
}

function accountTitleFromKey(
  key: string | null | undefined,
  accountNames: Map<string, string>,
  copyGroupNames: Map<string, string>
): string | null {
  const trimmed = String(key ?? "").trim()
  if (!trimmed || trimmed === "all") return null
  if (trimmed === COPY_TRADING_ALL_KEY) return "All Copy Trading Accounts"
  if (trimmed.startsWith(COPY_GROUP_PREFIX)) {
    const groupId = trimmed.slice(COPY_GROUP_PREFIX.length).trim()
    const name = copyGroupNames.get(groupId)
    return name ? `Copy · ${name}` : "Copy Trading Group"
  }
  return accountNames.get(trimmed)?.trim() || "Account"
}

function accountTitleFromIds(
  accountIds: string[] | null | undefined,
  accountNames: Map<string, string>
): string | null {
  if (!accountIds || accountIds.length === 0) return null
  if (accountIds.length === 1) {
    const id = accountIds[0]!.trim()
    return accountNames.get(id)?.trim() || "Account"
  }
  return "Copy Trading Group"
}

export function formatPortfolioScopeDetail(scope: AiPortfolioScope): string | null {
  const parts: string[] = []
  if (scope.showPublicOnly) parts.push("Public only")
  const trimmed = scope.scopeDetailLabel?.trim()
  if (trimmed) {
    const legacyDeduped = trimmed
      .split(" · ")
      .map((p) => p.trim())
      .filter((p) => p && p.toLowerCase() !== "deduped copy metrics")
    if (legacyDeduped.length) parts.push(...legacyDeduped)
  }
  const unique = [...new Set(parts)]
  return unique.length ? unique.join(" · ") : null
}

export function buildPortfolioScopePrimaryLabel(
  scope: AiPortfolioScope,
  ctx?: {
    accountNames?: Map<string, string>
    copyGroupNames?: Map<string, string>
  }
): string {
  const accountNames = ctx?.accountNames ?? new Map<string, string>()
  const copyGroupNames = ctx?.copyGroupNames ?? new Map<string, string>()

  const storedDisplay = scope.accountFilterDisplayName?.trim()
  const fromKey = accountTitleFromKey(scope.accountFilterKey, accountNames, copyGroupNames)
  const fromIds = accountTitleFromIds(
    Array.isArray(scope.accountIds) ? scope.accountIds : null,
    accountNames
  )
  const accountTitle =
    storedDisplay ||
    fromKey ||
    fromIds ||
    "All Accounts"

  const timeLabel = resolveTimeLabel(scope)
  const parts = [accountTitle]
  const modeTitle = accountModeTitle(scope.accountMode)
  if (modeTitle) parts.push(modeTitle)
  parts.push(timeLabel)
  return parts.join(" · ")
}

export function buildPortfolioScopeNarrative(scope: AiPortfolioScope): string {
  const primary =
    scope.scopeLabel?.trim() && !isDateOnlyScopeLabel(scope.scopeLabel)
      ? scope.scopeLabel.trim()
      : buildPortfolioScopePrimaryLabel(scope)
  const detail = formatPortfolioScopeDetail(scope)
  return detail ? `${primary}\n${detail}` : primary
}

async function loadAccountNameMap(db: Db, userId: string): Promise<Map<string, string>> {
  const { data } = await db.from("accounts").select("id, name").eq("user_id", userId)
  const map = new Map<string, string>()
  for (const row of data ?? []) {
    const id = String(row.id ?? "").trim()
    if (!id) continue
    const name = String(row.name ?? "").trim()
    if (name) map.set(id, name)
  }
  return map
}

async function loadCopyGroupNameMap(db: Db, userId: string): Promise<Map<string, string>> {
  const { data } = await db
    .from("copy_trading_groups")
    .select("id, name")
    .eq("user_id", userId)
  const map = new Map<string, string>()
  for (const row of data ?? []) {
    const id = String(row.id ?? "").trim()
    if (!id) continue
    const name = String(row.name ?? "").trim()
    if (name) map.set(id, name)
  }
  return map
}

/** Backfill display labels and AI narrative when missing or date-only (legacy rows). */
export async function enrichPortfolioScopeLabels(
  db: Db,
  userId: string,
  scope: AiPortfolioScope
): Promise<AiPortfolioScope> {
  scope = normalizePortfolioScopeForPersistence(scope)
  const needsPrimary =
    !scope.scopeLabel?.trim() || isDateOnlyScopeLabel(scope.scopeLabel)
  const needsDetail =
    Boolean(scope.showPublicOnly || scope.dedupeCopyMetrics) &&
    !scope.scopeDetailLabel?.trim()

  if (!needsPrimary && !needsDetail) {
    const narrative = scope.scopeDescription?.trim() || buildPortfolioScopeNarrative(scope)
    return { ...scope, scopeDescription: narrative }
  }

  const accountNames = await loadAccountNameMap(db, userId)
  const copyGroupNames = await loadCopyGroupNameMap(db, userId)

  const next: AiPortfolioScope = { ...scope }
  if (needsPrimary) {
    next.scopeLabel = buildPortfolioScopePrimaryLabel(scope, {
      accountNames,
      copyGroupNames,
    })
    const keyTitle = accountTitleFromKey(
      scope.accountFilterKey,
      accountNames,
      copyGroupNames
    )
    if (keyTitle && keyTitle !== "All Accounts") {
      next.accountFilterDisplayName = keyTitle
    }
  }
  if (needsDetail || formatPortfolioScopeDetail(scope)) {
    next.scopeDetailLabel = formatPortfolioScopeDetail({
      ...next,
      showPublicOnly: scope.showPublicOnly,
      dedupeCopyMetrics: scope.dedupeCopyMetrics,
    })
  }
  next.scopeDescription = buildPortfolioScopeNarrative(next)
  return normalizePortfolioScopeForPersistence(next)
}

export function resolvedScopeLabelForAI(scope: AiPortfolioScope): string {
  const merged = mergeResolvedScope(scope)
  if (scope.scopeDescription?.trim()) return scope.scopeDescription.trim()
  if (merged.scopeLabel?.trim() && !isDateOnlyScopeLabel(merged.scopeLabel)) {
    return buildPortfolioScopeNarrative({ ...scope, scopeLabel: merged.scopeLabel })
  }
  return buildPortfolioScopeNarrative(scope)
}