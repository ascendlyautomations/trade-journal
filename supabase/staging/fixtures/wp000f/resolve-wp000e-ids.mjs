import { createHash } from "node:crypto"
import { WP000E_SEED_NAMESPACE } from "../wp000e/identities.mjs"
import { WP000E_PERSONAS } from "../wp000e/identities.mjs"

function wp000eUuid(key) {
  const hash = createHash("sha256")
    .update(`${WP000E_SEED_NAMESPACE}:${key}`)
    .digest("hex")
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

/** @returns {Record<string, string>} */
export function resolveWp000eIdsByRole() {
  /** @type {Record<string, string>} */
  const ids = {}
  for (const persona of WP000E_PERSONAS) {
    ids[persona.role] = wp000eUuid(`user:${persona.role}`)
  }
  return ids
}