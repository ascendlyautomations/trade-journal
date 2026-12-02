"use client"

import ExpandableText from "@/app/components/ui/ExpandableText"
import { tradeHasJournalPsychology } from "@/lib/tradeDetailJournalPresentation"

export default function JournalTradeDetailPsychology({
  trade,
}: {
  trade: Record<string, unknown>
}) {
  if (!tradeHasJournalPsychology(trade)) return null

  return (
    <section className="tt-trade-detail-v2-section space-y-2">
      <h2 className="tt-trade-detail-v2-section-title">Psychology</h2>
      {trade.confidence != null && trade.confidence !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Confidence</span>
          {String(trade.confidence)}
        </p>
      ) : null}
      {trade.emotion != null && String(trade.emotion).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Emotion</span>
          {String(trade.emotion)}
        </p>
      ) : null}
      {trade.followed_plan != null ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Followed plan</span>
          {trade.followed_plan ? "Yes" : "No"}
        </p>
      ) : null}
      {trade.market_condition != null &&
      String(trade.market_condition).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Market</span>
          {String(trade.market_condition)}
        </p>
      ) : null}
      {trade.timeframe != null && String(trade.timeframe).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Timeframe</span>
          {String(trade.timeframe)}
        </p>
      ) : null}
      {trade.news_event != null ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">News event</span>
          {trade.news_event ? "Yes" : "No"}
        </p>
      ) : null}
      {trade.mistake_type != null && String(trade.mistake_type).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Mistake</span>
          {String(trade.mistake_type)}
        </p>
      ) : null}
      {trade.trade_type != null && String(trade.trade_type).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Trade type</span>
          {String(trade.trade_type)}
        </p>
      ) : null}
      {trade.psychology_notes != null &&
      String(trade.psychology_notes).trim() !== "" ? (
        <ExpandableText
          className="tt-trade-detail-v2-field"
          label="Psychology notes"
          stopPropagation
        >
          {String(trade.psychology_notes)}
        </ExpandableText>
      ) : null}
      {trade.top_confluences != null &&
      String(trade.top_confluences).trim() !== "" ? (
        <p className="tt-trade-detail-v2-field">
          <span className="tt-trade-detail-v2-field-label">Confluences</span>
          {String(trade.top_confluences)}
        </p>
      ) : null}
    </section>
  )
}