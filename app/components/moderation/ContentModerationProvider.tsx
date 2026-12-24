"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import ContentReportModal from "@/app/components/moderation/ContentReportModal"
import type { ContentReportRequest } from "@/lib/feedContentReport"
import { noteBlockedPeer } from "@/lib/blockedPeersClient"
import { setUserBlocked } from "@/lib/userBlocks"
import { applySocialRelationshipCacheInvalidation } from "@/lib/backendV2/socialCacheInvalidation.ts"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { ConfirmModal, useToast } from "@/app/components/ui"

type ContentModerationContextValue = {
  openReport: (request: ContentReportRequest) => void
  blockUser: (userId: string, displayName?: string | null) => Promise<void>
  confirmBlockUser: (userId: string, displayName?: string | null) => Promise<void>
}

const ContentModerationContext =
  createContext<ContentModerationContextValue | null>(null)

export function useContentModeration(): ContentModerationContextValue {
  const ctx = useContext(ContentModerationContext)
  if (!ctx) {
    throw new Error("useContentModeration requires ContentModerationProvider")
  }
  return ctx
}

export function useOptionalContentModeration(): ContentModerationContextValue | null {
  return useContext(ContentModerationContext)
}

export default function ContentModerationProvider({
  children,
}: {
  children: ReactNode
}) {
  const toast = useToast()
  const { user } = useUserProfile()
  const [reportOpen, setReportOpen] = useState(false)
  const [reportRequest, setReportRequest] =
    useState<ContentReportRequest | null>(null)
  const [blockPrompt, setBlockPrompt] = useState<{
    userId: string
    label: string
  } | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)

  const openReport = useCallback((request: ContentReportRequest) => {
    setReportRequest(request)
    setReportOpen(true)
  }, [])

  const blockUser = useCallback(
    async (userId: string) => {
      const result = await setUserBlocked(userId, true)
      if (!result.ok) {
        throw new Error(result.message)
      }
      noteBlockedPeer(userId)
      applySocialRelationshipCacheInvalidation(user?.id)
    },
    [user?.id]
  )

  const confirmBlockUser = useCallback(
    async (userId: string, displayName?: string | null) => {
      const label = String(displayName ?? "").trim() || "this user"
      setBlockPrompt({ userId, label })
    },
    []
  )

  const value = useMemo(
    () => ({ openReport, blockUser, confirmBlockUser }),
    [blockUser, confirmBlockUser, openReport]
  )

  return (
    <ContentModerationContext.Provider value={value}>
      {children}
      <ContentReportModal
        open={reportOpen}
        request={reportRequest}
        onClose={() => {
          setReportOpen(false)
          setReportRequest(null)
        }}
      />
      <ConfirmModal
        open={blockPrompt != null}
        title={`Block ${blockPrompt?.label ?? "user"}?`}
        description="They won't be able to interact with you on TradeTraxs."
        confirmLabel="Block"
        cancelLabel="Cancel"
        destructive
        loading={blockBusy}
        loadingLabel="Blocking…"
        onCancel={() => {
          if (!blockBusy) setBlockPrompt(null)
        }}
        onConfirm={async () => {
          if (!blockPrompt || blockBusy) return
          setBlockBusy(true)
          try {
            await blockUser(blockPrompt.userId)
            setBlockPrompt(null)
            toast.success({
              title: "User blocked",
              message: "They can no longer interact with you on TradeTraxs.",
            })
          } catch {
            toast.error({
              title: "Could not block",
              message: "Try again in a moment.",
            })
          } finally {
            setBlockBusy(false)
          }
        }}
      />
    </ContentModerationContext.Provider>
  )
}