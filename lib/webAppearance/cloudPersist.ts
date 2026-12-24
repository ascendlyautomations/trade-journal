import { readWebAppearancePreferences } from "./preferences.ts"
import {
  acknowledgeWebAppearanceCloudEpoch,
  bumpPrefsEpochForUserWrite,
  isCurrentPrefsEpoch,
  readPrefsEpoch,
} from "./syncLedger.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

let saveChain: Promise<unknown> = Promise.resolve()

type CloudSaveResult = { ok: true } | { ok: false; message: string }

/** Test-only: override cloud save + auth user (node unit tests). */
export function __overrideWebAppearanceCloudSaveForTests(
  handler:
    | ((userId: string, prefs: WebAppearancePreferencesV1) => Promise<CloudSaveResult>)
    | null,
  userId?: string | null,
) {
  testCloudSaveHandler = handler
  testCloudUserId = userId ?? null
}

let testCloudSaveHandler:
  | ((userId: string, prefs: WebAppearancePreferencesV1) => Promise<CloudSaveResult>)
  | null = null
let testCloudUserId: string | null = null

function enqueueSave(task: () => Promise<unknown>): void {
  saveChain = saveChain.then(task).catch(() => {
    /* next save still runs */
  })
}

/** User-initiated: bump epoch, then persist latest prefs when prior saves finish. */
export function queueWebAppearancePreferencesCloudSync(
  prefs: WebAppearancePreferencesV1,
): void {
  if (typeof window === "undefined") return
  const epochAtQueue = bumpPrefsEpochForUserWrite()
  enqueueSave(() => flushWebAppearanceCloudSave(epochAtQueue, prefs))
}

export async function flushWebAppearanceCloudSave(
  epochAtQueue: number,
  prefs: WebAppearancePreferencesV1,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (typeof window === "undefined") {
    return { ok: false, message: "no_window" }
  }
  try {
    let userId = testCloudUserId
    if (!userId && !testCloudSaveHandler) {
      const { getCoalescedSupabaseUserId } = await import("@/lib/supabaseAuthCoalesce.ts")
      userId = await getCoalescedSupabaseUserId()
    }
    if (!userId) {
      return { ok: false, message: "not_signed_in" }
    }

    if (!isCurrentPrefsEpoch(epochAtQueue)) {
      return { ok: false, message: "superseded" }
    }

    const latest = readWebAppearancePreferences()
    if (!isCurrentPrefsEpoch(epochAtQueue)) {
      return { ok: false, message: "superseded" }
    }

    const result = testCloudSaveHandler
      ? await testCloudSaveHandler(userId, latest)
      : await (
          await import("./supabaseSync.ts")
        ).saveWebAppearancePreferencesForUser(userId, latest)
    if (!result.ok) {
      return result
    }

    if (isCurrentPrefsEpoch(epochAtQueue)) {
      acknowledgeWebAppearanceCloudEpoch(userId, epochAtQueue)
    }
    return { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : "cloud_save_failed"
    return { ok: false, message }
  }
}

/** Awaitable save for custom editor (same ordering + ack rules). */
export function queueWebAppearancePreferencesCloudSyncAwaitable(
  prefs: WebAppearancePreferencesV1,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (typeof window === "undefined") {
    return Promise.resolve({ ok: false, message: "no_window" })
  }
  const epochAtQueue = bumpPrefsEpochForUserWrite()
  const run = () => flushWebAppearanceCloudSave(epochAtQueue, prefs)
  const next = saveChain.then(run)
  saveChain = next.then(() => undefined).catch(() => undefined)
  return next
}

export function readLatestPrefsEpoch(): number {
  return readPrefsEpoch()
}

/** Test-only: wait until queued cloud saves finish. */
export async function drainWebAppearanceSaveChainForTests(): Promise<void> {
  await saveChain
}