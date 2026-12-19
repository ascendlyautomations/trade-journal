import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const channelsSidebar = fileURLToPath(
  new URL(
    "../app/components/tradeRooms/TradeRoomChannelsSidebar.tsx",
    import.meta.url
  )
)
const workspaceHeader = fileURLToPath(
  new URL(
    "../app/components/tradeRooms/TradeRoomWorkspaceHeader.tsx",
    import.meta.url
  )
)
const canvasCss = fileURLToPath(
  new URL("../app/community/tradeRoomsV2Canvas.css", import.meta.url)
)
const voiceHost = fileURLToPath(
  new URL(
    "../app/components/tradeRooms/live/TradeRoomLiveVoiceChromeHost.tsx",
    import.meta.url
  )
)
const communityPage = fileURLToPath(
  new URL("../app/community/page.tsx", import.meta.url)
)

test("trade rooms phone web uses lg (1024px) for desktop columns and voice chrome", () => {
  const sidebar = readFileSync(channelsSidebar, "utf8")
  const header = readFileSync(workspaceHeader, "utf8")
  const css = readFileSync(canvasCss, "utf8")
  const voice = readFileSync(voiceHost, "utf8")

  assert.match(sidebar, /hidden shrink-0 lg:flex/)
  assert.match(header, /hidden lg:block/)
  assert.doesNotMatch(css, /@media \(min-width: 768px\)[\s\S]*tt-trade-rooms-v2-main-section/)
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*tt-trade-rooms-v2-main-section/)
  assert.match(voice, /useMobileWebShellViewport/)
})

test("mobile web in-room conversation unmounts rooms sidebar", () => {
  const page = readFileSync(communityPage, "utf8")
  assert.match(
    page,
    /mobileWebTradeRooms && mobileWebInRoomConversation \? null : \([\s\S]*TradeRoomsSidebar/
  )
})