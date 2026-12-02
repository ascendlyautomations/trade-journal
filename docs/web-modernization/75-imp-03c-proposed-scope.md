# IMP-03C — Trade Detail Pass 1 (Proposed Scope)

**Status:** Proposed — **not implemented**  
**Preflight:** [23-imp-03a-trades-ecosystem-preflight.md](./23-imp-03a-trades-ecosystem-preflight.md)  
**PO authorization:** Pass 1 closure package 2025-12-01

## Objective

Modernize **`/trade/[id]`** with `data-tt-trade-detail-v2`, desktop **owner journal** experience, and close **FIND-03A-003** (desktop owner actions missing).

## In scope

- V2 canvas + three appearances  
- Desktop owner: Edit, Delete, Share, Copy Link, Vault, Trade AI (entitlement-gated)  
- Journal blocks: stats, psychology/setup (reuse or extract from `TradesPageTradeCard`)  
- Private copy-link confirm flow (FIND-03A-013)  
- Mobile owner: psychology/setup; PO decision on owner comments on public trades  
- Preserve: `readTradeDetail` / `writeTradeDetail`, RLS, no RPC changes

## Out of scope (default)

- Desktop trades list modal → route unification (P2)  
- Comparison RPC UI (FIND-03A-010) — **optional** with PO waiver  
- `tradeDetail` bootstrap V2 flags  
- Shell/sidebar changes

## Primary files

- `app/trade/[id]/TradeDetailPageClient.tsx`  
- `app/components/mobile/trade/MobileWebTradeDetailSurface.tsx`  
- New: `tradeDetailV2Canvas.css`, optional layout components  

## Dependencies

- BUILD-01 ✓ (complete)  
- IMP-03B/D complete (presentation patterns)

## Acceptance

- Playbook Stage 4: build, lint touched, appearances, owner vs visitor matrix  
- No open Class A FIND-03A-003 without waiver