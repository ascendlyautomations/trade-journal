import Script from "next/script"
import { webAppearanceBootScript } from "@/lib/webAppearance"

/**
 * Blocking appearance boot for authenticated web shell.
 * Uses Next.js `beforeInteractive` injection instead of a raw `<head>` script in RSC
 * (React 19 disallows inline script children during server component render).
 */
export default function WebAppearanceBootScript() {
  return (
    <Script
      id="tt-web-appearance-boot"
      strategy="beforeInteractive"
      dangerouslySetInnerHTML={{ __html: webAppearanceBootScript() }}
    />
  )
}