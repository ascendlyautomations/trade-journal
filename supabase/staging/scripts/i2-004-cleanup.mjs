#!/usr/bin/env node
/**
 * Remove wp000f:v1 expansion only (never wp000e:v1 journal anchors).
 */
import { readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { resolveWp000eIdsByRole } from "../fixtures/wp000f/resolve-wp000e-ids.mjs"
import { WP000F_SEED_NAMESPACE } from "../fixtures/wp000f/namespace.mjs"

const stagingRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const NS = WP000F_SEED_NAMESPACE
const ids = resolveWp000eIdsByRole()

function loadDotEnv(file) {
  const text = readFileSync(file, "utf8")
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue
    const i = line.indexOf("=")
    if (i < 0) continue
    const key = line.slice(0, i)
    let val = line.slice(i + 1)
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}

loadDotEnv(resolve(stagingRoot, ".env.local"))
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

if (process.env.WP000F_CLEANUP_CONFIRM !== "yes") {
  console.error("Set WP000F_CLEANUP_CONFIRM=yes to remove wp000f fixtures only.")
  process.exit(1)
}

const sql = `-- wp000f scoped cleanup
BEGIN;
SET LOCAL session_replication_role = replica;
DELETE FROM public.room_messages WHERE content LIKE '[${NS}]%' OR room_id IN (
  SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%'
);
DELETE FROM public.room_bans WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.room_join_requests WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.room_member_tag_assignments WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.room_member_tags WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.room_members WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.room_sections WHERE room_id IN (SELECT id FROM public.rooms WHERE slug LIKE 'wp000f-%');
DELETE FROM public.rooms WHERE slug LIKE 'wp000f-%';
DELETE FROM public.direct_messages WHERE content LIKE '[${NS}]%';
DELETE FROM public.conversation_member_preferences WHERE conversation_id IN (
  SELECT id FROM public.conversations WHERE last_message LIKE '[${NS}]%'
);
DELETE FROM public.conversation_participants WHERE conversation_id IN (
  SELECT id FROM public.conversations WHERE last_message LIKE '[${NS}]%'
);
DELETE FROM public.conversations WHERE last_message LIKE '[${NS}]%';
DELETE FROM public.notifications WHERE message LIKE '[${NS}]%';
DELETE FROM public.user_blocks WHERE blocker_id = '${ids.secondary_pro}'::uuid AND blocked_id = '${ids.free_trader}'::uuid;
DELETE FROM public.reels WHERE caption LIKE '[${NS}]%';
DELETE FROM public.profile_posts WHERE content LIKE '[${NS}]%';
DELETE FROM public.prop_firm_expenses WHERE notes LIKE '[${NS}]%';
DELETE FROM public.account_payout_cycles WHERE note LIKE '[${NS}]%';
DELETE FROM public.trades WHERE import_fingerprint LIKE '${NS}:%';
DELETE FROM public.accounts WHERE note LIKE '[${NS}]%';
SET LOCAL session_replication_role = DEFAULT;
COMMIT;
`

const sqlPath = resolve(stagingRoot, "fixtures/wp000f/.last-cleanup.sql")
writeFileSync(sqlPath, sql, "utf8")
execSync(
  `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -v ON_ERROR_STOP=1 -f "${sqlPath}"`,
  { stdio: "inherit" }
)

try {
  unlinkSync(resolve(stagingRoot, "fixtures/wp000f/manifest.json"))
} catch {
  /* ok */
}

console.log(JSON.stringify({ ok: true, removed_namespace: NS }, null, 2))