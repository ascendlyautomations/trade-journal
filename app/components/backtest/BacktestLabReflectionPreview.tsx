"use client"

import ExpandableText from "@/app/components/ui/ExpandableText"

type BacktestLabReflectionPreviewProps = {
  trade: Record<string, unknown>
}

function line(label: string, value: string | null | undefined) {
  if (!value?.trim()) return null
  return (
    <p className="text-xs text-[color:var(--tt-text-secondary)] md:text-sm">
      <span className="tt-backtest-v2-muted">{label}:</span> {value}
    </p>
  )
}

export default function BacktestLabReflectionPreview({
  trade,
}: BacktestLabReflectionPreviewProps) {
  const confluences =
    String(trade.top_confluences ?? trade.notes ?? "").trim() || null
  const psychology = String(trade.psychology_notes ?? "").trim() || null
  const entryReasoning = String(trade.public_description ?? "").trim() || null
  const followed =
    trade.followed_plan === true
      ? "Yes"
      : trade.followed_plan === false
        ? "No"
        : null
  const mistake = String(trade.mistake_type ?? "").trim() || null

  const hasContent =
    confluences || psychology || entryReasoning || followed || mistake

  if (!hasContent) {
    return (
      <p className="tt-backtest-v2-muted text-xs">
        No reflection notes yet — edit trade to add confluences, psychology notes,
        plan follow-through, and lessons.
      </p>
    )
  }

  return (
    <div className="tt-backtest-v2-snapshot-card space-y-1">
      <p className="tt-backtest-v2-snapshot-label">Journal snapshot</p>
      {line("Entry / public notes", entryReasoning)}
      {confluences ? (
        <ExpandableText
          className="min-w-0 text-xs text-[color:var(--tt-text-secondary)]"
          label="Confluences:"
          stopPropagation
        >
          {confluences}
        </ExpandableText>
      ) : null}
      {psychology ? (
        <ExpandableText
          className="min-w-0 text-xs text-[color:var(--tt-text-secondary)]"
          label="Psychology / lessons:"
          stopPropagation
        >
          {psychology}
        </ExpandableText>
      ) : null}
      {line("Followed plan", followed)}
      {line("Mistake type", mistake)}
    </div>
  )
}
