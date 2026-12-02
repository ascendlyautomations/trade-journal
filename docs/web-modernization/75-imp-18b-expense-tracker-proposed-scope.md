# IMP-18B — Expense Tracker Web V2 (Proposed Scope)

**Route:** `/prop-firm-expenses`  
**Status:** Implemented — verification pending ([80-imp-18b](./80-imp-18b-expense-tracker-web-v2-report.md))

## Objective

Pass 1 V2 for prop-firm expense tracker with **TraxsPro gate parity** vs iOS.

## Data path (preserve)

- `prop_firm_expenses`, `tracker_income`, `prop_firm_expense_settings`, assignments  
- `useWithdrawalsHistory` synthetic income  
- Server: `traxpro_assert_feature_access(..., 'prop_firm')` on writes

## In scope

- `data-tt-expense-tracker-v2` + canvas  
- Client TraxsPro gate + preview sample (mirror `PropFirmExpensesHomeRouteView`)  
- Preserve: tax year, categories, recurrence, breakdowns, CSV export modals  
- Optional component split (presentation only)

## Out of scope

- Schema / RPC changes  
- Affiliate or withdrawals UI (IMP-18A)  
- Auto `account_purchase` pipeline

## Gap vs native

- Web today: **full UI for free users**; mutations fail server-side — must fix in 18B

## Dependencies

- IMP-18A recommended first (stable withdrawal history UX; not hard dependency)

## Acceptance

- Free user sees gate/preview, not silent write failures  
- TraxPro user full workflow RTV