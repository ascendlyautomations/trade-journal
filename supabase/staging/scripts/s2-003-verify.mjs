#!/usr/bin/env node
/**
 * S2-003 staging: story + clip RPC presence and authorization probes.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()

async function rpcProbe(client, name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args)
  return {
    ok: !error,
    error: error?.message ?? null,
    ms: Math.round(performance.now() - t0),
    bytes: data ? JSON.stringify(data).length : 0,
  }
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const fakeStoryId = "00000000-0000-4000-8000-000000000099"

const viewerActive = await rpcProbe(client, "rpc_v1_viewer_active_stories", {})

const report = {
  staging_ref: stagingRef,
  viewer_active_stories: viewerActive,
  story_record_view_empty_guard: await rpcProbe(client, "rpc_v1_story_record_view", {
    p_story_id: fakeStoryId,
  }),
  story_for_viewer_missing: await rpcProbe(client, "rpc_v1_story_for_viewer", {
    p_story_id: fakeStoryId,
  }),
  story_dm_media_access: await rpcProbe(client, "rpc_v1_story_dm_media_access", {
    p_story_id: fakeStoryId,
  }),
  profile_tab_reels: await rpcProbe(client, "rpc_v1_profile_tab_reels", {
    p_profile_id: JSON.parse(
      readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
    ).owners.primary_data,
    p_limit: 8,
    p_cursor: null,
  }),
  fixture_note:
    "WP-000E has no persistent story/clip rows — RPC presence and negative story probes only.",
  ok: stagingRef === "vasclfbyzwlhngbiwiaq" && viewerActive.ok,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)