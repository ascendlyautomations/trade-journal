import { createHash } from "node:crypto"
import { WP000F_SEED_NAMESPACE } from "./namespace.mjs"

export function deterministicUuid(key) {
  const hash = createHash("sha256")
    .update(`${WP000F_SEED_NAMESPACE}:${key}`)
    .digest("hex")
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

export function fingerprint(suffix) {
  return `${WP000F_SEED_NAMESPACE}:${suffix}`
}