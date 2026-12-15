import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { clearManualImportPreviewHoldForOwner } from "./tradovateManualImportHold"

type Row = {
  provider_sync_state: Record<string, unknown> | null
}

function mockSupabase(handlers: {
  mappingOwned: boolean
  syncRow: Row | null
  updates: Array<Record<string, unknown>>
}) {
  return {
    from(table: string) {
      assert.equal(table, "broker_integration_accounts")
      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    eq() {
                      return {
                        eq() {
                          return {
                            maybeSingle: async () => ({
                              data: handlers.mappingOwned ? { id: "map-1" } : null,
                              error: null,
                            }),
                          }
                        },
                      }
                    },
                  }
                },
              }
            },
          }
        },
      }
    },
    _syncFrom() {
      return {
        select() {
          return {
            eq(_col: string, _val: string) {
              return {
                eq() {
                  return {
                    maybeSingle: async () => ({
                      data: handlers.syncRow,
                      error: null,
                    }),
                  }
                },
              }
            },
          }
        },
        update(patch: Record<string, unknown>) {
          return {
            eq() {
              return {
                eq() {
                  return {
                    eq() {
                      return {
                        select() {
                          return {
                            maybeSingle: async () => {
                              handlers.updates.push(patch)
                              return {
                                data: handlers.syncRow ? { broker_integration_account_id: "map-1" } : null,
                                error: null,
                              }
                            },
                          }
                        },
                      }
                    },
                  }
                },
              }
            },
          }
        },
      }
    },
  }
}

describe("clearManualImportPreviewHoldForOwner", () => {
  it("returns not_owned when mapping does not belong to user", async () => {
    const client = mockSupabase({
      mappingOwned: false,
      syncRow: { provider_sync_state: { manualImportHoldUntil: new Date().toISOString() } },
      updates: [],
    }) as never

    const result = await clearManualImportPreviewHoldForOwner(client, {
      userId: "user-a",
      connectionId: "conn-a",
      mappingId: "map-1",
    })
    assert.equal(result, "not_owned")
  })

  it("scopes sync update to owner when mapping is owned", async () => {
    const updates: Array<Record<string, unknown>> = []
    const holdUntil = new Date(Date.now() + 60_000).toISOString()
    const base = {
      mappingOwned: true,
      syncRow: {
        provider_sync_state: {
          manualImportHoldUntil: holdUntil,
          manualImportPreviewLifecycleKeys: ["k1"],
        },
      },
      updates,
    }

    const client = {
      from(table: string) {
        if (table === "broker_integration_accounts") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: async () => ({ data: { id: "map-1" }, error: null }),
                    }),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === "broker_integration_account_sync") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: base.syncRow, error: null }),
                }),
              }),
            }),
            update: (patch: Record<string, unknown>) => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => {
                        updates.push(patch)
                        return { data: { broker_integration_account_id: "map-1" }, error: null }
                      },
                    }),
                  }),
                }),
              }),
            }),
          }
        }
        throw new Error(`unexpected table ${table}`)
      },
    } as never

    const result = await clearManualImportPreviewHoldForOwner(client, {
      userId: "user-a",
      connectionId: "conn-a",
      mappingId: "map-1",
    })
    assert.equal(result, "updated")
    assert.equal(updates.length, 1)
    const state = updates[0]!.provider_sync_state as Record<string, unknown>
    assert.equal(state.manualImportHoldUntil, undefined)
    assert.equal(state.manualImportPreviewLifecycleKeys, undefined)
  })
})