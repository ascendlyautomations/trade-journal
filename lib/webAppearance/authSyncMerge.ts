import type { WebAppearancePreferencesV1 } from "./types.ts"

export type AppearanceAuthSyncAction =
  | { action: "noop" }
  | { action: "apply_remote"; prefs: WebAppearancePreferencesV1 }
  | { action: "push_local"; prefs: WebAppearancePreferencesV1 }

/** Decide how to reconcile local vs cloud prefs after sign-in (web-only). */
export function resolveAppearanceAuthSync(
  local: WebAppearancePreferencesV1,
  remote: WebAppearancePreferencesV1 | null,
  options: { pendingLocalCloudSync: boolean },
): AppearanceAuthSyncAction {
  if (!remote) return { action: "noop" }
  if (JSON.stringify(local) === JSON.stringify(remote)) {
    return { action: "noop" }
  }
  if (options.pendingLocalCloudSync) {
    return { action: "push_local", prefs: local }
  }
  return { action: "apply_remote", prefs: remote }
}