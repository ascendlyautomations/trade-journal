# IMP-18A — Trading Payouts Web V2 (Proposed Scope)

**Route:** `/withdrawals`, `/withdrawals/[itemId]`  
**Create:** `/create/withdrawal` (preserve; token pass if touched)  
**Status:** Implemented — verification pending (IMP-18A Pass 1; see [78-imp-18a](./78-imp-18a-withdrawals-web-v2-report.md))

## Objective

Pass 1 V2 presentation for **trading journal payouts** (ledger + prop cycles + achievements), not affiliate commissions.

## Distinction

| Route | Product |
|-------|---------|
| `/withdrawals` | **IMP-18A** — `account_payout_entries`, cycles, achievements |
| `/payouts` | Affiliate Stripe — **out of scope** |

## Data path (preserve)

- `useWithdrawalsHistory` → `payoutHistory` / `accountPayoutEntry` / `propfirmPayoutCycles`  
- Mutations and invalidation unchanged

## In scope

- `data-tt-withdrawals-v2` + canvas CSS  
- Nav/label clarity: “Trading payouts” / “Withdrawal history” vs affiliate (sidebar id `payouts` → label fix)  
- Three appearances; sidebar expanded/collapsed RTV  
- Detail + create flows visually aligned with playbook

## Out of scope

- New RPCs  
- Prop firm record-payout UX (stays `/analytics/propfirm`)  
- Copy-trading scope on list (native has; web defer P3)

## Native parity reference

- `PayoutsScreenView.swift`, `WithdrawalDetailView.swift`, `WithdrawalFlowView.swift`

## Acceptance

- No regression in prop-firm-expenses income bridge (`useWithdrawalsHistory` contract stable)