import { describe, it } from "node:test"
import { buildAccountFilterKeyFromRow, buildAccountFilterOptionsFromRows, buildTradeAccountFilterKey, formatAccountBalanceForDisplay, formatAccountLabelForDisplay, formatAccountNameWithSizeDisplay, formatTradeAccountDisplay, formatTradeAccountNameSizeLine, formatTradingAccountSelectorLabel, ownerDropdownAccountNumberTail, resolveTradeAccountName, sortAccountFilterOptionsForDisplay, tradeMatchesAccountFilter, } from "./tradeAccountDisplay.ts"
import assert from "node:assert/strict"

describe("formatAccountBalanceForDisplay", () => {
  it("abbreviates thousands", () => {
    assert.equal(formatAccountBalanceForDisplay(50000), "50k")
    assert.equal(formatAccountBalanceForDisplay("100000"), "100k")
    assert.equal(formatAccountBalanceForDisplay("150000"), "150k")
    assert.equal(formatAccountBalanceForDisplay("25000"), "25k")
    assert.equal(formatAccountBalanceForDisplay("300000"), "300k")
    assert.equal(formatAccountBalanceForDisplay("50K"), "50k")
  })

  it("leaves non-numeric unchanged", () => {
    assert.equal(
      formatAccountBalanceForDisplay("Personal Account"),
      "Personal Account"
    )
    assert.equal(formatAccountBalanceForDisplay("999"), "999")
  })
})

describe("formatAccountLabelForDisplay", () => {
  it("abbreviates trailing balance", () => {
    assert.equal(formatAccountLabelForDisplay("My Sim 25000"), "My Sim 25k")
    assert.equal(
      formatAccountLabelForDisplay("Personal Account"),
      "Personal Account"
    )
  })
})

describe("formatAccountNameWithSizeDisplay", () => {
  it("combines name and size with k abbreviation", () => {
    assert.equal(
      formatAccountNameWithSizeDisplay("Tradovate", "50000"),
      "Tradovate 50k"
    )
    assert.equal(
      formatAccountNameWithSizeDisplay("My Sim 25000", null),
      "My Sim 25k"
    )
  })
})

describe("resolveTradeAccountName", () => {
  it("prefers linked account row", () => {
    assert.equal(
      resolveTradeAccountName(
        { account_name: "Stale Name", account_id: "acc-1" },
        { name: "Live Account" }
      ),
      "Live Account"
    )
  })

  it("falls back to trade field", () => {
    assert.equal(
      resolveTradeAccountName({ account_name: "Cached Name" }, null),
      "Cached Name"
    )
  })
})

describe("buildAccountFilterKeyFromRow", () => {
  it("uses account row fields", () => {
    assert.equal(
      buildAccountFilterKeyFromRow({
        id: "uuid-1",
        name: "Main",
        account_size: "50000",
      }),
      "Main|50000|uuid-1"
    )
  })
})

describe("buildAccountFilterOptionsFromRows", () => {
  it("includes visible accounts with zero trades", () => {
    const options = buildAccountFilterOptionsFromRows([
      {
        id: "a1",
        name: "Empty Sim",
        account_size: "25000",
        mode: "sim",
        show_in_account_dropdowns: true,
      },
      {
        id: "a2",
        name: "Archived",
        account_size: "50000",
        show_in_account_dropdowns: false,
      },
    ])
    assert.equal(options.length, 1)
    assert.equal(options[0].value, "Empty Sim|25000|a1")
    assert.equal(options[0].label, "Empty Sim · 25K")
    assert.equal(options[0].labelSecondary, "25K")
    assert.equal(options[0].accountType, "sim")
  })

  it("lists active accounts before view-only in filter dropdowns", () => {
    const options = buildAccountFilterOptionsFromRows([
      {
        id: "vo",
        name: "Archive",
        account_size: "50000",
        mode: "live",
        show_in_account_dropdowns: true,
        can_add_trades: false,
      },
      {
        id: "a1",
        name: "Alpha",
        account_size: "25000",
        mode: "sim",
        show_in_account_dropdowns: true,
        can_add_trades: true,
      },
      {
        id: "a2",
        name: "Beta",
        account_size: "25000",
        mode: "sim",
        show_in_account_dropdowns: true,
        can_add_trades: true,
      },
    ])
    assert.equal(options[0].readOnly, false)
    assert.equal(options[1].readOnly, false)
    assert.equal(options[2].readOnly, true)
    assert.match(options[2].label, /View Only/)
  })

  it("badges view-only accounts in filter labels", () => {
    const options = buildAccountFilterOptionsFromRows([
      {
        id: "a1",
        name: "Legacy",
        account_size: "50000",
        mode: "live",
        show_in_account_dropdowns: true,
        can_add_trades: false,
      },
    ])
    assert.equal(options[0].label, "Legacy · 50K Live • View Only")
    assert.equal(options[0].readOnly, true)
  })

  it("includes masked account tail after name when number present", () => {
    const options = buildAccountFilterOptionsFromRows([
      {
        id: "a1",
        name: "Apex 150K Funded",
        account_size: "50000",
        account_number: "104582",
        mode: "funded",
        is_active: true,
      },
    ])
    assert.equal(options[0].label, "Apex 150K Funded · 4582")
    assert.equal(options[0].labelSecondary, "")
    assert.equal(options[0].labelName, "Apex 150K Funded")
    assert.equal(options[0].labelAccountNumberTail, "4582")
    assert.equal(options[0].labelSuffix, "")
  })

  it("matches trade filter keys for linked trades", () => {
    const row = {
      id: "uuid-1",
      name: "Renamed",
      account_size: "50000",
      is_active: true,
    }
    const tradeKey = buildTradeAccountFilterKey(
      {
        account_name: "Old",
        account_size: "50000",
        account_id: "uuid-1",
      },
      row
    )
    const rowKey = buildAccountFilterKeyFromRow(row)
    assert.equal(tradeKey, rowKey)
  })
})

