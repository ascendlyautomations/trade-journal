import type { VaultContentPreview } from "./vaultContentPreview"

type Scope = {
  userId: string
}

let scope: Scope | null = null
const previews = new Map<string, VaultContentPreview>()

export function vaultPreviewCacheScope(userId: string | null | undefined): void {
  const id = userId?.trim() ?? ""
  if (!id) {
    scope = null
    previews.clear()
    return
  }
  if (scope?.userId === id) return
  scope = { userId: id }
  previews.clear()
}

export function clearVaultPreviewSessionCache(userId?: string): void {
  if (!userId) {
    scope = null
    previews.clear()
    return
  }
  if (scope?.userId === userId) {
    previews.clear()
  }
}

export function getVaultPreviewCache(
  refKey: string,
  viewerUserId: string | null | undefined
): VaultContentPreview | undefined {
  const id = viewerUserId?.trim() ?? ""
  if (!id || scope?.userId !== id) return undefined
  return previews.get(refKey)
}

export function setVaultPreviewCache(
  refKey: string,
  preview: VaultContentPreview,
  viewerUserId: string | null | undefined
): void {
  const id = viewerUserId?.trim() ?? ""
  if (!id) return
  if (scope?.userId !== id) {
    scope = { userId: id }
    previews.clear()
  }
  previews.set(refKey, preview)
}
