import { notFound } from "next/navigation"
import WebV2DesignPreview from "./WebV2DesignPreview"

/** Development-only Web V2 design reference. Not available in production. */
export default function WebV2DesignSystemDevPage() {
  if (process.env.NODE_ENV === "production") {
    notFound()
  }
  return <WebV2DesignPreview />
}