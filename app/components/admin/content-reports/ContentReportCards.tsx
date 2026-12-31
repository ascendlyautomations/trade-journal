"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { AdminStatusBadge } from "@/app/components/admin/queue/AdminQueuePrimitives"
import type { AdminStatusBadgeTone } from "@/app/components/admin/queue/AdminQueuePrimitives"
import type {
  AdminContentReportEnrichment,
  AdminReportProfileSummary,
  AdminReportTargetPreview,
} from "@/lib/adminContentReports"
import {
  getProfileSummary,
  moderationStatusLabel,
  profileDisplayName,
  profileHandle,
} from "@/lib/adminContentReports"
import { profilePath } from "@/lib/profileRoutes"
import type { ContentReportStatus } from "@/lib/contentReports"

export function contentReportStatusTone(status: ContentReportStatus): AdminStatusBadgeTone {
  switch (status) {
    case "open":
      return "danger"
    case "reviewing":
      return "warning"
    case "resolved":
      return "success"
    case "dismissed":
      return "neutral"
    default:
      return "neutral"
  }
}

export function ContentReportProfileCard({
  title,
  profile,
  enrichment,
  userId,
}: {
  title: string
  profile: AdminReportProfileSummary | null
  enrichment: AdminContentReportEnrichment
  userId: string | null
}) {
  const resolved = profile ?? (userId ? getProfileSummary(enrichment, userId) : null)

  return (
    <div className="tt-admin-queue-field-block">
      <p className="tt-admin-queue-field-label">{title}</p>
      {resolved ? (
        <div className="flex items-start gap-3">
          <ProfileAvatarImg
            src={resolved.avatar_url}
            alt={profileDisplayName(resolved)}
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[var(--tt-text)]">{profileDisplayName(resolved)}</p>
            <p className="text-sm text-[var(--tt-text-muted)]">{profileHandle(resolved)}</p>
            {"is_banned" in resolved ? (
              <div className="mt-1">
                <AdminStatusBadge tone={resolved.is_banned ? "danger" : "success"}>
                  {moderationStatusLabel(resolved)}
                </AdminStatusBadge>
              </div>
            ) : null}
            <Link href={profilePath(resolved)} className="tt-admin-queue-link mt-2 inline-block">
              View profile
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--tt-text-muted)]">Profile unavailable</p>
      )}
    </div>
  )
}

export function ContentReportTargetCard({
  preview,
  targetTypeLabel,
}: {
  preview: AdminReportTargetPreview
  targetTypeLabel: string
}) {
  const sectionTitle = preview.targetType === "user" ? "Reported profile" : "Reported content"

  return (
    <div className="tt-admin-queue-field-block">
      <p className="tt-admin-queue-field-label">{sectionTitle}</p>
      <p className="text-xs text-[var(--tt-text-muted)]">{targetTypeLabel}</p>
      <p className="mt-1 font-medium text-[var(--tt-text)]">{preview.headline}</p>
      {preview.subline ? (
        <p className="mt-1 text-sm text-[var(--tt-text-muted)]">{preview.subline}</p>
      ) : null}
      {preview.unavailable ? (
        <p className="mt-2 text-xs text-[var(--tt-warning)]">
          Original content may have been deleted.
        </p>
      ) : null}
      {preview.href ? (
        <Link href={preview.href} className="tt-admin-queue-link mt-2 inline-block">
          {preview.viewLabel}
        </Link>
      ) : null}
    </div>
  )
}