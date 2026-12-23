#!/usr/bin/env node
/**
 * Grant or revoke manual TraxPro (profiles.is_pro) using service role — bypasses privileged self-update trigger.
 *
 *   ADMIN_TRAXPRO_CONFIRM=yes node scripts/admin-grant-manual-traxpro.mjs grant \
 *     --user-id <uuid> --email <email> --production
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local (production when --production).
 */
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const PRODUCTION_REF = "fobudrkniacatvilbofw"
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function loadEnv() {
  const text = readFileSync(resolve(root, ".env.local"), "utf8")
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue
    const i = line.indexOf("=")
    const k = line.slice(0, i)
    let v = line.slice(i + 1)
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (!(k in process.env)) process.env[k] = v
  }
}

const mode = process.argv[2]
const production = process.argv.includes("--production")
const userId = process.argv[process.argv.indexOf("--user-id") + 1]
const email = process.argv[process.argv.indexOf("--email") + 1]

if (!["grant", "revoke", "verify"].includes(mode) || !userId || !email) {
  console.error(`Usage:
  ADMIN_TRAXPRO_CONFIRM=yes node scripts/admin-grant-manual-traxpro.mjs <grant|revoke|verify> \\
    --user-id <uuid> --email <email> [--production]`)
  process.exit(1)
}

if ((mode === "grant" || mode === "revoke") && process.env.ADMIN_TRAXPRO_CONFIRM !== "yes") {
  console.error("Set ADMIN_TRAXPRO_CONFIRM=yes")
  process.exit(1)
}

loadEnv()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url?.includes(production ? PRODUCTION_REF : "supabase")) {
  console.error("Missing or wrong NEXT_PUBLIC_SUPABASE_URL")
  process.exit(1)
}
if (production && !url.includes(PRODUCTION_REF)) {
  console.error(`--production requires ref ${PRODUCTION_REF}`)
  process.exit(1)
}
if (!key?.trim()) {
  console.error("SUPABASE_SERVICE_ROLE_KEY required")
  process.exit(1)
}

const admin = createClient(url, key, { auth: { persistSession: false } })

const { data: authUser, error: authErr } = await admin.auth.admin.getUserById(userId)
if (authErr) throw authErr
if (authUser.user.email?.toLowerCase() !== email.toLowerCase()) {
  throw new Error(`Email mismatch: expected ${email} got ${authUser.user.email}`)
}

if (mode === "verify") {
  const { data: profile } = await admin.from("profiles").select("is_pro").eq("id", userId).single()
  const { data: resolver } = await admin.rpc("profile_is_pro_user", { p_user_id: userId })
  console.log(JSON.stringify({ is_pro: profile?.is_pro, profile_is_pro_user: resolver }, null, 2))
  process.exit(0)
}

const isPro = mode === "grant"
const { data, error } = await admin.from("profiles").update({ is_pro: isPro }).eq("id", userId).select("id,is_pro")
if (error) throw error

const { data: resolver } = await admin.rpc("profile_is_pro_user", { p_user_id: userId })
console.log(JSON.stringify({ updated: data, profile_is_pro_user: resolver }, null, 2))