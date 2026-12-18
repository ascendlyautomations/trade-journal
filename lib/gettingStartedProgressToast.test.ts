;(function () {
  const assert = require("node:assert/strict")
  const { describe, it } = require("node:test")

  const {
    GETTING_STARTED_PROGRESS_POPUP_TITLE,
    isGettingStartedStepProgressPopup,
    toastMessageForGettingStartedProgress,
  } = require("./gettingStartedProgressToast.ts")

  describe("gettingStartedProgressToast", () => {
    it("recognizes step progress popups and formats toast copy", () => {
      const popup = {
        type: "success",
        title: GETTING_STARTED_PROGRESS_POPUP_TITLE,
        message: "2/7 Complete\n\nCompleted:\nLog your first trade",
        persist: true,
      }
      assert.ok(isGettingStartedStepProgressPopup(popup))
      assert.equal(
        toastMessageForGettingStartedProgress(popup),
        "Getting Started — Log your first trade"
      )
    })
  })
})()