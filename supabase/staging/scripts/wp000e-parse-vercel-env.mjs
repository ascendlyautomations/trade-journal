import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../preview/.env.vercel.preview")

function parseEnvFile(text) {
  const out = {}
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue
    const i = line.indexOf("=")
    if (i < 0) continue
    let v = line.slice(i + 1)
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1)
    }
    out[line.slice(0, i)] = v
  }
  return out
}

const env = parseEnvFile(readFileSync(root, "utf8"))
const summary = {
  NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF:
    env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF ?? "",
  TRADETRAXS_BLOCK_PRODUCTION_SUPABASE:
    env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE ?? "",
  TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS:
    env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS ?? "",
  has_anon: Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  stripe_secret_present:
    Boolean(env.STRIPE_SECRET_KEY) && env.STRIPE_SECRET_KEY !== "[SENSITIVE]",
  resend_present:
    Boolean(env.RESEND_API_KEY) && env.RESEND_API_KEY !== "[SENSITIVE]",
}
console.log(JSON.stringify(summary, null, 2))