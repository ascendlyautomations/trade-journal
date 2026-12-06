import { invalidateBackendV2ToolsCaches } from "./e2ToolsCacheInvalidation.ts"
import { invalidateBackendV2SettingsCaches } from "./e2SettingsCacheInvalidation.ts"
import { invalidateBackendV2ProgressionCaches } from "./e2ProgressionCacheInvalidation.ts"

/** Extended-tools (E2) session caches — logout and account switch. */
export function invalidateBackendV2Batch4Caches(userId?: string): void {
  invalidateBackendV2ToolsCaches(userId)
  invalidateBackendV2SettingsCaches(userId)
  invalidateBackendV2ProgressionCaches(userId)
}