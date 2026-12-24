"use client"

import "@/app/components/vault/vaultV2Canvas.css"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { useVault } from "@/lib/vault/VaultProvider"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { vaultListItems } from "@/lib/vault/repository"
import { resolveVaultItemHref } from "@/lib/vault/navigation"
import type { VaultContentFilter, VaultFolder, VaultItem } from "@/lib/vault/types"
import {
  vaultContentFilterLabel,
  vaultRefKey,
} from "@/lib/vault/types"
import { normalizedVaultFolderName } from "@/lib/vault/support"
import { createVaultHomeLoadGuard } from "@/lib/vault/vaultHomeLoadGuard"
import {
  hydrateVaultContentPreviews,
  type VaultContentPreview,
} from "@/lib/vault/vaultContentPreview"
import VaultItemGridCard from "./VaultItemGridCard"
import VaultHexagonIcon from "./VaultHexagonIcon"
import Modal from "@/app/components/ui/Modal"
import Button from "@/app/components/ui/Button"
import { Folder, FolderPlus, Pencil, Trash2 } from "lucide-react"

const FILTERS: VaultContentFilter[] = [
  "all",
  "trades",
  "clips",
  "posts",
  "achievements",
]

const FOLDER_PREVIEW_COUNT = 5

function relativeSavedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  })
}

type VaultHomeProps = {
  /** Settings column embed — same canvas scope, no standalone page shell. */
  embedded?: boolean
}

