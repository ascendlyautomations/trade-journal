import assert from "node:assert/strict"
import { describe, it, beforeEach, afterEach } from "node:test"
import {
  clearDashboardDestinationAccountFilterSeed,
  consumeDashboardDestinationAccountFilterSeed,
  writeDashboardDestinationAccountFilterSeed,
} from "./dashboardDestinationAccountFilterSeed.ts"

describe("dashboardDestinationAccountFilterSeed", () => {
  const storage = new Map<string, string>()

  beforeEach(() => {
    clearDashboardDestinationAccountFilterSeed()
    storage.clear()
    ;(globalThis as { window?: Window }).window = {
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value)
        },
        removeItem: (key: string) => {
          storage.delete(key)
        },
      },
    } as unknown as Window
  })

  afterEach(() => {
    clearDashboardDestinationAccountFilterSeed()
    delete (globalThis as { window?: Window }).window
  })

  it("writes and consumes a one-shot account filter", () => {
    writeDashboardDestinationAccountFilterSeed("copygroup:alpha")
    const first = consumeDashboardDestinationAccountFilterSeed()
    assert.deepEqual(first, { accountFilter: "copygroup:alpha" })
    const second = consumeDashboardDestinationAccountFilterSeed()
    assert.equal(second, null)
  })
})