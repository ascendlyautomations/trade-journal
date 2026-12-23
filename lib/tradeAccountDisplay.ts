import { ACCOUNT_VIEW_ONLY_BADGE } from "./freePlanAccountSlots.ts"
import {
  accountRowIsViewOnly,
  accountRowVisibleInAnalyticsFilters,
  tradeContributesToCombinedAllAccounts,
} from "./tradeAccountVisibility.ts"
import {
  tradeMatchesParticipatingAccountFilter,
  type CopyTradeWireRow,
} from "./copyTradePresentation.ts"
import { formatPublicAccountTypeLabel } from "./publicAccountPrivacy.ts"
import { isCopyTradedMode } from "./tradeMode.ts"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuidLike(value: unknown): boolean {
  const v = String(value ?? "").trim()
  return v.length > 0 && UUID_RE.test(v)
}

/** User-facing account number — never a database primary key / UUID. */
export function safeAccountNumberLabel(
  value: string | null | undefined
): string | null {
  const v = String(value ?? "").trim()
  if (!v || isUuidLike(v)) return null
  return v
}

/** Display-only: abbreviate balance values ≥1000 as Nk (lowercase k). */
export function formatAccountBalanceForDisplay(size: unknown): string {
  if (size == null || size === "") return ""
  const raw = String(size).trim()
  if (!raw) return ""

  const compact = raw.replace(/,/g, "")

  const kSuffix = /^(\d+(?:\.\d+)?)\s*[kK]$/.exec(compact)
  if (kSuffix) {
    const n = Number(kSuffix[1])
    if (Number.isFinite(n)) {
      return `${formatThousandsInteger(n)}k`
    }
  }

  const numeric = Number(compact.replace(/[$\s]/g, ""))
  if (!Number.isFinite(numeric)) return raw

  if (numeric >= 1000) {
    const thousands = numeric / 1000
    if (Number.isInteger(thousands)) {
      return `${thousands}k`
    }
    const rounded = Math.round(thousands * 10) / 10
    return `${formatThousandsInteger(rounded)}k`
  }

  return raw
}

function formatThousandsInteger(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n).replace(/\.0$/, "")
}

/**
 * If a label ends with a standalone balance number, abbreviate it
 * (e.g. "My Sim 25000" → "My Sim 25k").
 */
export function formatAccountLabelForDisplay(label: string): string {
  const trimmed = String(label ?? "").trim()
  if (!trimmed) return ""

  const match = /^(.*\S)\s+(\d[\d,$\s]*)\s*$/.exec(trimmed)
  if (!match) return trimmed

  const prefix = match[1]
  const formatted = formatAccountBalanceForDisplay(match[2])
  if (formatted !== match[2].trim() && formatted.endsWith("k")) {
    return `${prefix} ${formatted}`
  }

  return trimmed
}

export function formatAccountNameWithSizeDisplay(
  name: string,
  size?: string | null
): string {
  const trimmedName = String(name ?? "").trim()
  const sizePart = formatAccountBalanceForDisplay(size)
  if (trimmedName && sizePart) return `${trimmedName} ${sizePart}`
  if (trimmedName) return formatAccountLabelForDisplay(trimmedName)
  return sizePart
}

export type TradeAccountDisplayInput = {
  account_id?: string | null
  account_name?: string | null
  account_size?: string | null
  account_type?: string | null
  mode?: string | null
  account_number?: string | null
}

export type AccountRowForDisplay = {
  id?: string | null
  name?: string | null
  account_size?: string | null
  account_number?: string | null
  mode?: string | null
  is_active?: boolean | null
  can_add_trades?: boolean | null
  show_in_account_dropdowns?: boolean | null
}

export type AccountFilterOption = {
  value: string
  label: string
  /** Saved account name only — truncate when space is tight. */
  labelName?: string
  /** Masked account tail for owner dropdown (`76353`, last four digits, …). */
  labelAccountNumberTail?: string | null
  /** Size + mode secondary segment (`50K Funded`, `Live`, …). */
  labelSecondary?: string
  /** View-only badge suffix (` • View Only`) when applicable. */
  labelSuffix?: string
  accountType?: string | null
  /** Free-plan historical account — shown in filters, not trade-entry pickers. */
  readOnly?: boolean
}

