import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()

describe("DM trade picker data access", () => {
  it("uses authorized owner-rows RPC, not direct trades SELECT", () => {
    const loader = fs.readFileSync(
      path.join(root, "lib/dmTradePicker.ts"),
      "utf8"
    )
    assert.match(loader, /rpcTradesOwnerRows/)
    assert.doesNotMatch(loader, /\.from\("trades"\)/)

    const page = fs.readFileSync(
      path.join(root, "app/(app)/messages/[id]/page.tsx"),
      "utf8"
    )
    assert.match(page, /loadDmTradePickerRows/)
    const pickerBlock = page.slice(
      page.indexOf("if (!showTradePicker"),
      page.indexOf("}, [showTradePicker")
    )
    assert.doesNotMatch(pickerBlock, /\.from\("trades"\)/)
  })
})