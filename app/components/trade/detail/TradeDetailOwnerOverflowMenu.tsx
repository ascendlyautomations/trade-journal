"use client"

import { useEffect, useMemo, useState } from "react"
import { MoreHorizontal } from "lucide-react"
import DropdownMenu from "@/app/components/ui/DropdownMenu"
import VaultDestinationModal from "@/app/components/vault/VaultDestinationModal"
import type { VaultContentRef } from "@/lib/vault/types"
import { useVault } from "@/lib/vault/VaultProvider"

type TradeDetailOwnerOverflowMenuProps = {
  tradeId: string
  onEdit?: () => void
  onDelete?: () => void
  onShare?: () => void
  onCopyLink?: () => void
  onAnalyze?: () => void
  triggerClassName?: string
}

export default function TradeDetailOwnerOverflowMenu({
  tradeId,
  onEdit,
  onDelete,
  onShare,
  onCopyLink,
  onAnalyze,
  triggerClassName = "",
}: TradeDetailOwnerOverflowMenuProps) {
  const vaultRef: VaultContentRef = useMemo(
    () => ({ contentType: "trade", contentID: tradeId }),
    [tradeId]
  )
  const vault = useVault()
  const [vaultOpen, setVaultOpen] = useState(false)
  const vaulted = vault.stateFor(vaultRef).isVaulted

  useEffect(() => {
    vault.prefetch([vaultRef])
  }, [vault, vaultRef])

  const items = useMemo(
    () => [
      ...(onEdit ? [{ id: "edit", label: "Edit Trade", onSelect: onEdit }] : []),
      ...(onAnalyze
        ? [{ id: "analyze", label: "Trade AI", onSelect: onAnalyze }]
        : []),
      ...(onShare ? [{ id: "share", label: "Share", onSelect: onShare }] : []),
      ...(onCopyLink
        ? [{ id: "copy", label: "Copy Link", onSelect: onCopyLink }]
        : []),
      {
        id: "vault",
        label: vaulted ? "Manage in Vault" : "Add to Vault",
        onSelect: () => {
          vault.loadFoldersIfNeeded()
          setVaultOpen(true)
        },
      },
      ...(onDelete
        ? [
            {
              id: "delete",
              label: "Delete Trade",
              variant: "danger" as const,
              onSelect: onDelete,
            },
          ]
        : []),
    ],
    [onAnalyze, onCopyLink, onDelete, onEdit, onShare, vaulted]
  )

  if (items.length === 0) return null

  return (
  <>
      <DropdownMenu
        align="right"
        menuClassName="tt-trade-detail-v2-portaled-menu"
        trigger={
          <button
            type="button"
            className={`tt-trade-detail-v2-overflow-trigger inline-flex h-10 w-10 items-center justify-center rounded-md ${triggerClassName}`}
            aria-label="Trade actions"
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={2} aria-hidden />
          </button>
        }
        items={items}
      />
      <VaultDestinationModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        ref={vaultRef}
      />
    </>
  )
}