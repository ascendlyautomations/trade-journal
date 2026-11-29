import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildPsychologyCoachRequestScope,
  resolveCopyTradingAllAccountIds,
} from "./buildPsychologyCoachRequestScope"
import type { PsychologyAnalyticsScopePrefs } from "./psychologyAnalyticsScopePrefs"

describe("buildPsychologyCoachRequestScope", () => {
  const groups = [
    {
      id: "g1",
      name: "Group A",
      accountIds: ["acc-a", "acc-b"],
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "g2",
      name: "Group B",
      accountIds: ["acc-c"],
      createdAt: "",
      updatedAt: "",
    },
  ]

  it("resolves copy group account ids for portfolio scope", () => {
    const prefs: PsychologyAnalyticsScopePrefs = {
      timeFilter: "30d",
      accountFilter: "copygroup:g1",
      accountTypeFilter: "all",
      showPublicOnly: false,
    }
    const built = buildPsychologyCoachRequestScope({
      prefs,
      scopeLabel: "Copy group",
      copyGroups: groups,
    })
    assert.deepEqual(built.copyGroupAccountIds, ["acc-a", "acc-b"])
    assert.deepEqual(built.portfolioScope?.accountIds, ["acc-a", "acc-b"])
  })

  it("resolves copy-trading-all account ids", () => {
    assert.deepEqual(resolveCopyTradingAllAccountIds(groups), [
      "acc-a",
      "acc-b",
      "acc-c",
    ])
    const prefs: PsychologyAnalyticsScopePrefs = {
      timeFilter: "all",
      accountFilter: "copy-trading-all",
      accountTypeFilter: "all",
      showPublicOnly: false,
    }
    const built = buildPsychologyCoachRequestScope({
      prefs,
      copyGroups: groups,
    })
    assert.deepEqual(built.copyTradingAllAccountIds, ["acc-a", "acc-b", "acc-c"])
    assert.ok(Array.isArray(built.portfolioScope?.accountIds))
  })
})