# Tablet web (768–1023px) — known issues (Phase 1)

**Policy:** Desktop layout continues to activate at `md` (768px). Tab bar remains phone-only (`max-width: 767px`). Tablet behavior is documented here for Phase 2+; global breakpoint changes were intentionally deferred to avoid regressing desktop v2.

## Observed gaps

| Area | Phone (≤767) | Tablet (768–1023) | Desktop (≥1024) |
|------|--------------|-------------------|-------------------|
| Bottom tab bar | Five-tab `MobileWebTabBar` | Hidden | Hidden |
| Messages inbox | `MobileWebMessagesInbox` | `MessagesConversationList` (`md`–`lg`) | Desktop split workspace |
| Dashboard filters | `TradeFilterBar` mobile rows | `DashboardV2FilterBar` | `DashboardV2FilterBar` |
| Trade Rooms | `MobileWebTradeRoomsHome` | Mixed v2 columns | Three-column workspace |

## Follow-up (not Phase 1)

- Decide whether tablet should use phone chrome (tab bar + mobile surfaces) through 1023px, or a dedicated compact desktop layout.
- Messages: avoid the mid breakpoint list variant feeling like “desktop inbox in a phone width.”
- Dashboard: consider filter sheet on tablet if toolbar density is too high.