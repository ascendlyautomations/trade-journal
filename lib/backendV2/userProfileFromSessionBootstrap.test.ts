import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sessionBootstrapFixture } from "./fixtures.ts"
import { userProfileSliceFromSessionBootstrap } from "./userProfileFromSessionBootstrap.ts"

describe("userProfileFromSessionBootstrap", () => {
  it("maps session_profile + display_name to UserProfileSlice", () => {
    const slice = userProfileSliceFromSessionBootstrap(sessionBootstrapFixture)
    assert.equal(slice.id, sessionBootstrapFixture.data.session_profile.id)
    assert.equal(
      slice.name,
      sessionBootstrapFixture.data.viewer.display_name
    )
    assert.equal(
      slice.subscription_status,
      sessionBootstrapFixture.data.session_profile.subscription_status
    )
    assert.equal(
      slice.onboarding_completed,
      sessionBootstrapFixture.data.session_profile.onboarding_completed
    )
  })
})