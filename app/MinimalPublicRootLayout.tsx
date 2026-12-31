import type { ReactNode } from "react"
import "./globals.css"
import { DEFAULT_WEB_THEME } from "@/lib/webTheme"
import { rootDocumentFonts } from "./rootDocument"
import WebAppearanceBootScript from "./components/WebAppearanceBootScript"

/**
 * Minimal document shell for public routes that must SSR without the authenticated
 * app provider tree (e.g. /download for link-preview crawlers).
 */
export default function MinimalPublicRootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html
      lang="en"
      className={rootDocumentFonts.bodyClassName}
      data-theme={DEFAULT_WEB_THEME}
      suppressHydrationWarning
    >
      <head />
      <body className={`${rootDocumentFonts.bodyClassName} min-h-full`}>
        <WebAppearanceBootScript />
        {children}
      </body>
    </html>
  )
}