"use client"

import Link from "next/link"
import CustomSelect from "@/app/components/CustomSelect"
import {
  AdminDetailPanel,
  AdminFieldBlock,
  AdminStatusBadge,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import {
  ContentReportProfileCard,
  ContentReportTargetCard,
} from "@/app/components/admin/content-reports/ContentReportCards"
import type { AdminContentReportEnrichment, AdminReportProfileSummary } from "@/lib/adminContentReports"
import { getProfileSummary, getTargetPreview, profileHandle } from "@/lib/adminContentReports"
import {
  ADMIN_QUEUE_SELECT_TRIGGER,
  ADMIN_QUEUE_TEXTAREA_CLASS,
  adminQueueFormatDateTime,
  adminQueuePreviewText,
} from "@/lib/adminQueueUi"
import { profilePath } from "@/lib/profileRoutes"
import {
  CONTENT_REPORT_STATUSES,
  contentReportReasonLabel,
  contentReportStatusLabel,
  contentReportTargetLabel,
  type ContentReportRow,
  type ContentReportStatus,
} from "@/lib/contentReports"

export function ContentReportDetailPanel({
  report,
  enrichment,
  reportedUserId,
  reportedProfile,
  targetPreview,
  detailStatus,
  onDetailStatusChange,
  banReason,
  onBanReasonChange,
  moderationBusy,
  savingDetail,
  showTechnicalDetails,
  onToggleTechnicalDetails,
  onClose,
  onSaveStatus,
  onBan,
  onUnban,
}: {
  report: ContentReportRow
  enrichment: AdminContentReportEnrichment
  reportedUserId: string | null
  reportedProfile: AdminReportProfileSummary | null
  targetPreview: ReturnType<typeof getTargetPreview>
  detailStatus: ContentReportStatus
  onDetailStatusChange: (status: ContentReportStatus) => void
  banReason: string
  onBanReasonChange: (value: string) => void
  moderationBusy: boolean
  savingDetail: boolean
  showTechnicalDetails: boolean
  onToggleTechnicalDetails: () => void
  onClose: () => void
  onSaveStatus: () => void
  onBan: () => void
  onUnban: () => void
}) {
  const typeLabel = contentReportTargetLabel(report.target_type)

  return (
    <AdminDetailPanel
      title="Report detail"
      meta={`Submitted ${adminQueueFormatDateTime(report.created_at)}`}
      onClose={onClose}
      actions={
        <button
          type="button"
          disabled={savingDetail}
          onClick={onSaveStatus}
          className="tt-admin-queue-btn tt-admin-queue-btn--primary"
        >
          {savingDetail ? "Saving…" : "Save status"}
        </button>
      }
    >
      <AdminFieldBlock label="Summary">
        <dl className="tt-admin-queue-dl">
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Type</dt>
            <dd className="tt-admin-queue-dl__dd">{typeLabel}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Reason</dt>
            <dd className="tt-admin-queue-dl__dd">{contentReportReasonLabel(report.reason)}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Status</dt>
            <dd className="tt-admin-queue-dl__dd">
              <AdminStatusBadge tone="accent">{contentReportStatusLabel(report.status)}</AdminStatusBadge>
            </dd>
          </div>
        </dl>
        <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--tt-text)]">
          {adminQueuePreviewText(report.details, 2000)}
        </p>
      </AdminFieldBlock>

      <ContentReportTargetCard preview={targetPreview} targetTypeLabel={typeLabel} />

      {reportedUserId ? (
        <ContentReportProfileCard
          title="Reported user"
          profile={reportedProfile}
          enrichment={enrichment}
          userId={reportedUserId}
        />
      ) : null}

      <ContentReportProfileCard
        title="Reporter"
        profile={getProfileSummary(enrichment, report.reporter_user_id)}
        enrichment={enrichment}
        userId={report.reporter_user_id}
      />

      {reportedUserId ? (
        <AdminFieldBlock label="Moderation actions">
          <p className="text-xs text-[var(--tt-text-muted)]">
            Uses the existing platform ban system from Admin → Users.
          </p>
          {reportedProfile?.is_banned ? (
            <>
              <p className="mt-2 text-xs text-[var(--tt-negative)]">
                This user is banned
                {reportedProfile.banned_reason ? `: ${reportedProfile.banned_reason}` : "."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {reportedProfile ? (
                  <Link href={profilePath(reportedProfile)} className="tt-admin-queue-btn">
                    View profile
                  </Link>
                ) : null}
                <Link href="/admin/users" className="tt-admin-queue-btn">
                  Open Users admin
                </Link>
                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={onUnban}
                  className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                >
                  Unban user
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="mt-2 block text-xs text-[var(--tt-text-muted)]">
                Ban reason (required)
                <textarea
                  value={banReason}
                  onChange={(e) => onBanReasonChange(e.target.value)}
                  rows={3}
                  className={ADMIN_QUEUE_TEXTAREA_CLASS}
                  placeholder="Explain why this account is being banned…"
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {reportedProfile ? (
                  <Link href={profilePath(reportedProfile)} className="tt-admin-queue-btn">
                    View profile
                  </Link>
                ) : null}
                <Link href="/admin/users" className="tt-admin-queue-btn">
                  Open Users admin
                </Link>
                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={onBan}
                  className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                >
                  Ban {profileHandle(reportedProfile)}
                </button>
              </div>
            </>
          )}
        </AdminFieldBlock>
      ) : null}

      <AdminFieldBlock label="Update status">
        <CustomSelect
          value={detailStatus}
          onChange={(v) => onDetailStatusChange(v as ContentReportStatus)}
          options={CONTENT_REPORT_STATUSES.map((s) => ({
            value: s,
            label: contentReportStatusLabel(s),
          }))}
          triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
        />
      </AdminFieldBlock>

      <div className="tt-admin-queue-field-block">
        <button
          type="button"
          className="text-xs font-semibold uppercase tracking-wide text-[var(--tt-text-muted)] hover:text-[var(--tt-text)]"
          onClick={onToggleTechnicalDetails}
        >
          Technical details {showTechnicalDetails ? "▾" : "▸"}
        </button>
        {showTechnicalDetails ? (
          <dl className="tt-admin-queue-dl mt-2 text-xs">
            <div className="tt-admin-queue-dl__row">
              <dt className="tt-admin-queue-dl__dt">Report ID</dt>
              <dd className="tt-admin-queue-dl__dd font-mono break-all">{report.id}</dd>
            </div>
            <div className="tt-admin-queue-dl__row">
              <dt className="tt-admin-queue-dl__dt">Target ID</dt>
              <dd className="tt-admin-queue-dl__dd font-mono break-all">{report.target_id}</dd>
            </div>
            <div className="tt-admin-queue-dl__row">
              <dt className="tt-admin-queue-dl__dt">Reported user ID</dt>
              <dd className="tt-admin-queue-dl__dd font-mono break-all">
                {report.reported_user_id ?? "—"}
              </dd>
            </div>
            <div className="tt-admin-queue-dl__row">
              <dt className="tt-admin-queue-dl__dt">Reporter user ID</dt>
              <dd className="tt-admin-queue-dl__dd font-mono break-all">{report.reporter_user_id}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </AdminDetailPanel>
  )
}