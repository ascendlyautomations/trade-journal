"use client"

import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import {
  AdminDetailPanel,
  AdminFieldBlock,
  AdminStatusBadge,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import { ADMIN_QUEUE_TEXTAREA_CLASS, adminQueueFormatDateTime } from "@/lib/adminQueueUi"
import {
  adminUserBanBadgeTone,
  adminUserCommunityBadgeTone,
  adminUserPrivacyBadgeTone,
} from "@/lib/adminUserUi"
import type { AdminUserDetailEnrichment } from "@/lib/adminUserDetailEnrichment"
import type { AdminUserActivityCounts, AdminUserListRow } from "@/lib/adminUsersDirectory"
import {
  adminUserDisplayName,
  classifyAdminUserSubscriptionFromDirectory,
  classifyAdminUserSubscriptionFromEntitlement,
} from "@/lib/adminUserSubscriptionDisplay"
import { AdminCopyableText } from "@/app/components/admin/users/AdminCopyableText"

const DELETE_PREVIEW_FIELDS: Array<
  [string, (p: Record<string, unknown>) => string | number]
> = [
  ["Username", (p) => (p.username ? `@${String(p.username)}` : "—")],
  ["Email", (p) => String(p.email || "—")],
  [
    "Created",
    (p) => (p.createdAt ? adminQueueFormatDateTime(String(p.createdAt)) : "—"),
  ],
  [
    "Last login",
    (p) => (p.lastLoginAt ? adminQueueFormatDateTime(String(p.lastLoginAt)) : "—"),
  ],
  ["Subscription", (p) => String(p.subscriptionStatus || "—")],
  ["Beta tester", (p) => (p.isBetaTester ? "Yes" : "No")],
  ["Trades", (p) => Number(p.tradeCount ?? 0)],
  ["Posts", (p) => Number(p.postCount ?? 0)],
  ["Comments", (p) => Number(p.commentCount ?? 0)],
  ["Messages", (p) => Number(p.messageCount ?? 0)],
  ["Rooms owned", (p) => Number(p.roomOwnershipCount ?? 0)],
  ["Followers", (p) => Number(p.followerCount ?? 0)],
  ["Affiliate", (p) => String(p.affiliateStatus || "—")],
  ["Stripe customer", (p) => String(p.stripeCustomerId || "—")],
]

export function AdminUserDetailPanel({
  user,
  counts,
  countsLoading,
  countsError,
  banReason,
  onBanReasonChange,
  moderationBusy,
  deleteView,
  deleteBlockedReason,
  deletePreview,
  deletePreviewLoading,
  deleteConfirm,
  onDeleteConfirmChange,
  deleteBusy,
  deleteError,
  onClose,
  onCommunityVisibility,
  onBan,
  onUnban,
  onOpenDeleteView,
  onCloseDeleteView,
  onPermanentlyDelete,
  enrichment,
  enrichmentLoading,
}: {
  user: AdminUserListRow
  enrichment: AdminUserDetailEnrichment | null
  enrichmentLoading: boolean
  counts: AdminUserActivityCounts | null
  countsLoading: boolean
  countsError: string | null
  banReason: string
  onBanReasonChange: (value: string) => void
  moderationBusy: boolean
  deleteView: boolean
  deleteBlockedReason: string | null
  deletePreview: Record<string, unknown> | null
  deletePreviewLoading: boolean
  deleteConfirm: string
  onDeleteConfirmChange: (value: string) => void
  deleteBusy: boolean
  deleteError: { message: string; step?: string | null; table?: string | null } | null
  onClose: () => void
  onCommunityVisibility: (hidden: boolean) => void
  onBan: () => void
  onUnban: () => void
  onOpenDeleteView: () => void
  onCloseDeleteView: () => void
  onPermanentlyDelete: () => void
}) {
  const directorySubscription = classifyAdminUserSubscriptionFromDirectory(user)
  const entitlementSubscription =
    enrichment?.entitlement != null
      ? classifyAdminUserSubscriptionFromEntitlement(enrichment.entitlement)
      : null
  const subscriptionDisplay = entitlementSubscription ?? directorySubscription

  return (
    <AdminDetailPanel
      title={adminUserDisplayName(user)}
      meta={user.username?.trim() ? `@${user.username.trim()}` : user.email || undefined}
      onClose={onClose}
    >
      <div className="flex items-center gap-3">
        <ProfileAvatarImg src={user.avatar_url} className="h-11 w-11" />
        <div className="flex flex-wrap gap-1.5">
          <AdminStatusBadge tone={subscriptionDisplay.tone}>
            {subscriptionDisplay.label}
          </AdminStatusBadge>
          <AdminStatusBadge tone={adminUserBanBadgeTone(user)}>
            {user.is_banned ? "Banned" : "Active"}
          </AdminStatusBadge>
          {user.is_hidden_from_community ? (
            <AdminStatusBadge tone={adminUserCommunityBadgeTone(user)}>Hidden</AdminStatusBadge>
          ) : null}
          <AdminStatusBadge tone={adminUserPrivacyBadgeTone(user)}>
            {user.is_private ? "Private" : "Public"}
          </AdminStatusBadge>
        </div>
      </div>

      <AdminFieldBlock label="Account overview">
        <dl className="tt-admin-queue-dl">
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">User id</dt>
            <dd className="tt-admin-queue-dl__dd">
              <AdminCopyableText value={user.id} label="user id" />
            </dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Username</dt>
            <dd className="tt-admin-queue-dl__dd">{user.username ? `@${user.username}` : "—"}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Display name</dt>
            <dd className="tt-admin-queue-dl__dd">{user.name?.trim() || "—"}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Email</dt>
            <dd className="tt-admin-queue-dl__dd truncate">{user.email || "—"}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Joined</dt>
            <dd className="tt-admin-queue-dl__dd tabular-nums">
              {adminQueueFormatDateTime(user.created_at)}
            </dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Last product activity</dt>
            <dd className="tt-admin-queue-dl__dd tabular-nums">
              {enrichmentLoading
                ? "…"
                : enrichment?.lastProductActiveAt
                  ? adminQueueFormatDateTime(enrichment.lastProductActiveAt)
                  : "—"}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-[0.6875rem] leading-relaxed text-[var(--tt-text-muted)]">
          Last auth sign-in is not exposed on the directory RPC. Open deletion preview for{" "}
          <span className="font-medium">Last login</span> from admin delete-preview (service role).
        </p>
      </AdminFieldBlock>

      <AdminFieldBlock label="Subscription & billing">
        {enrichmentLoading ? (
          <p className="text-xs text-[var(--tt-text-muted)]">Loading entitlement…</p>
        ) : enrichment?.entitlementLoadError ? (
          <p className="text-xs text-[var(--tt-negative)]">{enrichment.entitlementLoadError}</p>
        ) : null}
        <dl className="tt-admin-queue-dl">
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Classification</dt>
            <dd className="tt-admin-queue-dl__dd">{subscriptionDisplay.label}</dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Stripe status</dt>
            <dd className="tt-admin-queue-dl__dd">{user.subscription_status?.trim() || "—"}</dd>
          </div>
          {enrichment?.entitlement ? (
            <>
              <div className="tt-admin-queue-dl__row">
                <dt className="tt-admin-queue-dl__dt">Billing source</dt>
                <dd className="tt-admin-queue-dl__dd">{enrichment.entitlement.source}</dd>
              </div>
              {enrichment.entitlement.billingInterval ? (
                <div className="tt-admin-queue-dl__row">
                  <dt className="tt-admin-queue-dl__dt">Interval</dt>
                  <dd className="tt-admin-queue-dl__dd">{enrichment.entitlement.billingInterval}</dd>
                </div>
              ) : null}
              {enrichment.entitlement.trialEndsAt ? (
                <div className="tt-admin-queue-dl__row">
                  <dt className="tt-admin-queue-dl__dt">Trial ends</dt>
                  <dd className="tt-admin-queue-dl__dd tabular-nums">
                    {adminQueueFormatDateTime(enrichment.entitlement.trialEndsAt)}
                  </dd>
                </div>
              ) : null}
              {enrichment.entitlement.currentPeriodEndsAt ? (
                <div className="tt-admin-queue-dl__row">
                  <dt className="tt-admin-queue-dl__dt">Period ends</dt>
                  <dd className="tt-admin-queue-dl__dd tabular-nums">
                    {adminQueueFormatDateTime(enrichment.entitlement.currentPeriodEndsAt)}
                  </dd>
                </div>
              ) : null}
              {enrichment.entitlement.accessExpiresAt ? (
                <div className="tt-admin-queue-dl__row">
                  <dt className="tt-admin-queue-dl__dt">Access ends</dt>
                  <dd className="tt-admin-queue-dl__dd tabular-nums">
                    {adminQueueFormatDateTime(enrichment.entitlement.accessExpiresAt)}
                  </dd>
                </div>
              ) : null}
              {enrichment.entitlement.appleSubscriptionStatus ? (
                <div className="tt-admin-queue-dl__row">
                  <dt className="tt-admin-queue-dl__dt">Apple status</dt>
                  <dd className="tt-admin-queue-dl__dd">
                    {enrichment.entitlement.appleSubscriptionStatus}
                  </dd>
                </div>
              ) : null}
            </>
          ) : null}
        </dl>
        {!enrichment?.entitlement && directorySubscription.directoryLimitation ? (
          <p className="mt-2 text-[0.6875rem] text-[var(--tt-text-muted)]">
            {directorySubscription.directoryLimitation}
          </p>
        ) : null}
      </AdminFieldBlock>

      <AdminFieldBlock label="Referrals">
        <dl className="tt-admin-queue-dl">
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Their referral code</dt>
            <dd className="tt-admin-queue-dl__dd truncate">
              {enrichment?.profileReferralCode || user.referral_code?.trim() || "—"}
            </dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Affiliate program code</dt>
            <dd className="tt-admin-queue-dl__dd truncate">
              {enrichmentLoading ? "…" : enrichment?.affiliateProgramCode || "—"}
            </dd>
          </div>
          <div className="tt-admin-queue-dl__row">
            <dt className="tt-admin-queue-dl__dt">Referred by (signup)</dt>
            <dd className="tt-admin-queue-dl__dd truncate">
              {enrichmentLoading ? "…" : enrichment?.referredByLabel || "—"}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-[0.6875rem] text-[var(--tt-text-muted)]">
          Profile <span className="font-medium">referral_code</span> is the member&apos;s sharing
          code. <span className="font-medium">referred_by</span> is the code or affiliate id used at
          registration. Approved affiliate codes live in <span className="font-medium">affiliates</span>.
        </p>
      </AdminFieldBlock>

      <AdminFieldBlock label="Trading & platform activity">
        {countsError ? (
          <p className="text-xs text-[var(--tt-text-muted)]">Counts unavailable: {countsError}</p>
        ) : null}
        <div className="tt-admin-queue-metric-grid">
          {(
            [
              ["Trades", counts?.trades],
              ["Posts", counts?.posts],
              ["Achievements", counts?.achievements],
              ["Feedback", counts?.feedback],
              ["Support", counts?.supportTickets],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="tt-admin-queue-metric-tile">
              <p className="tt-admin-queue-metric-tile__label">{label}</p>
              <p className="tt-admin-queue-metric-tile__value">
                {countsLoading ? "…" : (value ?? "—")}
              </p>
            </div>
          ))}
        </div>
      </AdminFieldBlock>

      <AdminFieldBlock label="Community visibility">
        <p className="text-xs text-[var(--tt-text-muted)]">
          Hidden users can use TradeTraxs normally but are not discoverable or visible to other
          users.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <AdminStatusBadge tone={adminUserCommunityBadgeTone(user)}>
            {user.is_hidden_from_community ? "Hidden from community" : "Visible in community"}
          </AdminStatusBadge>
          <button
            type="button"
            role="switch"
            aria-checked={user.is_hidden_from_community}
            disabled={moderationBusy || deleteView}
            onClick={() => onCommunityVisibility(!user.is_hidden_from_community)}
            className={`tt-admin-queue-switch${user.is_hidden_from_community ? " tt-admin-queue-switch--on" : ""}`}
          >
            <span className="tt-admin-queue-switch__thumb" />
          </button>
        </div>
      </AdminFieldBlock>

      <AdminFieldBlock label="Moderation">
        {user.is_banned ? (
          <>
            <p className="text-xs text-[var(--tt-negative)]">This user is banned.</p>
            {user.banned_reason ? (
              <p className="mt-1 text-xs text-[var(--tt-text-muted)]">{user.banned_reason}</p>
            ) : null}
            <button
              type="button"
              disabled={moderationBusy || deleteView}
              onClick={onUnban}
              className="tt-admin-queue-btn tt-admin-queue-btn--primary mt-2"
            >
              Unban user
            </button>
          </>
        ) : (
          <>
            <label className="text-xs text-[var(--tt-text-muted)]">
              Ban reason (required to ban)
              <textarea
                value={banReason}
                onChange={(e) => onBanReasonChange(e.target.value)}
                rows={3}
                className={ADMIN_QUEUE_TEXTAREA_CLASS}
                placeholder="Explain why this account is being suspended…"
              />
            </label>
            <button
              type="button"
              disabled={moderationBusy || deleteView}
              onClick={onBan}
              className="tt-admin-queue-btn tt-admin-queue-btn--danger mt-2"
            >
              Ban user
            </button>
          </>
        )}
      </AdminFieldBlock>

      <div className="tt-admin-queue-danger-zone">
        <h3 className="text-sm font-semibold text-[var(--tt-text)]">Danger zone</h3>
        <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
          Permanently remove this account and all associated data. For internal administration and
          test-account cleanup only.
        </p>

        {!deleteView ? (
          <button
            type="button"
            disabled={Boolean(deleteBlockedReason)}
            onClick={onOpenDeleteView}
            className="tt-admin-queue-btn tt-admin-queue-btn--danger mt-3"
          >
            Delete user
          </button>
        ) : null}

        {deleteBlockedReason ? (
          <p className="mt-2 text-xs text-[var(--tt-warning)]">{deleteBlockedReason}</p>
        ) : null}

        {deleteView ? (
          <div className="mt-4 space-y-4 border-t border-[color:color-mix(in_srgb,var(--tt-negative)_20%,var(--tt-border))] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-medium">Review before deletion</h4>
              <button type="button" onClick={onCloseDeleteView} className="tt-admin-queue-btn text-xs">
                Back
              </button>
            </div>

            {deletePreviewLoading ? (
              <p className="text-sm text-[var(--tt-text-muted)]">Loading account summary…</p>
            ) : deletePreview ? (
              <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                {DELETE_PREVIEW_FIELDS.map(([label, getValue]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-2 rounded-md bg-[var(--tt-surface-nested)] px-3 py-2"
                  >
                    <dt className="text-[var(--tt-text-muted)]">{label}</dt>
                    <dd className="truncate text-right">{String(getValue(deletePreview))}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            <div className="rounded-md border border-[color:color-mix(in_srgb,var(--tt-negative)_25%,var(--tt-border))] bg-[var(--tt-surface-nested)] p-3 text-xs leading-relaxed">
              <p className="font-semibold">This action permanently removes:</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-[var(--tt-text-muted)]">
                <li>Profile, trades, posts, comments, messages</li>
                <li>Notifications, followers, trade rooms, affiliate data</li>
              </ul>
              <p className="mt-2 font-medium text-[var(--tt-text)]">This cannot be undone.</p>
            </div>

            <label className="block text-xs text-[var(--tt-text-muted)]">
              Type <span className="font-mono text-[var(--tt-negative)]">DELETE</span> to enable
              deletion
              <input
                value={deleteConfirm}
                onChange={(e) => onDeleteConfirmChange(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="tt-admin-queue-search mt-1 font-mono"
                placeholder="DELETE"
              />
            </label>

            {deleteError ? (
              <p className="text-sm text-[var(--tt-negative)]">{deleteError.message}</p>
            ) : null}

            <button
              type="button"
              disabled={deleteBusy || deleteConfirm !== "DELETE" || deletePreviewLoading}
              onClick={onPermanentlyDelete}
              className="tt-admin-queue-btn tt-admin-queue-btn--danger w-full"
            >
              {deleteBusy ? "Deleting…" : "Permanently delete user"}
            </button>
          </div>
        ) : null}
      </div>
    </AdminDetailPanel>
  )
}