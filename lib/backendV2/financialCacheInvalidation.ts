import { invalidatePropFirmBootstrap } from "./propFirmBootstrapCache.ts"
import { invalidateWithdrawalsLedger } from "../withdrawalsLedgerInvalidate.ts"

export const FINANCIAL_INVALIDATION_EVENT = "tj-financial-invalidation"

export type FinancialInvalidationScope =
  | "prop_firm_bootstrap"
  | "expenses"
  | "withdrawals_ledger"
  | "payout_assignments"

/**
 * Targeted P2/E2 financial cache bumps — no journal/social global clears.
 */
export function invalidateBackendV2FinancialCaches(
  userId?: string | null,
  scopes: FinancialInvalidationScope[] = [
    "prop_firm_bootstrap",
    "expenses",
    "withdrawals_ledger",
    "payout_assignments",
  ]
): void {
  const normalizedScopes = new Set(scopes)
  if (normalizedScopes.has("prop_firm_bootstrap") && userId) {
    invalidatePropFirmBootstrap(userId)
  }
  if (normalizedScopes.has("withdrawals_ledger")) {
    invalidateWithdrawalsLedger()
  }
  if (normalizedScopes.has("expenses")) {
    void import("../propFirmExpenses.ts")
      .then(({ invalidatePropFirmExpenseCache }) => invalidatePropFirmExpenseCache())
      .catch(() => {})
  }
  if (normalizedScopes.has("payout_assignments")) {
    void import("../propFirmPayoutAssignments.ts")
      .then(({ invalidatePropFirmPayoutAssignmentsCache }) =>
        invalidatePropFirmPayoutAssignmentsCache()
      )
      .catch(() => {})
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(FINANCIAL_INVALIDATION_EVENT, {
        detail: { userId: userId ?? null, scopes: [...normalizedScopes] },
      })
    )
  }
}