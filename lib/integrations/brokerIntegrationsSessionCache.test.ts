import assert from "node:assert/strict"
import test from "node:test"
import {
  clearBrokerIntegrationsSessionCache,
  loadBrokerConnectionsCached,
  readBrokerConnectionsCache,
  writeBrokerConnectionAccountsCache,
  readBrokerConnectionAccountsCache,
  invalidateBrokerConnectionAccountsCache,
} from "./brokerIntegrationsSessionCache.ts"

test("broker connections cache dedupes concurrent fetch via single flight", async () => {
  clearBrokerIntegrationsSessionCache()
  const userId = "user-cache-test"
  let fetchCount = 0
  const fetch = async () => {
    fetchCount += 1
    await new Promise((r) => setTimeout(r, 15))
    return { connections: [{ id: "c1" }] }
  }
  const [a, b] = await Promise.all([
    loadBrokerConnectionsCached({ userId, provider: "tradovate", fetch }),
    loadBrokerConnectionsCached({ userId, provider: "tradovate", fetch }),
  ])
  assert.equal(fetchCount, 1)
  assert.deepEqual(a, b)
  const hit = readBrokerConnectionsCache<typeof a>(userId, "tradovate")
  assert.deepEqual(hit, a)
  clearBrokerIntegrationsSessionCache(userId)
})

test("broker connection accounts cache invalidates per connection", () => {
  clearBrokerIntegrationsSessionCache()
  const userId = "user-acct-test"
  writeBrokerConnectionAccountsCache(userId, "conn-1", { accounts: [1] })
  writeBrokerConnectionAccountsCache(userId, "conn-2", { accounts: [2] })
  assert.ok(readBrokerConnectionAccountsCache(userId, "conn-1"))
  invalidateBrokerConnectionAccountsCache(userId, "conn-1")
  assert.equal(readBrokerConnectionAccountsCache(userId, "conn-1"), null)
  assert.ok(readBrokerConnectionAccountsCache(userId, "conn-2"))
  clearBrokerIntegrationsSessionCache()
})