export default function VaultHome({ embedded = false }: VaultHomeProps) {
  const router = useRouter()
  const vault = useVault()
  const { user, loading: authLoading } = useUserProfile()
  const loadGuardRef = useRef(createVaultHomeLoadGuard())
  const previewGenRef = useRef(0)
  const unsaveInFlightRef = useRef<Set<string>>(new Set())

  const [filter, setFilter] = useState<VaultContentFilter>("all")
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [items, setItems] = useState<VaultItem[]>([])
  const [previews, setPreviews] = useState<Map<string, VaultContentPreview>>(
    () => new Map()
  )
  const [foldersExpanded, setFoldersExpanded] = useState(false)
  const folders = vault.folders
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [phase, setPhase] = useState<"idle" | "loading" | "loaded" | "failed">(
    "loading"
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [unsavingKeys, setUnsavingKeys] = useState<Set<string>>(() => new Set())
  const [newFolderOpen, setNewFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState("")
  const [renameTarget, setRenameTarget] = useState<VaultFolder | null>(null)
  const [renameName, setRenameName] = useState("")
  const [renameError, setRenameError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<VaultFolder | null>(null)
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null)

  const signedOut = !authLoading && !user?.id

  const visibleFolders = useMemo(() => {
    if (foldersExpanded || folders.length <= FOLDER_PREVIEW_COUNT) {
      return folders
    }
    return folders.slice(0, FOLDER_PREVIEW_COUNT)
  }, [folders, foldersExpanded])

  const loadPage = useCallback(
    async (reset: boolean) => {
      const token = reset
        ? loadGuardRef.current.bump()
        : loadGuardRef.current.current()
      if (reset) {
        setPhase((p) => (items.length === 0 ? "loading" : p))
        setErrorMessage(null)
      }
      try {
        await vault.refreshFolders()
        if (!loadGuardRef.current.isCurrent(token)) return

        const page = await vaultListItems(
          supabase,
          filter,
          selectedFolderId,
          reset ? null : nextCursor,
          30
        )
        if (!loadGuardRef.current.isCurrent(token)) return

        if (reset) {
          setItems(page.items)
          vault.prefetch(page.items.map((i) => i.ref))
        } else {
          setItems((prev) => {
            const ids = new Set(prev.map((i) => i.id))
            const merged = [
              ...prev,
              ...page.items.filter((i) => !ids.has(i.id)),
            ]
            vault.prefetch(page.items.map((i) => i.ref))
            return merged
          })
        }
        setNextCursor(page.nextCursor)
        setPhase("loaded")
      } catch {
        if (!loadGuardRef.current.isCurrent(token)) return
        if (reset && items.length === 0) {
          setPhase("failed")
          setErrorMessage("Couldn’t load Vault. Try again.")
        }
      }
    },
    [filter, items.length, nextCursor, selectedFolderId, vault]
  )

  useEffect(() => {
    vault.loadFoldersIfNeeded()
    if (authLoading || !user?.id) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- vault list bootstrap on filter/folder change
    void loadPage(true)
  }, [filter, selectedFolderId, vault.homeInvalidated, authLoading, user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (items.length === 0) return
    const gen = (previewGenRef.current += 1)
    void hydrateVaultContentPreviews(supabase, items, user?.id).then((map) => {
      if (gen !== previewGenRef.current) return
      setPreviews(map)
    })
  }, [items, user?.id])

  useEffect(() => {
    const node = loadMoreSentinelRef.current
    if (!node || !nextCursor || loadingMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return
        setLoadingMore(true)
        void loadPage(false).finally(() => setLoadingMore(false))
      },
      { rootMargin: "160px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [loadPage, loadingMore, nextCursor, items.length])

  const selectFilter = (next: VaultContentFilter) => {
    if (next === filter && selectedFolderId === null) return
    loadGuardRef.current.bump()
    setFilter(next)
    setSelectedFolderId(null)
    setItems([])
    setPreviews(new Map())
    setNextCursor(null)
    setPhase("loading")
  }

  const selectFolder = (folder: VaultFolder) => {
    loadGuardRef.current.bump()
    setSelectedFolderId((current) =>
      current === folder.id ? null : folder.id
    )
    setItems([])
    setPreviews(new Map())
    setNextCursor(null)
    setPhase("loading")
  }

  const openItem = async (item: VaultItem) => {
    const key = vaultRefKey(item.ref)
    const preview = previews.get(key)
    if (preview?.status === "unavailable") return
    const href = await resolveVaultItemHref(supabase, item)
    router.push(href)
  }

  const handleUnsave = async (item: VaultItem) => {
    const key = vaultRefKey(item.ref)
    if (unsaveInFlightRef.current.has(key)) return
    unsaveInFlightRef.current.add(key)
    setUnsavingKeys((prev) => new Set(prev).add(key))
    const ok = await vault.removeFromVault(item.ref)
    unsaveInFlightRef.current.delete(key)
    setUnsavingKeys((prev) => {
      const next = new Set(prev)
      next.delete(key)
      return next
    })
    if (ok) {
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      setPreviews((prev) => {
        const next = new Map(prev)
        next.delete(key)
        return next
      })
    }
  }

  const handleCreateFolder = async () => {
    const created = await vault.createFolder(newFolderName)
    if (created) {
      setNewFolderName("")
      setNewFolderOpen(false)
      void loadPage(true)
    }
  }

  const handleRename = async () => {
    if (!renameTarget) return
    const err = await vault.renameFolder(renameTarget.id, renameName)
    if (err) {
      setRenameError(err)
      return
    }
    setRenameTarget(null)
    setRenameName("")
    setRenameError(null)
  }

  const handleDeleteFolder = async () => {
    if (!deleteTarget) return
    const ok = await vault.deleteFolder(deleteTarget.id)
    if (ok) {
      if (selectedFolderId === deleteTarget.id) {
        setSelectedFolderId(null)
      }
      setDeleteTarget(null)
      void loadPage(true)
    }
  }

  const emptyTitle =
    filter !== "all" || selectedFolderId
      ? "No saved items here"
      : "Nothing saved yet"

  const emptyMessage =
    filter !== "all" || selectedFolderId
      ? "Try another category or folder, or save content from the feed and your trades."
      : "Tap the hexagon on posts, trades, clips, and achievements to add them here."

  return (
    <div
      data-tt-vault-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={
        embedded ? "tt-vault-v2-root--embedded min-w-0 w-full" : "tt-vault-v2-root"
      }
    >
      <div className="tt-vault-v2-stack">
      <div
        className="tt-vault-v2-filter-bar"
        role="tablist"
        aria-label="Vault categories"
      >
        {FILTERS.map((f) => {
          const selected = filter === f && selectedFolderId === null
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectFilter(f)}
              data-active={selected ? "true" : "false"}
              className="tt-vault-v2-filter"
            >
              {vaultContentFilterLabel(f)}
            </button>
          )
        })}
      </div>

      <section className="tt-vault-v2-panel">
        <div className="tt-vault-v2-section-head">
          <h2 className="tt-vault-v2-section-title">Folders</h2>
          <button
            type="button"
            className="tt-vault-v2-btn-secondary"
            onClick={() => setNewFolderOpen(true)}
          >
            <FolderPlus className="h-4 w-4 shrink-0" aria-hidden />
            New Folder
          </button>
        </div>
        <div className="tt-vault-v2-panel-divider" role="presentation" />
        <div className="tt-vault-v2-panel-body">
        {folders.length === 0 ? (
          <div className="tt-vault-v2-folders-empty">
            <Folder
              className="h-7 w-7 shrink-0 text-[color:var(--tt-text-muted)]"
              aria-hidden
            />
            <div className="min-w-0">
              <p className="tt-vault-v2-folders-empty-title">No folders yet</p>
              <p className="tt-vault-v2-folders-empty-msg">
                Group saved trades, posts, and clips for faster browsing.
              </p>
            </div>
          </div>
        ) : (
          <>
            <ul className="tt-vault-v2-folder-grid">
              {visibleFolders.map((folder) => {
                const active = selectedFolderId === folder.id
                return (
                  <li key={folder.id}>
                    <div
                      className={`tt-vault-v2-folder-card group${active ? " tt-vault-v2-folder-card--active" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => selectFolder(folder)}
                        className="tt-vault-v2-folder-card-main"
                      >
                        <Folder
                          className="h-5 w-5 shrink-0 text-[color:var(--tt-accent)]"
                          aria-hidden
                        />
                        <span className="truncate font-medium">{folder.name}</span>
                      </button>
                      <div className="tt-vault-v2-folder-card-actions">
                        <button
                          type="button"
                          className="tt-vault-v2-icon-btn"
                          aria-label={`Rename ${folder.name}`}
                          onClick={() => {
                            setRenameTarget(folder)
                            setRenameName(folder.name)
                            setRenameError(null)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="tt-vault-v2-icon-btn tt-vault-v2-icon-btn--danger"
                          aria-label={`Delete ${folder.name}`}
                          onClick={() => setDeleteTarget(folder)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            {folders.length > FOLDER_PREVIEW_COUNT ? (
              <button
                type="button"
                className="tt-vault-v2-show-more"
                onClick={() => setFoldersExpanded((v) => !v)}
              >
                {foldersExpanded ? "Show less" : "Show more"}
              </button>
            ) : null}
          </>
        )}
        </div>
      </section>

      <section className="tt-vault-v2-panel">
        <h2 className="tt-vault-v2-section-title tt-vault-v2-panel-heading">
          {selectedFolderId ? "In folder" : "Recent"}
        </h2>
        <div className="tt-vault-v2-panel-divider" role="presentation" />
        <div className="tt-vault-v2-panel-body">
        {authLoading || (!signedOut && phase === "loading" && items.length === 0) ? (
          <p className="py-8 text-center text-sm text-[color:var(--tt-text-tertiary)]">
            Loading…
          </p>
        ) : null}

        {signedOut ? (
          <div className="tt-vault-v2-error">
            Sign in to view your Vault.
          </div>
        ) : null}

        {!signedOut && phase === "failed" && errorMessage ? (
          <div className="tt-vault-v2-error">
            {errorMessage}
            <button
              type="button"
              className="ml-2 underline"
              onClick={() => void loadPage(true)}
            >
              Retry
            </button>
          </div>
        ) : null}

        {!signedOut &&
        !authLoading &&
        phase !== "loading" &&
        items.length === 0 &&
        phase !== "failed" ? (
          <div className="tt-vault-v2-empty">
            <div className="tt-vault-v2-empty-icon" aria-hidden>
              <VaultHexagonIcon className="h-9 w-9 text-[color:var(--tt-accent)]" />
            </div>
            <p className="tt-vault-v2-empty-title">{emptyTitle}</p>
            <p className="tt-vault-v2-empty-msg">{emptyMessage}</p>
          </div>
        ) : null}

        {!signedOut && items.length > 0 ? (
          <div className="tt-vault-v2-grid">
            {items.map((item) => {
              const key = vaultRefKey(item.ref)
              return (
                <VaultItemGridCard
                  key={item.id}
                  item={item}
                  preview={previews.get(key)}
                  savedLabel={relativeSavedAt(item.createdAt)}
                  onOpen={() => void openItem(item)}
                  onUnsave={() => void handleUnsave(item)}
                  unsaving={unsavingKeys.has(key)}
                />
              )
            })}
          </div>
        ) : null}

        <div ref={loadMoreSentinelRef} className="h-1" aria-hidden />
        {loadingMore ? (
          <p className="py-2 text-center text-xs text-[color:var(--tt-text-tertiary)]">
            Loading more…
          </p>
        ) : null}
        </div>
      </section>
      </div>

      <Modal
        open={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        title="New Folder"
        size="sm"
      >
        <input
          value={newFolderName}
          onChange={(e) => setNewFolderName(e.target.value)}
          placeholder="Folder name"
          className="tt-vault-v2-modal-input"
          maxLength={64}
        />
        <Button
          disabled={normalizedVaultFolderName(newFolderName) == null}
          onClick={() => void handleCreateFolder()}
        >
          Create
        </Button>
      </Modal>

      <Modal
        open={renameTarget != null}
        onClose={() => setRenameTarget(null)}
        title="Rename Folder"
        size="sm"
      >
        <input
          value={renameName}
          onChange={(e) => setRenameName(e.target.value)}
          className="tt-vault-v2-modal-input"
          maxLength={64}
        />
        {renameError ? (
          <p className="mb-2 text-xs text-[color:var(--tt-negative)]">
            {renameError}
          </p>
        ) : null}
        <Button
          disabled={normalizedVaultFolderName(renameName) == null}
          onClick={() => void handleRename()}
        >
          Save
        </Button>
      </Modal>

      <Modal
        open={deleteTarget != null}
        onClose={() => setDeleteTarget(null)}
        title="Delete Folder?"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <button
              type="button"
              className="tt-vault-v2-modal-danger"
              onClick={() => void handleDeleteFolder()}
            >
              Delete
            </button>
          </div>
        }
      >
        <p className="text-sm text-[color:var(--tt-text-tertiary)]">
          Items stay in your Vault; only the folder is removed.
        </p>
      </Modal>
    </div>
  )
}