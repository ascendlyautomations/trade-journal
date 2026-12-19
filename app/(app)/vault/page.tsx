"use client"

import VaultHome from "@/app/components/vault/VaultHome"
import "@/app/components/vault/vaultV2Canvas.css"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"

export default function VaultPage() {
  useScrollPageTopOnMount()

  return (
    <main
      data-tt-vault-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-vault-v2-page min-w-0 w-full ${AUTH_PAGE_CONTAINER_CLASS} max-lg:px-3 max-lg:pb-4`}
    >
      <div className="tt-vault-v2-inner">
        <VaultHome />
      </div>
    </main>
  )
}