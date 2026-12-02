"use client"

/**
 * Owner "Compared to Your Trades" — native uses rpc_v1_trade_detail_owner_comparison.
 * Web Pass 1 documents the gap (FIND-03A-010); no new analytics or RPC wiring.
 */
export default function JournalTradeDetailComparison() {
  return (
    <section className="tt-trade-detail-v2-section">
      <h2 className="tt-trade-detail-v2-section-title">Compared to your trades</h2>
      <p className="tt-trade-detail-v2-muted text-sm leading-relaxed">
        Cohort comparison analytics are available in the TradeTraxs iOS journal detail
        today. Web Pass 1 preserves existing trade data and does not add new
        comparison calculations. This section will connect to the established owner
        comparison contract in a later pass.
      </p>
    </section>
  )
}