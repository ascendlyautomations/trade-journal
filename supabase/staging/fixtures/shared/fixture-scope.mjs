import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { resolveWp000eIdsByRole } from "../wp000f/resolve-wp000e-ids.mjs"
import { WP000E_SEED_NAMESPACE } from "../wp000e/identities.mjs"
import { WP000F_SEED_NAMESPACE } from "../wp000f/namespace.mjs"

const fixturesRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")

export function loadFixtureUserIds() {
  const credPath = resolve(fixturesRoot, ".credentials.local.json")
  const cred = JSON.parse(readFileSync(credPath, "utf8"))
  const byRole = resolveWp000eIdsByRole()
  const accounts = cred.accounts.map((a) => ({
    role: a.role,
    user_id: a.user_id ?? byRole[a.role],
    email: a.email,
  }))
  const userIds = accounts.map((a) => a.user_id).filter(Boolean)
  return { accounts, userIds, byRole }
}

export function fixtureNamespaceSqlLiterals() {
  return {
    wp000e: WP000E_SEED_NAMESPACE,
    wp000f: WP000F_SEED_NAMESPACE,
  }
}

/** SQL array literal for fixture user uuid list */
export function sqlFixtureUserIdArray(userIds) {
  const inner = userIds.map((id) => `'${id}'::uuid`).join(",")
  return `ARRAY[${inner}]`
}