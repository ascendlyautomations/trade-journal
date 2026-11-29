import Foundation

/// Static example transcripts only — never loaded from journal or API.
nonisolated enum AICoachSamplePreviewCatalog {
    static func messages(for coach: AICoachKind) -> [TradeAIMessage] {
        switch coach {
        case .individualTrade:
            return individualTradeTranscript
        case .generalTrade:
            return generalTradeTranscript
        case .psychology:
            return psychologyTranscript
        }
    }

    private static let individualTradeTranscript: [TradeAIMessage] = [
        TradeAIMessage(
            id: "sample.individual.q1",
            role: .user,
            content: "How did my execution compare to my recent NQ winners?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -240)
        ),
        TradeAIMessage(
            id: "sample.individual.a1",
            role: .assistant,
            content: """
            **Verdict:** Solid result with slightly early profit-taking.

            **This trade (NQ long):** +$420 · **2.4R** realized · **42 min** hold · stop honored.

            **Your last 20 NQ winners (sample journal):**
            - Avg win: **+$385** (you beat average by ~9%)
            - Avg hold on winners: **58 min** (you exited **16 min earlier**)
            - Avg winner R: **2.1R** (this trade was **+0.3R** above trend)

            **What worked:** You sized consistently with your 1% risk rule and took partials only after price reclaimed VWAP.

            **Improvement:** On similar A+ setups, your data shows **+0.4R** more when you trail under the 5m structure instead of flattening at the first liquidity poke.
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -238)
        ),
        TradeAIMessage(
            id: "sample.individual.q2",
            role: .user,
            content: "Was my stop placement appropriate for this session?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -120)
        ),
        TradeAIMessage(
            id: "sample.individual.a2",
            role: .assistant,
            content: """
            **Verdict:** Stop was appropriate for NY morning volatility.

            - Structural stop: **8.5 pts** below entry (below pullback low + buffer)
            - Median stop on your winning NQ trades: **9.2 pts**
            - Max adverse excursion on this trade: **-4.1 pts** (well inside risk)

            You avoided the common pattern where stops sit inside the prior 5m wick — that mistake shows up in **38%** of your sample losers.

            **Next session:** If opening drive extends >1.2× ATR before 10:00 ET, consider the wider stop template you use on trend days (avg **+0.6R** improvement in backtested sample set).
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -118)
        ),
    ]

    private static let generalTradeTranscript: [TradeAIMessage] = [
        TradeAIMessage(
            id: "sample.general.q1",
            role: .user,
            content: "What's hurting my expectancy this month?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -300)
        ),
        TradeAIMessage(
            id: "sample.general.a1",
            role: .assistant,
            content: """
            **Portfolio snapshot (sample · last 30 days):**
            - **47 trades** · **51%** win rate · **1.35** profit factor
            - Net P&L: **+$2,840** · Avg R: **+0.18R** per trade

            **Primary drag:** Afternoon session (12:30–15:00 ET)
            - **14 trades** · **29%** win rate · **-$1,120** net
            - Avg loser **-1.1R** vs morning avg loser **-0.7R**

            **Secondary drag:** Re-entries after first scratch within 15 minutes (**-0.9R** expectancy on 9 samples).

            **Strength:** London–NY overlap longs on index futures — **68%** win rate, **+0.42R** avg.

            **Focus this week:** Hard cap of **2** afternoon trades unless morning P&L is green; your sample data shows **+$640/mo** lift when that rule is followed.
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -297)
        ),
        TradeAIMessage(
            id: "sample.general.q2",
            role: .user,
            content: "Which setup has the best risk-adjusted returns right now?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -180)
        ),
        TradeAIMessage(
            id: "sample.general.a2",
            role: .assistant,
            content: """
            **Top setup (sample): Opening Range Break — long bias**
            - **22 trades** · **64%** win rate · **2.05** profit factor
            - Avg winner **+1.8R** · Avg loser **-0.85R**
            - Best when **VIX < 18** and prior day closed in upper half of range

            **Runner-up:** Mean reversion to VWAP (midday) — profitable only on **small size** (under 0.5% risk); full size drops PF to **0.92**.

            **Avoid:** Counter-trend shorts first hour after gap up >0.6% (**12 samples**, **17%** win rate).

            Use ORB longs as your A-setup until afternoon stats improve — sample journal shows **+18%** monthly P&L when ORB gets **≥60%** of daily risk budget.
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -177)
        ),
    ]

    private static let psychologyTranscript: [TradeAIMessage] = [
        TradeAIMessage(
            id: "sample.psychology.q1",
            role: .user,
            content: "Why do I tend to overtrade after two green days?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -360)
        ),
        TradeAIMessage(
            id: "sample.psychology.a1",
            role: .assistant,
            content: """
            **Pattern (sample · last 90 days):**
            After **2+ consecutive green days**, your trade count jumps **+47%** on day 3 while win rate falls from **54% → 41%**.

            Check-in signals on those days:
            - **Sleep < 7h** reported **62%** of the time
            - **Confidence 8–10** self-rating (overconfidence bucket)
            - **Stress 6+** on **71%** of overtrading days

            **Performance impact:** Day-3 after streaks averages **-$380** vs flat **+$95** on non-streak days.

            **Recommendation:** Pre-market rule — max **3** trades on day 3 of a streak unless sleep ≥ 7h **and** plan written before open. Sample adherence shows **+$1,050/quarter** improvement.
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -355)
        ),
        TradeAIMessage(
            id: "sample.psychology.q2",
            role: .user,
            content: "How can I reset after a revenge trade?",
            promptKey: "custom",
            createdAt: sampleDate(offset: -200)
        ),
        TradeAIMessage(
            id: "sample.psychology.a2",
            role: .assistant,
            content: """
            **Your sample data after tagged revenge entries:**
            - **68%** lead to a second impulsive trade within **20 min**
            - Combined revenge pairs average **-1.6R** per episode

            **Reset protocol that worked in sample logs:**
            1. **15-minute** hard stop (timer, leave desk)
            2. One-sentence journal: *“What rule did I break?”*
            3. Return only if next setup is **A-grade** on written plan

            When you followed all three steps, **82%** of sessions ended green vs **31%** when you skipped the timer.

            Pair this with your existing daily check-in — on high-stress mornings, enable “max 2 trades until lunch” (sample shows **-0.8R** reduction in tail losses).
            """,
            promptKey: "sample",
            createdAt: sampleDate(offset: -195)
        ),
    ]

    private static func sampleDate(offset seconds: TimeInterval) -> Date {
        Date(timeIntervalSince1970: 1_735_000_000 + seconds)
    }
}