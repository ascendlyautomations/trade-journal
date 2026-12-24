"use client"

import TradesPageTradeCard from "@/app/components/TradesPageTradeCard"
import BacktestLabReflectionPreview from "@/app/components/backtest/BacktestLabReflectionPreview"
import {
  backtestTradeDocumentationGaps,
  formatBacktestDocumentationGapLabels,
  isBacktestTradeReviewed,
  isExplicitlyUnreviewedTrade,
} from "@/lib/backtestLabReview"

export type BacktestLabReviewTradeCardProps = {
  trade: Record<string, unknown> & { id: string }
  shareProfile?: { referral_code?: string | null } | null
  onEdit: (trade: Record<string, unknown>) => void
  onDelete: (tradeId: string) => void
  onSendClick: (trade: Record<string, unknown>) => void
  onAnalyze?: (trade: Record<string, unknown>) => void
  onImageClick: (imageUrl: string) => void
  onToggleReviewed: (tradeId: string, reviewed: boolean) => void
  reviewBusy?: boolean
}

export default function BacktestLabReviewTradeCard({
  trade,
  shareProfile,
  onEdit,
  onDelete,
  onSendClick,
  onAnalyze,
  onImageClick,
  onToggleReviewed,
  reviewBusy = false,
}: BacktestLabReviewTradeCardProps) {
  const reviewed = isBacktestTradeReviewed(trade)
  const explicitUnreviewed = isExplicitlyUnreviewedTrade(trade)
  const gaps = backtestTradeDocumentationGaps(trade)
  const gapLabel = formatBacktestDocumentationGapLabels(gaps)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 px-0.5">
        {reviewed ? (
          <span className="backtest-lab-review-badge backtest-lab-review-badge--reviewed">
            Reviewed
          </span>
        ) : explicitUnreviewed ? (
          <span className="backtest-lab-review-badge backtest-lab-review-badge--needs">
            Needs review
          </span>
        ) : (
          <span className="backtest-lab-review-badge backtest-lab-review-badge--neutral">
            Not marked reviewed
          </span>
        )}
        {gaps.length > 0 ? (
          <span className="backtest-lab-review-badge backtest-lab-review-badge--incomplete">
            Incomplete: {gapLabel}
          </span>
        ) : null}
        <div className="tt-backtest-v2-review-actions ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            disabled={reviewBusy}
            onClick={() => onEdit(trade)}
            className="tt-backtest-v2-btn-secondary disabled:opacity-50"
          >
            Edit & reflect
          </button>
          {reviewed ? (
            <button
              type="button"
              disabled={reviewBusy}
              onClick={() => onToggleReviewed(String(trade.id), false)}
              className="tt-backtest-v2-btn-secondary disabled:opacity-50"
            >
              Mark needs review
            </button>
          ) : (
            <button
              type="button"
              disabled={reviewBusy}
              onClick={() => onToggleReviewed(String(trade.id), true)}
              className="tt-backtest-v2-btn-primary disabled:opacity-50"
            >
              Mark reviewed
            </button>
          )}
        </div>
      </div>

      <BacktestLabReflectionPreview trade={trade} />

      <TradesPageTradeCard
        trade={trade}
        shareProfile={shareProfile}
        onEdit={onEdit}
        onDelete={onDelete}
        onSendClick={onSendClick}
        onAnalyze={onAnalyze}
        onImageClick={onImageClick}
      />
    </div>
  )
}
