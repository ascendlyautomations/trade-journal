import * as Sentry from "@sentry/nextjs"
import { validateTradetraxsRuntimeOnBoot } from "./lib/env/tradetraxsRuntimeIsolation.ts"

export async function register() {
  validateTradetraxsRuntimeOnBoot()
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config")
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config")
  }
}

export const onRequestError = Sentry.captureRequestError
