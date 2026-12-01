import { BackendV2RpcError } from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"

const RPC_NAME = BackendV2RpcNames.propFirm

function causeErrorText(err: BackendV2RpcError): string {
  const cause = err.causeError
  if (cause == null) return ""
  if (typeof cause === "string") return cause
  if (typeof cause === "object") {
    if ("details" in cause && cause.details != null) {
      return String(cause.details)
    }
    if ("message" in cause && cause.message != null) {
      return String(cause.message)
    }
  }
  return ""
}

function errorText(err: BackendV2RpcError): string {
  return `${err.message} ${causeErrorText(err)}`.toLowerCase()
}

/** Internal SQL/operator failures inside an existing RPC body. */
export function isPropFirmRpcExecutionError(err: unknown): boolean {
  if (!(err instanceof BackendV2RpcError)) return false
  const msg = errorText(err)
  if (msg.includes("operator does not exist")) return true
  if (err.code === "42804") return true
  if (err.code === "42703" && msg.includes("column")) return true
  if (err.code === "42501") return true
  if (msg.includes("permission denied")) return true
  return false
}

/**
 * Errors where the web must use the authorized legacy REST loaders instead of bootstrap.
 * Excludes transient 5xx (retry stays on V2).
 */
export function isPropFirmLegacyFallbackError(err: unknown): boolean {
  return isPropFirmRpcUnavailable(err) || isPropFirmRpcExecutionError(err)
}

/** True only when the RPC function itself is absent — not when the body throws. */
export function isPropFirmRpcUnavailable(err: unknown): boolean {
  if (!(err instanceof BackendV2RpcError)) return false
  if (isPropFirmRpcExecutionError(err)) return false

  const code = err.code
  const msg = errorText(err)

  if (code === "PGRST202") return true

  if (code === "42883" || code === "42P01") {
    const namesRpc =
      msg.includes(RPC_NAME) ||
      msg.includes("rpc_v1_prop_firm_bootstrap")
    const missingFunction =
      msg.includes("function") &&
      (msg.includes("does not exist") ||
        msg.includes("could not find") ||
        msg.includes("undefined_function"))
    return namesRpc && missingFunction
  }

  if (
    msg.includes(RPC_NAME) &&
    (msg.includes("could not find the function") ||
      msg.includes("could not find function"))
  ) {
    return true
  }

  return false
}

export function isPropFirmTransientError(err: unknown): boolean {
  if (!(err instanceof BackendV2RpcError)) return false
  if (isPropFirmRpcUnavailable(err)) return false
  if (isPropFirmRpcExecutionError(err)) return false
  const code = err.code
  return (
    code.startsWith("5") ||
    code === "PGRST003" ||
    code === "57014" ||
    code === "08006" ||
    code === "08003"
  )
}

export function logPropFirmRpcUnavailable(err: unknown): void {
  logPropFirmLegacyFallback(err, "unavailable")
}

export function logPropFirmLegacyFallback(
  err: unknown,
  reason: "unavailable" | "execution" = "execution"
): void {
  if (process.env.NODE_ENV === "production") return
  if (!(err instanceof BackendV2RpcError)) return
  console.warn(
    `[backendV2.propFirm] rpc_v1_prop_firm_bootstrap ${reason} — legacy fallback`,
    { code: err.code, message: err.message }
  )
}

const PROP_FIRM_FORCE_LEGACY_SESSION_KEY = "backendV2.propFirm.forceLegacy"

export function readPropFirmForceLegacySession(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.sessionStorage.getItem(PROP_FIRM_FORCE_LEGACY_SESSION_KEY) === "1"
  } catch {
    return false
  }
}

export function writePropFirmForceLegacySession(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(PROP_FIRM_FORCE_LEGACY_SESSION_KEY, "1")
  } catch {
    // ignore quota / privacy mode
  }
}

export function clearPropFirmForceLegacySession(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(PROP_FIRM_FORCE_LEGACY_SESSION_KEY)
  } catch {
    // ignore
  }
}