/** Prefer linked `accounts.name` over denormalized trade.account_name. */
export function resolveTradeAccountName(
  trade: TradeAccountDisplayInput,
  accountRow?: AccountRowForDisplay | null
): string {
  const fromAccount = String(accountRow?.name ?? "").trim()
  if (fromAccount) return fromAccount
  return String(trade.account_name ?? "").trim()
}

/** Prefer linked `accounts.account_size` over denormalized trade.account_size. */
export function resolveTradeAccountSize(
  trade: TradeAccountDisplayInput,
  accountRow?: AccountRowForDisplay | null
): string {
  const fromAccount =
    accountRow?.account_size != null
      ? String(accountRow.account_size).trim()
      : ""
  if (fromAccount) return fromAccount
  return String(trade.account_size ?? "").trim()
}

export function buildTradeAccountFilterKey(
  trade: TradeAccountDisplayInput,
  accountRow?: AccountRowForDisplay | null
): string {
  const name = resolveTradeAccountName(trade, accountRow)
  const size = resolveTradeAccountSize(trade, accountRow)
  const id = String(trade.account_id ?? "").trim()
  return `${name}|${size}|${id}`
}

/** Filter key for an account row (`name|size|accountId`). */
export function buildAccountFilterKeyFromRow(
  accountRow: AccountRowForDisplay
): string {
  const name = String(accountRow.name ?? "").trim()
  const size =
    accountRow.account_size != null
      ? String(accountRow.account_size).trim()
      : ""
  const id = String(accountRow.id ?? "").trim()
  return `${name}|${size}|${id}`
}

/**
 * Mode badge for account selectors (Eval / Funded / Live / …).
 */
export function formatTradingAccountModeLabel(mode: unknown): string {
  if (mode == null || String(mode).trim() === "") return "Live"
  const m = String(mode).toLowerCase().trim()
  if (m === "eval") return "Eval"
  if (m === "funded") return "Funded"
  if (m === "live") return "Live"
  if (m === "sim") return "Sim"
  if (m === "backtest") return "Backtest"
  return String(mode).trim()
}

export type TradingAccountSelectorLabelInput = {
  name?: string | null
  size?: string | null
  account_size?: string | null
  account_number?: string | null
  mode?: unknown
}

/**
 * Owner-only masked tail for private account selectors (mirrors native
 * `TradingAccountDisplay.ownerDropdownAccountNumberTail`). Never exposes full
 * broker account numbers in dropdown UI.
 */
export function ownerDropdownAccountNumberTail(
  raw: string | null | undefined
): string | null {
  const normalized = safeAccountNumberLabel(raw)
  if (!normalized) return null

  const canonical = canonicalMaskedAccountNumberSuffix(normalized)
  if (canonical) {
    return canonical.slice(4)
  }

  const digits = normalized.replace(/\D/g, "")
  if (digits.length > 0) {
    return digits.slice(-4)
  }

  if (normalized.length <= 4) {
    return normalized
  }
  return normalized.slice(-4)
}

/** Returns canonical `••••` + up to four trailing digits when `raw` is already masked. */
function canonicalMaskedAccountNumberSuffix(normalized: string): string | null {
  const compact = normalized.replace(/\s/g, "")
  if (compact.length < 5) return null

  const maskPrefix = compact.slice(0, 4)
  if (![...maskPrefix].every((c) => c === "•" || c === "*")) {
    return null
  }

  const digits = compact.slice(4).replace(/\D/g, "")
  if (!digits) return null

  return `••••${digits.slice(-4)}`
}

export type TradingAccountSelectorParts = {
  name: string
  accountNumberTail: string | null
  /** Configured size + mode (`50K Funded`, `Live`, …), omitted when already in the name. */
  secondary: string
  /** Reserved for view-only badge segments in filter options. */
  suffix: string
}

function formatSelectorSecondarySizeToken(size: unknown): string {
  const formatted = formatAccountBalanceForDisplay(size)
  if (!formatted) return ""
  return formatted.endsWith("k") ? `${formatted.slice(0, -1)}K` : formatted
}

