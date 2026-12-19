"use client"

import { useParams, useRouter } from "next/navigation"
import WithdrawalDetailClient from "@/app/components/withdrawals/WithdrawalDetailClient"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useUserProfile } from "@/lib/useUserProfile"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"

export default function WithdrawalDetailPage() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const params = useParams()
  const { user, loading } = useUserProfile()
  const raw = params.itemId
  const historyItemId = decodeURIComponent(
    Array.isArray(raw) ? String(raw[0] ?? "") : String(raw ?? "")
  )

  if (!loading && !user) {
    router.replace("/login")
    return null
  }

  return (
    <div
      data-tt-withdrawals-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-withdrawals-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="mx-auto w-full min-w-0 max-w-2xl py-4 md:py-6">
        <WithdrawalDetailClient historyItemId={historyItemId} />
      </div>
    </div>
  )
}