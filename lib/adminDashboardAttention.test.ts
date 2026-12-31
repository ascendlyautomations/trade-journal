import assert from "node:assert/strict"
import test from "node:test"
import {
  ADMIN_ATTENTION_ITEMS,
  adminAttentionNeedsAction,
  buildAdminAttentionRows,
} from "./adminDashboardAttention.ts"
import type { AdminNavCountKey, AdminNavCountsMap } from "./adminNavCounts.ts"

test("attention config covers eight operational queues with admin routes", () => {
  assert.equal(ADMIN_ATTENTION_ITEMS.length, 8)
  const hrefs = ADMIN_ATTENTION_ITEMS.map((i) => i.href)
  assert.ok(hrefs.includes("/admin/support"))
  assert.ok(hrefs.includes("/admin/payout-requests") === false)
})

test("buildAdminAttentionRows prioritizes actionable counts", () => {
  const map: Partial<AdminNavCountsMap> = {
    supportUnviewed: { kind: "ready", value: 0 },
    csvSupportNew: { kind: "ready", value: 2 },
    contentReportsOpen: { kind: "ready", value: 5 },
    affiliateApplicationsPending: { kind: "loading" },
    bugReportsOpen: { kind: "unavailable" },
    featureRequestsOpen: { kind: "ready", value: 1 },
    feedbackUnviewed: { kind: "ready", value: 0 },
    reviewsPending: { kind: "ready", value: 0 },
  }
  const getCount = (key: AdminNavCountKey) =>
    map[key] ?? { kind: "unavailable" as const }

  const rows = buildAdminAttentionRows(getCount)
  assert.equal(rows[0].item.id, "content-reports")
  assert.equal(rows[1].item.id, "csv-support")
  assert.equal(adminAttentionNeedsAction(rows[0]), true)
  assert.equal(rows.at(-1)?.item.id, "bug-reports")
})