describe("sortAccountFilterOptionsForDisplay", () => {
  it("sorts active before view-only", () => {
    const sorted = sortAccountFilterOptionsForDisplay([
      { value: "v", label: "View", readOnly: true },
      { value: "a", label: "Active", readOnly: false },
    ])
    assert.equal(sorted[0].value, "a")
    assert.equal(sorted[1].value, "v")
  })
})

describe("buildTradeAccountFilterKey", () => {
  it("uses resolved name and raw size for filters", () => {
    assert.equal(
      buildTradeAccountFilterKey(
        {
          account_name: "Old",
          account_size: "50000",
          account_id: "uuid-1",
        },
        { name: "Renamed", account_size: "50000" }
      ),
      "Renamed|50000|uuid-1"
    )
  })
})

describe("tradeMatchesAccountFilter", () => {
  it("all scope excludes hidden dropdown accounts", () => {
    const trade = { account_id: "uuid-1", account_name: "Hidden" }
    const hidden = { name: "Hidden", show_in_account_dropdowns: false }
    assert.equal(tradeMatchesAccountFilter(trade, "all", hidden), false)
    assert.equal(
      tradeMatchesAccountFilter(trade, "all", { show_in_account_dropdowns: true }),
      true
    )
    assert.equal(tradeMatchesAccountFilter({ account_id: "" }, "all", hidden), true)
  })

  it("matches renamed account key", () => {
    const trade = {
      account_name: "Old",
      account_size: "50000",
      account_id: "uuid-1",
    }
    const accountRow = { name: "Renamed", account_size: "50000" }
    assert.equal(
      tradeMatchesAccountFilter(trade, "Renamed|50000|uuid-1", accountRow),
      true
    )
    assert.equal(
      tradeMatchesAccountFilter(trade, "Old|50000|uuid-1", accountRow),
      false
    )
  })
})

describe("ownerDropdownAccountNumberTail", () => {
  it("shows last four digits without exposing full numbers", () => {
    assert.equal(ownerDropdownAccountNumberTail("500123"), "0123")
    assert.equal(ownerDropdownAccountNumberTail("104582"), "4582")
    assert.equal(ownerDropdownAccountNumberTail("3913"), "3913")
  })

  it("normalizes already-masked values", () => {
    assert.equal(ownerDropdownAccountNumberTail("••••1234"), "1234")
    assert.equal(ownerDropdownAccountNumberTail("****5678"), "5678")
  })
})

describe("formatTradingAccountSelectorLabel", () => {
  it("uses saved name, masked tail, and size + mode secondary", () => {
    assert.equal(
      formatTradingAccountSelectorLabel({
        name: "Alpha Futures",
        account_size: "50000",
        account_number: "10008888",
        mode: "funded",
      }),
      "Alpha Futures · 50K Funded · 8888"
    )
    assert.equal(
      formatTradingAccountSelectorLabel({
        name: "Alpha Futures",
        account_size: "50000",
        account_number: "998",
        mode: "eval",
      }),
      "Alpha Futures · 50K Eval · 998"
    )
    assert.equal(
      formatTradingAccountSelectorLabel({
        name: "Personal Account",
        account_number: "1000888",
        mode: "live",
      }),
      "Personal Account · Live · 0888"
    )
    assert.equal(
      formatTradingAccountSelectorLabel({
        name: "Apex 150K Funded",
        account_size: "150000",
        account_number: "10076353",
        mode: "funded",
      }),
      "Apex 150K Funded · 6353"
    )
    assert.equal(
      formatTradingAccountSelectorLabel({
        name: "Topstep",
        account_number: null,
        mode: "funded",
      }),
      "Topstep · Funded"
    )
  })
})

describe("formatTradeAccountDisplay", () => {
  it("uses linked account name and abbreviated size", () => {
    assert.equal(
      formatTradeAccountDisplay(
        { account_name: "Old", account_size: "50K", mode: "funded" },
        { name: "Apex", account_size: "50000", account_number: "12345" }
      ),
      "Apex 50k Funded #12345"
    )
  })
})

describe("formatTradeAccountNameSizeLine", () => {
  it("uses linked account fields", () => {
    assert.equal(
      formatTradeAccountNameSizeLine(
        { account_name: "Old", account_size: "50K" },
        { name: "Apex", account_size: "50000" }
      ),
      "Apex 50k"
    )
  })
})
export {}
