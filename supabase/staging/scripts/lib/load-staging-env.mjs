#!/usr/bin/env node
/**
 * Load supabase/staging/.env.local for Node staging scripts (WP-000E, P2-001).
 * Never loads production backup env.
 */
import { readFileSync, existsSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const stagingRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../.."
)

export function stagingRootPath() {
  return stagingRoot
}

export function loadStagingDotEnv() {
  const envFile = resolve(stagingRoot, ".env.local")
  if (!existsSync(envFile)) {
    throw new Error(
      `Missing ${envFile} — copy from .env.local.example and fill staging credentials`
    )
  }
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue
    const i = line.indexOf("=")
    if (i < 0) continue
    const key = line.slice(0, i).trim()
    let val = line.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = val
    }
  }
  process.env.TRADETRAXS_ENV = process.env.TRADETRAXS_ENV ?? "staging"
  process.env.LOADTEST_ENV = process.env.LOADTEST_ENV ?? "staging"
}

export function assertStagingSupabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
  const ref = url.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/i)?.[1]
  const allowed =
    process.env.TRADETRAXS_STAGING_PROJECT_REF ??
    process.env.TRADETRAXS_ALLOWED_STAGING_PROJECT_REF ??
    "vasclfbyzwlhngbiwiaq"
  const forbidden = "fobudrkniacatvilbofw"
  if (!ref) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL missing or invalid in staging .env.local")
  }
  if (ref === forbidden) {
    throw new Error("Refusing production Supabase URL")
  }
  if (ref !== allowed) {
    throw new Error(
      `Staging URL ref ${ref} !== expected ${allowed} — fix supabase/staging/.env.local`
    )
  }
  return ref
}