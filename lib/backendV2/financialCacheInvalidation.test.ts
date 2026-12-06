import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import {
  clearPropFirmBootstrapCache,
  getPropFirmBootstrapInvalidateEpoch,
  invalidatePropFirmBootstrap,
  writePropFirmBootstrapCache,
} from "./propFirmBootstrapCache.ts"
import { decodePropFirmBootstrapV1 } from "./propFirmBootstrapContracts.ts"
import { invalidateBackendV2FinancialCaches } from "./financialCacheInvalidation.ts"
import {
  getPropFirmExpenseCacheGeneration,
  invalidatePropFirmExpenseCache,
} from "../propFirmExpenses.ts"
import { getWithdrawalsLedgerGeneration } from "../withdrawalsLedgerInvalidate.ts"

const fixtureBootstrap = decodePropFirmBootstrapV1({
  meta: { contract_version: "v1", server_time: "2026-01-01T00:00:00.000Z", viewer_id: "u1" },
  data: { accounts: [], payout_cycles: [], achievements: [], trades: [] },
})

test("invalidatePropFirmBootstrap bumps invalidate epoch", () => {
  clearPropFirmBootstrapCache()
  writePropFirmBootstrapCache("u1", fixtureBootstrap, "rpc")
  const before = getPropFirmBootstrapInvalidateEpoch()
  invalidatePropFirmBootstrap("u1")
  assert.ok(getPropFirmBootstrapInvalidateEpoch() > before)
})

test("financial invalidation wires prop firm, expenses, and ledger", async () => {
  clearPropFirmBootstrapCache()
  writePropFirmBootstrapCache("u1", fixtureBootstrap, "rpc")
  const ledgerBefore = getWithdrawalsLedgerGeneration()
  const expenseBefore = getPropFirmExpenseCacheGeneration()
  invalidateBackendV2FinancialCaches("u1", [
    "prop_firm_bootstrap",
    "expenses",
    "withdrawals_ledger",
  ])
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.ok(getPropFirmBootstrapInvalidateEpoch() > 0)
  assert.ok(getWithdrawalsLedgerGeneration() > ledgerBefore)
  assert.ok(getPropFirmExpenseCacheGeneration() > expenseBefore)
})

test("trade and account cache invalidation references financial module", () => {
  const src = readFileSync(new URL("../appDataCache.ts", import.meta.url), "utf8")
  assert.match(src, /financialCacheInvalidation/)
  assert.match(src, /notifyBackendV2FinancialInvalidated/)
})

test("prop firm page reloads bootstrap on invalidate epoch", () => {
  const src = readFileSync(
    new URL("../../app/(app)/analytics/propfirm/page.tsx", import.meta.url),
    "utf8"
  )
  assert.match(src, /getPropFirmBootstrapInvalidateEpoch/)
  assert.match(src, /propFirmBootstrapInvalidateEpoch/)
})