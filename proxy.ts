import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import {
  isLocalDevelopmentHost,
  PRODUCTION_CANONICAL_HOST,
  shouldRedirectToProductionCanonicalHost,
} from "@/lib/proxyHostPolicy"

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(self), microphone=(self), geolocation=()",
}

function isNativeShellRequest(request: NextRequest): boolean {
  const ua = request.headers.get("user-agent") ?? ""
  if (/TradeTraxsNative/i.test(ua)) return true
  if (request.cookies.get("tt_native")?.value === "1") return true
  return false
}

function isAppleAppSiteAssociationPath(pathname: string): boolean {
  return (
    pathname === "/.well-known/apple-app-site-association" ||
    pathname === "/apple-app-site-association"
  )
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? ""
  const forwardedProto = request.headers.get("x-forwarded-proto")
  const url = request.nextUrl.clone()

  // Apple fetches AASA per Associated Domain. Do not 308 apex → www for these
  // paths — both tradetraxs.com and www.tradetraxs.com must serve AASA directly.
  const aasaPath = isAppleAppSiteAssociationPath(url.pathname)

  const hostPolicyCtx = {
    host,
    vercelEnv: process.env.VERCEL_ENV,
  }

  if (!isLocalDevelopmentHost(host) && !aasaPath) {
    if (shouldRedirectToProductionCanonicalHost(hostPolicyCtx)) {
      url.host = PRODUCTION_CANONICAL_HOST
      url.protocol = "https:"
      return NextResponse.redirect(url, 308)
    }

    if (forwardedProto === "http") {
      url.protocol = "https:"
      return NextResponse.redirect(url, 308)
    }
  }

  if (aasaPath && !isLocalDevelopmentHost(host) && forwardedProto === "http") {
    url.protocol = "https:"
    return NextResponse.redirect(url, 308)
  }

  // Capacitor server.url is the site origin (not /native). Send native `/`
  // through the auth-aware cold-start entry without touching web marketing.
  //
  // Must use an absolute URL here: Next's proxy adapter does
  // `new NextURL(Location)` without a base (see next/dist server web adapter),
  // so a relative Location like "/native" throws TypeError: Invalid URL.
  if (url.pathname === "/" && isNativeShellRequest(request)) {
    const nativeUrl = request.nextUrl.clone()
    nativeUrl.pathname = "/native"
    nativeUrl.search = ""
    nativeUrl.hash = ""
    const response = NextResponse.redirect(nativeUrl, 307)
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      response.headers.set(key, value)
    }
    return response
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-pathname", url.pathname)

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Skip /api so BFF POSTs reach Node route handlers without edge request
     * rewriting. Cloning headers via NextResponse.next({ request }) on API
     * POSTs can drop the edge→serverless handoff (Vercel logs show only
     * source:"edge-proxy", no serverless / route logs) — seen on iOS
     * Tradovate sync while GETs on the same tree still invoked serverless.
     * Pages still get host canonicalization, native `/` → `/native`, x-pathname.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
