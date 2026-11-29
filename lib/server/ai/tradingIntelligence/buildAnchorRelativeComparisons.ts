import { knownPnl } from "@/lib/analytics/knownPnl"
import type { DashboardPortfolioTradeRow } from "@/lib/server/ai/dashboardPortfolioTradeFilters"

type SliceStats = {
  n: number
  priced: number
  wins: number
  net: number
  winRate: string
}

function statsForRows(
  rows: DashboardPortfolioTradeRow[],
  excludeId: string | null
): SliceStats {
  const pool = excludeId
    ? rows.filter((t) => String(t.id ?? "") !== excludeId)
    : rows
  const priced = pool.flatMap((t) => {
    const p = knownPnl(t.pnl)
    return p == null ? [] : [p]
  })
  const wins = priced.filter((p) => p > 0).length
  const net = priced.reduce((s, p) => s + p, 0)
  const winRate =
    priced.length > 0
      ? `${((wins / priced.length) * 100).toFixed(1)}%`
      : "n/a"
  return {
    n: pool.length,
    priced: priced.length,
    wins,
    net,
    winRate,
  }
}

function eqField(
  anchor: Record<string, unknown>,
  row: DashboardPortfolioTradeRow,
  key: keyof DashboardPortfolioTradeRow
): boolean {
  const a = String(anchor[key] ?? "").trim().toLowerCase()
  const b = String(row[key] ?? "").trim().toLowerCase()
  if (!a) return false
  return a === b
}

function formatSlice(
  label: string,
  anchor: Record<string, unknown>,
  rows: DashboardPortfolioTradeRow[],
  match: (t: DashboardPortfolioTradeRow) => boolean,
  anchorId: string
): string {
  const matched = rows.filter(match)
  if (matched.length === 0) return `${label}: insufficient matching history.`
  const s = statsForRows(matched, anchorId)
  const display =
    label.includes("emotion") || label.includes("plan")
      ? String(anchor[label.includes("plan") ? "followed_plan" : "emotion"] ?? "")
      : String(
          anchor[
            label.includes("session")
              ? "session"
              : label.includes("instrument") || label.includes("ticker")
                ? "ticker"
                : "strategy"
          ] ?? ""
        )
  return `${label} ("${display || "n/a"}"): n=${s.n}, priced=${s.priced}, win rate ${s.winRate}, net P&L $${s.net.toFixed(2)} (excludes selected trade).`
}

function riskLine(
  anchor: Record<string, unknown>,
  rows: DashboardPortfolioTradeRow[],
  anchorId: string
): string {
  const anchorRr = Number(anchor.rr)
  const anchorRisk = Number(anchor.dollar_risk)
  const parts: string[] = []
  if (Number.isFinite(anchorRr)) {
    const band = (rr: number) =>
      rr < 1 ? "<1R planned" : rr < 2 ? "1-2R planned" : "2R+ planned"
    const bandLabel = band(anchorRr)
    const peers = rows.filter((t) => {
      const r = Number(t.rr)
      return Number.isFinite(r) && band(r) === bandLabel
    })
    const s = statsForRows(peers, anchorId)
    parts.push(
      `Planned RR band ${bandLabel}: n=${s.n}, win rate ${s.winRate}, net $${s.net.toFixed(2)}`
    )
  }
  if (Number.isFinite(anchorRisk)) {
    const band =
      anchorRisk < 50
        ? "<$50 risk"
        : anchorRisk < 150
          ? "$50-149"
          : anchorRisk < 300
            ? "$150-299"
            : "$300+"
    const peers = rows.filter((t) => {
      const r = Number(t.dollar_risk)
      if (!Number.isFinite(r)) return false
      const b =
        r < 50 ? "<$50 risk" : r < 150 ? "$50-149" : r < 300 ? "$150-299" : "$300+"
      return b === band
    })
    const s = statsForRows(peers, anchorId)
    parts.push(
      `Dollar risk band ${band}: n=${s.n}, win rate ${s.winRate}, net $${s.net.toFixed(2)}`
    )
  }
  if (parts.length === 0) return "Risk management: planned RR / dollar risk not logged on anchor."
  return `Risk management vs history: ${parts.join("; ")}.`
}

export function buildAnchorRelativeComparisons(input: {
  anchor: Record<string, unknown>
  anchorTradeId: string
  populationLabel: string
  rows: DashboardPortfolioTradeRow[]
}): string {
  const { anchor, rows, anchorTradeId, populationLabel } = input
  const baseline = statsForRows(rows, anchorTradeId)

  const lines = [
    `ANCHOR-RELATIVE COMPARISONS (${populationLabel}):`,
    `Population baseline (excludes selected trade): n=${baseline.n}, priced=${baseline.priced}, win rate ${baseline.winRate}, net P&L $${baseline.net.toFixed(2)}.`,
    formatSlice(
      "Setup / strategy",
      anchor,
      rows,
      (t) => eqField(anchor, t, "strategy"),
      anchorTradeId
    ),
    formatSlice(
      "Session",
      anchor,
      rows,
      (t) => eqField(anchor, t, "session"),
      anchorTradeId
    ),
    formatSlice(
      "Instrument",
      anchor,
      rows,
      (t) =>
        String(anchor.ticker ?? "")
          .trim()
          .toUpperCase() ===
        String(t.ticker ?? "")
          .trim()
          .toUpperCase(),
      anchorTradeId
    ),
    formatSlice(
      "Emotion logged",
      anchor,
      rows,
      (t) => eqField(anchor, t, "emotion"),
      anchorTradeId
    ),
    formatSlice(
      "Plan adherence field",
      anchor,
      rows,
      (t) =>
        anchor.followed_plan != null &&
        String(t.followed_plan ?? "") === String(anchor.followed_plan ?? ""),
      anchorTradeId
    ),
    riskLine(anchor, rows, anchorTradeId),
    "Interpretation: retrospective slices use only trades in this population; later journal outcomes appear only in current_journal population or when explicitly asked.",
  ]

  return lines.join("\n")
}