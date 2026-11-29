import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { prepareCoachMarkdownForDisplay } from "./normalizeCoachMarkdownProse.ts"

describe("prepareCoachMarkdownForDisplay", () => {
  it("is idempotent", () => {
    const input =
      "## SummaryFor this scope\n\neffect.One more point.\n\nWin rate **62.500%** with $12.345."
    const once = prepareCoachMarkdownForDisplay(input)
    const twice = prepareCoachMarkdownForDisplay(once)
    assert.equal(twice, once)
  })

  it("fixes glued headings and long float percents", () => {
    const input = "##SummaryFor this week\nYour win rate was 0.3333333333% on avg."
    const out = prepareCoachMarkdownForDisplay(input)
    assert.match(out, /## Summary\n\nFor this week/)
    assert.match(out, /0\.33%/)
  })

  it("inserts space after period before capital", () => {
    assert.equal(prepareCoachMarkdownForDisplay("Good effect.One more"), "Good effect. One more")
  })

  it("fixes glued setup.The without touching decimals", () => {
    assert.equal(
      prepareCoachMarkdownForDisplay("Your setup.The next trade"),
      "Your setup. The next trade"
    )
    assert.equal(prepareCoachMarkdownForDisplay("Win rate 62.5%"), "Win rate 62.5%")
  })

  it("inserts blank line before heading", () => {
    const input = "First paragraph.\n## Next"
    assert.equal(prepareCoachMarkdownForDisplay(input), "First paragraph.\n\n## Next")
  })
})