function accountNameIncludesSizeToken(name: string, sizeToken: string): boolean {
  if (!sizeToken) return true
  const nameLower = name.toLowerCase()
  const tokenLower = sizeToken.toLowerCase()
  if (nameLower.includes(tokenLower)) return true

  const kMatch = /^(\d+(?:\.\d+)?)k$/i.exec(sizeToken)
  if (kMatch) {
    const num = kMatch[1]
    const variants = [`${num}k`, `${num} k`, `$${num}k`, `${num},000`]
    if (variants.some((variant) => nameLower.includes(variant))) {
      return true
    }
  }

  return false
}

function accountNameIncludesModeToken(name: string, modeLabel: string): boolean {
  if (!modeLabel) return true
  const escaped = modeLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`\\b${escaped}\\b`, "i").test(name)
}

/**
 * Secondary metadata for private account selectors — authoritative size + mode only.
 */
export function formatTradingAccountSelectorSecondary(
  account: TradingAccountSelectorLabelInput
): string {
  const name = String(account.name ?? "").trim()
  const rawSize = String(account.size ?? account.account_size ?? "").trim()
  const sizeToken = rawSize ? formatSelectorSecondarySizeToken(rawSize) : ""

  const modeRaw = account.mode
  const modeLabel =
    modeRaw == null || String(modeRaw).trim() === ""
      ? ""
      : formatTradingAccountModeLabel(modeRaw)

  const segments: string[] = []
  if (sizeToken && !accountNameIncludesSizeToken(name, sizeToken)) {
    segments.push(sizeToken)
  }
  if (modeLabel && !accountNameIncludesModeToken(name, modeLabel)) {
    segments.push(modeLabel)
  }
  return segments.join(" ")
}

/**
 * Private account-selector label parts: saved name, masked tail, size + mode secondary.
 */
export function formatTradingAccountSelectorParts(
  account: TradingAccountSelectorLabelInput,
  options?: { includeAccountNumber?: boolean }
): TradingAccountSelectorParts {
  const name = String(account.name ?? "").trim()
  const accountNumberTail =
    options?.includeAccountNumber !== false
      ? ownerDropdownAccountNumberTail(account.account_number)
      : null
  const secondary = formatTradingAccountSelectorSecondary(account)
  return { name, accountNumberTail, secondary, suffix: "" }
}

/** Join owner selector segments: `Name · 50K Funded · 4582`. */
export function joinTradingAccountSelectorSegments(parts: {
  name: string
  secondary?: string
  accountNumberTail?: string | null
}): string {
  const segments = [String(parts.name ?? "").trim()]
  const secondary = String(parts.secondary ?? "").trim()
  const tail = String(parts.accountNumberTail ?? "").trim()
  if (secondary) segments.push(secondary)
  if (tail) segments.push(tail)
  return segments.filter(Boolean).join(" · ")
}

/**
 * Plain-text owner dropdown label: `Name · 50K Funded · 4582`.
 */
export function formatTradingAccountSelectorLabel(
  account: TradingAccountSelectorLabelInput,
  options?: { includeAccountNumber?: boolean }
): string {
  const { name, accountNumberTail, secondary } = formatTradingAccountSelectorParts(
    account,
    options
  )
  return joinTradingAccountSelectorSegments({ name, secondary, accountNumberTail })
}

/** Full single-line label for tooltips (optional view-only suffix). */
export function formatTradingAccountSelectorHoverTitle(
  account: TradingAccountSelectorLabelInput & { suffix?: string },
  options?: { includeAccountNumber?: boolean }
): string {
  const base = formatTradingAccountSelectorLabel(account, options)
  const suffix = String(account.suffix ?? "").trim()
  return suffix ? `${base}${suffix}`.replace(/\s+/g, " ").trim() : base
}

/**
 * Build account selector options for dashboard/trades/calendar analytics filters.
 * Respects `show_in_account_dropdowns`; badges view-only (`can_add_trades === false`).
 */
