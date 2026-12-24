#!/usr/bin/env node
/**
 * Release — built-in appearance modes + 9-color palettes on staging only.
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

const TOKENS_9 = {
  page: "#0d1117",
  surface: "#151b22",
  accent: "#4ec4e0",
  accentSecondary: "#2563eb",
  text: "#eef1f4",
  textSecondary: "#b4bfcc",
  border: "#2a3441",
  positive: "#3ddc97",
  negative: "#ff7b72",
}

const LEGACY_8 = { ...TOKENS_9 }
delete LEGACY_8.accentSecondary

function prefs(mode, extra = {}) {
  return {
    version: 1,
    mode,
    custom: {
      basePreset: mode === "custom" ? "dark" : mode === "og" ? "og" : mode,
      tokens: { ...TOKENS_9 },
    },
    savedCustomPresets: [],
    activeSavedPresetId: null,
    ...extra,
  }
}

const BUILTIN_MODES = [
  "dark",
  "light",
  "og",
  "rosewood",
  "evergreen",
  "mocha",
  "sandstone",
]

const report = {
  package: "rc-appearance-release-staging-verify",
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

for (const mode of BUILTIN_MODES) {
  const payload = prefs(mode)
  const { error } = await primary.client
    .from("profiles")
    .update({ web_appearance_preferences: payload })
    .eq("id", primary.userId)
  mark(`save_builtin_${mode}`, !error, {
    code: error?.code,
    message: error?.message?.slice(0, 160),
  })
  const { data: rawRead, error: readErr } = await primary.client.rpc(
    "profile_web_appearance_preferences_for_owner",
  )
  mark(`read_back_${mode}`, !readErr && rawRead?.mode === mode, {
    savedMode: rawRead?.mode,
    code: readErr?.code,
  })
}

const customPayload = prefs("custom")
const { error: customErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: customPayload })
  .eq("id", primary.userId)
mark("save_custom_nine_color", !customErr, { code: customErr?.code })

const legacyMidnight = prefs("midnight")
const { error: legacyModeErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: legacyMidnight })
  .eq("id", primary.userId)
mark("legacy_mode_midnight", !legacyModeErr, { code: legacyModeErr?.code })

const eightColor = prefs("dark")
eightColor.custom.tokens = { ...LEGACY_8 }
const { error: eightErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: eightColor })
  .eq("id", primary.userId)
mark("reject_eight_color_without_secondary", Boolean(eightErr), {
  code: eightErr?.code,
  note: eightErr ? "trigger_requires_nine_keys" : "unexpectedly_accepted",
})

const presetId = randomUUID()
const withPreset = prefs("custom", {
  savedCustomPresets: [
    {
      id: presetId,
      name: "Release preset",
      basePreset: "dark",
      tokens: { ...TOKENS_9 },
    },
  ],
  activeSavedPresetId: presetId,
})
const { error: presetCreateErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: withPreset })
  .eq("id", primary.userId)
mark("saved_preset_create", !presetCreateErr, { code: presetCreateErr?.code })

const renamed = {
  ...withPreset,
  savedCustomPresets: [
    { ...withPreset.savedCustomPresets[0], name: "Release preset updated" },
  ],
}
const { error: presetUpdateErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: renamed })
  .eq("id", primary.userId)
mark("saved_preset_update", !presetUpdateErr, { code: presetUpdateErr?.code })

const clearedActive = {
  ...renamed,
  activeSavedPresetId: null,
  mode: "dark",
}
const { error: applyClearErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: clearedActive })
  .eq("id", primary.userId)
mark("saved_preset_apply_clear_active", !applyClearErr, { code: applyClearErr?.code })

const deletedPresets = { ...clearedActive, savedCustomPresets: [] }
const { error: presetDeleteErr } = await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: deletedPresets })
  .eq("id", primary.userId)
mark("saved_preset_delete", !presetDeleteErr, { code: presetDeleteErr?.code })

const { data: peerCol } = await peer.client
  .from("profiles")
  .select("web_appearance_preferences")
  .eq("id", primary.userId)
  .maybeSingle()
mark("owner_only_column_select_blocked", peerCol?.web_appearance_preferences == null, {
  leaked: peerCol?.web_appearance_preferences != null,
})

const { data: ownerRpc } = await primary.client.rpc(
  "profile_web_appearance_preferences_for_owner",
)
mark("owner_rpc_readable", ownerRpc?.mode === "dark", { mode: ownerRpc?.mode })

await primary.client
  .from("profiles")
  .update({ web_appearance_preferences: prefs("dark") })
  .eq("id", primary.userId)

report.errors = errors
const outDir = resolve(stagingRootPath(), "artifacts")
mkdirSync(outDir, { recursive: true })
const outPath = resolve(outDir, `rc-appearance-release-${Date.now()}.json`)
writeFileSync(outPath, JSON.stringify({ ...report, artifact: outPath }, null, 2))
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, errors }, null, 2))
process.exit(report.ok ? 0 : 1)