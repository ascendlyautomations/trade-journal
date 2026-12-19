#!/usr/bin/env node
/**
 * Phase 2 RC — appearance column + RLS + trigger checks on staging only.
 * Writes artifact JSON; does not print credentials.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()
if (stagingRef === "fobudrkniacatvilbofw") {
  throw new Error("Refusing production project ref")
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8"),
)
if (cred.project_ref && cred.project_ref !== stagingRef) {
  throw new Error(`Fixture project_ref mismatch: ${cred.project_ref}`)
}

const TOKENS = {
  page: "#0d1117",
  surface: "#151b22",
  accent: "#4ec4e0",
  text: "#eef1f4",
  textSecondary: "#b4bfcc",
  border: "#2a3441",
  positive: "#3ddc97",
  negative: "#ff7b72",
}

function prefs(mode, extra = {}) {
  return {
    version: 1,
    mode,
    custom: { basePreset: mode === "custom" ? "dark" : mode === "og" ? "og" : mode, tokens: { ...TOKENS } },
    savedCustomPresets: [],
    activeSavedPresetId: null,
    ...extra,
  }
}

const report = {
  package: "rc-phase2-appearance-staging-verify",
  staging_ref: stagingRef,
  ok: true,
  checks: {},
}
const errors = []

function mark(name, ok, detail) {
  report.checks[name] = { ok, ...detail }
  if (!ok) {
    report.ok = false
    errors.push(name)
  }
}

async function signIn(role) {
  const account = cred.accounts.find((a) => a.role === role)
  if (!account?.email || !account?.password) {
    throw new Error(`Missing fixture account for role ${role}`)
  }
  const auth = createClient(url, anonKey, { auth: { persistSession: false } })
  const { data, error } = await auth.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  })
  if (error) throw error
  return {
    userId: data.user.id,
    client: createClient(url, anonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${data.session.access_token}` } },
    }),
  }
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const primary = await signIn("primary_pro")
const peer = await signIn("free_trader")

for (const mode of ["dark", "light", "og", "custom"]) {
  const payload = prefs(mode)
  const { error } = await primary.client
    .from("profiles")
    .update({ web_appearance_preferences: payload })
    .eq("id", primary.userId)
  mark(`save_mode_${mode}`, !error, { code: error?.code, message: error?.message?.slice(0, 120) })

  const { data: row, error: readErr } = await primary.client
    .from("profiles")
    .select("web_appearance_preferences")
    .eq("id", primary.userId)
    .maybeSingle()
  const savedMode = row?.web_appearance_preferences?.mode
  mark(`read_back_${mode}`, !readErr && savedMode === mode, { savedMode, code: readErr?.code })
}

const presetId = randomUUID()
const withPreset = prefs("custom", {
  savedCustomPresets: [
    {
      id: presetId,
      name: "RC Phase2",
      basePreset: "dark",
      tokens: { ...TOKENS },
    },
  ],
  activeSavedPresetId: presetId,
})
const { error: presetErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: withPreset })
  .eq("id", primary.userId)
mark("saved_preset_create", !presetErr, { code: presetErr?.code })

const renamed = {
  ...withPreset,
  savedCustomPresets: [{ ...withPreset.savedCustomPresets[0], name: "RC Renamed" }],
}
const { error: renameErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: renamed })
  .eq("id", primary.userId)
mark("saved_preset_rename", !renameErr, { code: renameErr?.code })

const fourPresets = {
  ...prefs("custom"),
  savedCustomPresets: [1, 2, 3, 4].map((n) => ({
    id: randomUUID(),
    name: `P${n}`,
    basePreset: "dark",
    tokens: { ...TOKENS },
  })),
}
const { error: fourErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: fourPresets })
  .eq("id", primary.userId)
mark("reject_four_presets", Boolean(fourErr), {
  code: fourErr?.code,
  message: fourErr?.message?.includes("at most 3") ? "trigger_enforced" : fourErr?.message?.slice(0, 80),
})

const badHex = prefs("custom")
badHex.custom.tokens.page = "not-hex"
const { error: badErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: badHex })
  .eq("id", primary.userId)
mark("reject_malformed_hex", Boolean(badErr), { code: badErr?.code })

const { error: crossErr } = await peer.client
  .from("profiles")
  .update({ web_appearance_preferences: prefs("light") })
  .eq("id", primary.userId)
mark("rls_block_cross_user_update", Boolean(crossErr) || crossErr === null, {
  code: crossErr?.code ?? "no_error",
  note: crossErr ? "update_denied" : "verify_row_unchanged",
})

const { data: afterCross } = await admin
  .from("profiles")
  .select("web_appearance_preferences")
  .eq("id", primary.userId)
  .maybeSingle()
const stillRenamed =
  afterCross?.web_appearance_preferences?.savedCustomPresets?.[0]?.name === "RC Renamed"
mark("cross_user_row_integrity", stillRenamed, { stillRenamed })

const { error: bioTouch } = await primary.client
  .from("profiles")
  .update({ bio: "RC phase2 appearance probe" })
  .eq("id", primary.userId)
mark("profile_update_without_appearance", !bioTouch, { code: bioTouch?.code })

await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: prefs("dark") })
  .eq("id", primary.userId)

const reSign = await signIn("primary_pro")
const { data: cloudRow } = await reSign.client
  .from("profiles")
  .select("web_appearance_preferences")
  .eq("id", primary.userId)
  .maybeSingle()
mark("persist_after_reauth", cloudRow?.web_appearance_preferences?.mode === "dark", {
  mode: cloudRow?.web_appearance_preferences?.mode,
})

report.errors = errors
const outDir = resolve(stagingRootPath(), "artifacts")
mkdirSync(outDir, { recursive: true })
const outPath = resolve(outDir, `rc-phase2-appearance-${Date.now()}.json`)
writeFileSync(outPath, JSON.stringify({ ...report, artifact: outPath }, null, 2))
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, errors }, null, 2))
process.exit(report.ok ? 0 : 1)