export function buildAccountFilterOptionsFromRows(
  accountRows: readonly AccountRowForDisplay[],
  options?: { includeAccountNumberInLabel?: boolean }
): AccountFilterOption[] {
  const includeAccountNumber = options?.includeAccountNumberInLabel !== false
  const accountMap = new Map<string, AccountFilterOption>()

  for (const row of accountRows) {
    if (!accountRowVisibleInAnalyticsFilters(row)) continue

    const id = String(row.id ?? "").trim()
    const name = String(row.name ?? "").trim()
    if (!id || !name) continue

    const value = buildAccountFilterKeyFromRow(row)
    if (accountMap.has(value)) continue

    const parts = formatTradingAccountSelectorParts(
      {
        name: row.name,
        account_size: row.account_size,
        account_number: row.account_number,
        mode: row.mode,
      },
      { includeAccountNumber }
    )

    const viewOnly = accountRowIsViewOnly(row)
    const viewOnlySuffix = viewOnly ? ` • ${ACCOUNT_VIEW_ONLY_BADGE}` : ""
    const baseLabel = `${formatTradingAccountSelectorLabel(
      {
        name: row.name,
        account_size: row.account_size,
        account_number: row.account_number,
        mode: row.mode,
      },
      { includeAccountNumber }
    )}${viewOnlySuffix}`
      .replace(/\s+/g, " ")
      .trim()

    accountMap.set(value, {
      value,
      label: baseLabel,
      labelName: parts.name,
      labelAccountNumberTail: parts.accountNumberTail,
      labelSecondary: parts.secondary,
      labelSuffix: viewOnlySuffix,
      accountType: row.mode ?? null,
      readOnly: viewOnly,
    })
  }

  return sortAccountFilterOptionsForDisplay(Array.from(accountMap.values()))
}

/** Active trade-entry accounts first, then view-only; alphabetical within each group. */
export function sortAccountFilterOptionsForDisplay(
  options: readonly AccountFilterOption[]
): AccountFilterOption[] {
  return [...options].sort((a, b) => {
    const aView = a.readOnly ? 1 : 0
    const bView = b.readOnly ? 1 : 0
    if (aView !== bView) return aView - bView
    const aName = String(a.labelName ?? a.label).toLowerCase()
    const bName = String(b.labelName ?? b.label).toLowerCase()
    return aName.localeCompare(bName, undefined, { sensitivity: "base" })
  })
}

export function tradeMatchesAccountFilter(
  trade: TradeAccountDisplayInput,
  accountFilter: string,
  accountRow?: AccountRowForDisplay | null,
  options?: { copyGroupAccountIds?: readonly string[] }
): boolean {
  if (!accountFilter || accountFilter === "all") {
    return tradeContributesToCombinedAllAccounts(trade, accountRow)
  }

  if (options?.copyGroupAccountIds && options.copyGroupAccountIds.length > 0) {
    const tradeAccountId = String(trade.account_id ?? "").trim()
    return options.copyGroupAccountIds.includes(tradeAccountId)
  }

  if (isCopyTradedMode(trade as CopyTradeWireRow)) {
    return tradeMatchesParticipatingAccountFilter(
      trade as CopyTradeWireRow,
      accountFilter
    )
  }

  return buildTradeAccountFilterKey(trade, accountRow) === accountFilter
}

/**
 * User-facing trade account line: name → size → type → #account_number.
 * Never includes account_id or other internal IDs.
 */
export function formatTradeAccountDisplay(
  trade: TradeAccountDisplayInput,
  accountRow?: AccountRowForDisplay | null
): string {
  const parts: string[] = []

  const nameSizeLine = formatAccountNameWithSizeDisplay(
    resolveTradeAccountName(trade, accountRow),
    resolveTradeAccountSize(trade, accountRow)
  )
  const type =
    formatPublicAccountTypeLabel(trade.account_type ?? trade.mode) ??
    String(trade.account_type ?? trade.mode ?? "").trim()

  if (nameSizeLine) parts.push(nameSizeLine)
  if (type) parts.push(type)

  const num = safeAccountNumberLabel(
    accountRow?.account_number ?? trade.account_number
  )
  if (num) parts.push(`#${num}`)

  return parts.join(" ").trim()
}

/** Compact "Name Size" line for trade cards. */
export function formatTradeAccountNameSizeLine(
  trade: TradeAccountDisplayInput,
  accountRow?: AccountRowForDisplay | null
): string {
  return formatAccountNameWithSizeDisplay(
    resolveTradeAccountName(trade, accountRow),
    resolveTradeAccountSize(trade, accountRow)
  )
}

export function accountRowForTrade(
  trade: TradeAccountDisplayInput,
  accountById?: Record<string, AccountRowForDisplay | null | undefined> | null
): AccountRowForDisplay | null {
  const id = String(trade.account_id ?? "").trim()
  if (!id || !accountById) return null
  return accountById[id] ?? null
}
