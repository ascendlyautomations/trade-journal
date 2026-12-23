import crypto from "crypto"
import { readStagingSafeIntegrationEnv } from "./env/stagingIntegrationEnv.ts"

export type AppStoreConnectJwtConfig = {
  issuerId: string
  keyId: string
  privateKeyPem: string
}

let cachedToken: { token: string; expiresAt: number } | null = null

export function readAppStoreConnectPrivateKeyPem(): string {
  const raw = readStagingSafeIntegrationEnv("APPLE_APP_STORE_PRIVATE_KEY") ?? ""
  if (!raw) return ""
  if (raw.includes("BEGIN PRIVATE KEY")) {
    return raw.replace(/\\n/g, "\n")
  }
  try {
    return Buffer.from(raw, "base64").toString("utf8")
  } catch {
    return ""
  }
}

export function appStoreConnectApiConfigured(): boolean {
  return Boolean(
    readStagingSafeIntegrationEnv("APPLE_APP_STORE_ISSUER_ID") &&
      readStagingSafeIntegrationEnv("APPLE_APP_STORE_KEY_ID") &&
      readAppStoreConnectPrivateKeyPem() &&
      readStagingSafeIntegrationEnv("APPLE_VENDOR_NUMBER")
  )
}

export function readAppStoreConnectJwtConfig(): AppStoreConnectJwtConfig | null {
  const issuerId = readStagingSafeIntegrationEnv("APPLE_APP_STORE_ISSUER_ID")?.trim()
  const keyId = readStagingSafeIntegrationEnv("APPLE_APP_STORE_KEY_ID")?.trim()
  const privateKeyPem = readAppStoreConnectPrivateKeyPem()
  if (!issuerId || !keyId || !privateKeyPem) return null
  return { issuerId, keyId, privateKeyPem }
}

/** ES256 JWT for App Store Connect API (`aud: appstoreconnect-v1`). */
export function createAppStoreConnectBearerToken(
  config: AppStoreConnectJwtConfig = readAppStoreConnectJwtConfig()!
): string {
  const now = Math.floor(Date.now() / 1000)
  if (cachedToken && cachedToken.expiresAt > now + 120) {
    return cachedToken.token
  }

  const header = Buffer.from(
    JSON.stringify({ alg: "ES256", kid: config.keyId, typ: "JWT" })
  ).toString("base64url")
  const claims = Buffer.from(
    JSON.stringify({
      iss: config.issuerId,
      iat: now,
      exp: now + 20 * 60,
      aud: "appstoreconnect-v1",
    })
  ).toString("base64url")
  const signingInput = `${header}.${claims}`
  const signer = crypto.createSign("SHA256")
  signer.update(signingInput)
  signer.end()
  const signature = signer
    .sign({ key: config.privateKeyPem, dsaEncoding: "ieee-p1363" })
    .toString("base64url")
  const token = `${signingInput}.${signature}`
  cachedToken = { token, expiresAt: now + 19 * 60 }
  return token
}