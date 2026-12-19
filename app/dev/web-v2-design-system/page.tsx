import { notFound } from "next/navigation"
import "@/app/components/settings/settingsV2Canvas.css"
import "@/app/(app)/dashboard/dashboardCanvas.css"
import "@/app/(app)/dashboard/dashboardV2Canvas.css"
import "@/app/(app)/trades/tradesV2Canvas.css"
import "@/app/explore/exploreV2Canvas.css"
import "@/app/components/psychology/psychologyV2Canvas.css"
import "@/app/components/scorecard/scorecardV2Canvas.css"
import "@/app/components/feed/feedV2Canvas.css"
import "@/app/components/feed/feedV2AppearanceLegacy.css"
import "@/app/socialDesktopTheme.css"
import WebV2DesignPreview from "./WebV2DesignPreview"
import PresentationTestBridge from "./PresentationTestBridge"

/** Development-only Web V2 design reference. Not available in production. */
export default function WebV2DesignSystemDevPage() {
  if (process.env.NODE_ENV === "production") {
    notFound()
  }
  return (
    <>
      <PresentationTestBridge />
      <WebV2DesignPreview />
    </>
  )
}