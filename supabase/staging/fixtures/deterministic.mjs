import { createHash } from "node:crypto"
import { WP000E_SEED_NAMESPACE } from "./identities.mjs"

export function deterministicUuid(key) {
  const hash = createHash("sha256")
    .update(`${WP000E_SEED_NAMESPACE}:${key}`)
    .digest("hex")
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

export function mulberry32(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function hashSeedToInt(str) {
  return createHash("sha256").update(str).digest().readUInt32BE(0)
}