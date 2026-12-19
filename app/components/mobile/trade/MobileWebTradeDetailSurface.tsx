"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { MoreHorizontal } from "lucide-react"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import TradeCopyTradingDetails from "@/app/components/trade/TradeCopyTradingDetails"
import {
  TradeSocialCommentsSection,
  TradeSocialEngagementBar,
  TradeSocialProvider,
} from "@/app/components/TradeSocialLayer"
import FeedPostHeader from "@/app/components/feed/FeedPostHeader"
import TradeDetailAuthorSubline from "@/app/components/trade/TradeDetailAuthorSubline"
import DropdownMenu from "@/app/components/ui/DropdownMenu"
import ExpandableText from "@/app/components/ui/ExpandableText"
import VaultDestinationModal from "@/app/components/vault/VaultDestinationModal"
import { MOBILE_WEB_CARD_CLASS } from "@/lib/mobileWebPageSurface"
import type { VaultContentRef } from "@/lib/vault/types"
import { useVault } from "@/lib/vault/VaultProvider"
import { formatMoneyUnknown, formatSignedPnlDisplay } from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import { publicTradeCaptionFromRow } from "@/lib/tradeSocialDetailDisplay"
import { isCopyTradedTrade } from "@/lib/tradeCopyTrading"
import { profilePath } from "@/lib/profileRoutes"
import { profileSeoDisplayName } from "@/lib/publicSeo"
import type { ReelRow } from "@/lib/reels"
import JournalTradeDetailPsychology from "@/app/components/trade/detail/JournalTradeDetailPsychology"
import JournalTradeDetailComparison from "@/app/components/trade/detail/JournalTradeDetailComparison"
import {
  buildJournalDetailExecutionMetrics,
  buildJournalDetailSummaryMetrics,
  journalDetailIdentityLine,
  tradeHasJournalPsychology,
  type JournalDetailMetric,
} from "@/lib/tradeDetailJournalPresentation"

type OwnerProfile = {
  id: string
  username?: string | null
  name?: string | null
  avatar_url?: string | null
} | null

type MobileWebTradeDetailSurfaceProps = {
  trade: any
  tradeId: string
  userId?: string
  ownerProfile: OwnerProfile
  ownerAccounts: any[]
  imgSrc: string | null
  attachedReel: ReelRow | null
  onOpenLightbox: (url: string) => void
  onViewReel: () => void
  onEdit?: () => void
  onDelete?: () => void
  onShare?: () => void
  onCopyLink?: () => void
  onAnalyze?: () => void
}

function metricToneClass(tone?: JournalDetailMetric["tone"]) {
  if (tone === "positive") return "text-[color:var(--tt-positive)]"
  if (tone === "negative") return "text-[color:var(--tt-negative)]"
  return "text-foreground"
}

function DetailMetricCell({ metric }: { metric: JournalDetailMetric }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {metric.label}
      </p>
      {metric.financialValue !== undefined ? (
        <SignedFinancialText
          value={metric.financialValue}
          format={(amount) => formatMoneyUnknown(amount, { empty: "—" })}
          className="truncate text-[13px] font-semibold tabular-nums"
        />
      ) : (
        <p
          className={`truncate text-[13px] font-semibold tabular-nums ${metricToneClass(
            metric.tone
          )}`}
        >
          {metric.value}
        </p>
      )}
      {metric.sub ? (
        <p className="truncate text-[10px] text-muted-foreground">{metric.sub}</p>
      ) : null}
      {metric.sub2 ? (
        <p className="truncate text-[10px] text-muted-foreground tabular-nums">
          {metric.sub2}
        </p>
      ) : null}
    </div>
  )
}

function JournalSectionTitle({ children }: { children: string }) {
  return (
    <h2 className="tt-trade-detail-v2-section-title px-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  )
}

export default function MobileWebTradeDetailSurface({
  trade,
  tradeId,
  userId,
  ownerProfile,
  ownerAccounts,
  imgSrc,
  attachedReel,
  onOpenLightbox,
  onViewReel,
  onEdit,
  onDelete,
  onShare,
  onCopyLink,
  onAnalyze,
}: MobileWebTradeDetailSurfaceProps) {
  const isOwner = Boolean(userId && trade.user_id && String(trade.user_id) === userId)
  const accountRow = useMemo(() => {
    const aid = trade.account_id ?? trade.trading_account_id
    if (!aid || !ownerAccounts.length) return null
    return (
      ownerAccounts.find((row) => String(row.id) === String(aid)) ?? null
    )
  }, [ownerAccounts, trade.account_id, trade.trading_account_id])

  const identity = useMemo(
    () => journalDetailIdentityLine(trade, accountRow),
    [trade, accountRow]
  )
  const summaryMetrics = useMemo(
    () => buildJournalDetailSummaryMetrics(trade),
    [trade]
  )
  const executionMetrics = useMemo(
    () => buildJournalDetailExecutionMetrics(trade),
    [trade]
  )

  const pnl = Number(trade.pnl)
  const pnlFinancial = Number.isFinite(pnl) ? pnl : null

  const publicCaption = publicTradeCaptionFromRow(trade)
  const privateNotes =
    isOwner && trade.notes != null && String(trade.notes).trim() !== ""
      ? String(trade.notes)
      : null
  const setupNotes =
    isOwner &&
    trade.setup_description != null &&
    String(trade.setup_description).trim() !== ""
      ? String(trade.setup_description)
      : null

  const sideClass = /^long$/i.test(identity.side)
    ? "text-emerald-400"
    : /^short$/i.test(identity.side)
      ? "text-red-400"
      : "text-muted-foreground"

  const vaultRef: VaultContentRef = {
    contentType: "trade",
    contentID: tradeId,
  }
  const vault = useVault()
  const [vaultOpen, setVaultOpen] = useState(false)
  useEffect(() => {
    vault.prefetch([vaultRef])
  }, [vault, vaultRef.contentID])
  const vaulted = vault.stateFor(vaultRef).isVaulted
  const overflowItems = [
    ...(onShare ? [{ id: "share", label: "Share", onSelect: onShare }] : []),
    ...(onCopyLink
      ? [{ id: "copy", label: "Copy Link", onSelect: onCopyLink }]
      : []),
    ...(onAnalyze
      ? [{ id: "analyze", label: "Trade AI", onSelect: onAnalyze }]
      : []),
    {
      id: "vault",
      label: vaulted ? "Manage in Vault" : "Add to Vault",
      onSelect: () => {
        vault.loadFoldersIfNeeded()
        setVaultOpen(true)
      },
    },
    ...(onEdit ? [{ id: "edit", label: "Edit Trade", onSelect: onEdit }] : []),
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
  ]

  const media = (
    <TradeDetailMediaWithClipOverlay
      imageSrc={imgSrc}
      displayMode={trade.image_display_mode as string | null | undefined}
      imageCrop={trade.image_crop}
      attachedReel={attachedReel}
      onOpenImage={(url) => onOpenLightbox(url)}
      onOpenClip={attachedReel ? onViewReel : undefined}
      imageClassName="overflow-hidden rounded-[14px]"
    />
  )

  const ownerIdentityHeader = (
    <div className="px-0.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <p className="tt-trade-detail-v2-ticker text-[20px] font-semibold tracking-tight text-foreground">
              {identity.ticker}
            </p>
            {identity.accountLine ? (
              <>
                <span className="text-[15px] font-medium text-muted-foreground/80">
                  |
                </span>
                <span className="tt-trade-detail-v2-account text-[14px] font-medium">
                  {identity.accountLine}
                </span>
              </>
            ) : null}
            {identity.modeBadge ? (
              <span className="tt-trade-detail-v2-mode-badge">
                {identity.modeBadge}
              </span>
            ) : null}
          </div>
          <p
            className={`tt-trade-detail-v2-side text-[11px] font-semibold uppercase tracking-wide ${sideClass}`}
          >
            {identity.side}
          </p>
          {identity.timingLine ? (
            <p className="tt-trade-detail-v2-timing text-[12px] tabular-nums text-muted-foreground">
              {identity.timingLine}
            </p>
          ) : null}
          {isCopyTradedTrade(trade) ? (
            <CopyTradedBadge trade={trade} className="mt-1" />
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <SignedFinancialText
            value={pnlFinancial}
            format={(amount) => formatSignedPnlDisplay(amount)}
            className="tt-trade-detail-v2-pnl-headline text-[20px] font-semibold tabular-nums"
          />
          {identity.accountNumber ? (
            <p className="tt-trade-detail-v2-muted text-[11px] tabular-nums">
              Acct #{identity.accountNumber}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )

  const quickStats = (
    <div className={`${MOBILE_WEB_CARD_CLASS} rounded-[18px] px-3 py-3`}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
        {summaryMetrics.map((metric) => (
          <DetailMetricCell key={metric.id} metric={metric} />
        ))}
      </div>
    </div>
  )

  const hasJournalNotes = Boolean(publicCaption || privateNotes)
  const hasJournalContent =
    hasJournalNotes || setupNotes || tradeHasJournalPsychology(trade)

  const journalBlock =
    isOwner && hasJournalContent ? (
      <div className="flex flex-col gap-2.5">
        {hasJournalNotes ? (
          <div
            className={`${MOBILE_WEB_CARD_CLASS} space-y-2 rounded-[18px] px-3 py-3`}
          >
            <JournalSectionTitle>Notes</JournalSectionTitle>
            {publicCaption ? (
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                {publicCaption}
              </p>
            ) : null}
            {publicCaption && privateNotes ? (
              <div className="my-2 h-px bg-[color:var(--tt-border)]" />
            ) : null}
            {privateNotes ? (
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">
                {privateNotes}
              </p>
            ) : null}
          </div>
        ) : null}
        {setupNotes ? (
          <div
            className={`${MOBILE_WEB_CARD_CLASS} space-y-2 rounded-[18px] px-3 py-3`}
          >
            <JournalSectionTitle>Setup</JournalSectionTitle>
            <ExpandableText className="text-[13px] leading-relaxed">
              {setupNotes}
            </ExpandableText>
          </div>
        ) : null}
        {tradeHasJournalPsychology(trade) ? (
          <div className={`${MOBILE_WEB_CARD_CLASS} rounded-[18px] px-3 py-3`}>
            <JournalTradeDetailPsychology trade={trade} />
          </div>
        ) : null}
      </div>
    ) : null

  const executionBlock = isOwner ? (
    <div className={`${MOBILE_WEB_CARD_CLASS} space-y-3 rounded-[18px] px-3 py-3`}>
      <JournalSectionTitle>Trade details</JournalSectionTitle>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        {executionMetrics.map((metric) => (
          <DetailMetricCell key={metric.id} metric={metric} />
        ))}
      </div>
    </div>
  ) : null

  const tradeAi = onAnalyze ? (
    <button
      type="button"
      onClick={onAnalyze}
      className={`${MOBILE_WEB_CARD_CLASS} w-full rounded-[18px] px-3 py-3 text-left`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        Trade AI
      </p>
      <p className="mt-1 text-[15px] font-semibold text-foreground">
        Analyze this trade
      </p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        Open TradeTraxs AI with this trade selected.
      </p>
    </button>
  ) : null

  const sideClassVisitor = /^long$/i.test(identity.side)
    ? "text-emerald-400"
    : /^short$/i.test(identity.side)
      ? "text-red-400"
      : "text-muted-foreground"

  const visitorHeadline = (
    <div className="px-0.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-[20px] font-semibold tracking-tight text-foreground">
            {identity.ticker}
          </p>
          <p
            className={`text-[11px] font-semibold uppercase tracking-wide ${sideClassVisitor}`}
          >
            {identity.side}
          </p>
          {isCopyTradedTrade(trade) ? (
            <CopyTradedBadge trade={trade} className="mt-1" />
          ) : null}
        </div>
        <SignedFinancialText
          value={pnlFinancial}
          format={(amount) => formatSignedPnlDisplay(amount)}
          className="shrink-0 text-[20px] font-semibold tabular-nums"
        />
      </div>
    </div>
  )

  const visitorStats = (
    <div className={`${MOBILE_WEB_CARD_CLASS} rounded-[18px] px-3 py-3`}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
        {summaryMetrics.map((metric) => (
          <DetailMetricCell key={metric.id} metric={metric} />
        ))}
      </div>
    </div>
  )

  const visitorCaption = publicCaption ? (
    <p className="whitespace-pre-wrap px-0.5 text-[14px] leading-relaxed text-foreground">
      {publicCaption}
    </p>
  ) : null

  return (
    <div className="flex min-w-0 flex-col gap-2.5 overflow-x-hidden pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground">
      {!isOwner && ownerProfile ? (
        <FeedPostHeader
          userId={String(ownerProfile.id)}
          avatarUrl={ownerProfile.avatar_url ?? null}
          username={
            profileSeoDisplayName(ownerProfile) ||
            ownerProfile.username ||
            "User"
          }
          meta={
            <TradeDetailAuthorSubline
              username={ownerProfile.username}
              trade={trade}
            />
          }
        />
      ) : null}

      {isOwner ? (
        <>
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">{ownerIdentityHeader}</div>
            {overflowItems.length > 0 ? (
              <DropdownMenu
                align="right"
                trigger={
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground">
                    <MoreHorizontal className="h-5 w-5" strokeWidth={2} aria-hidden />
                    <span className="sr-only">Trade actions</span>
                  </span>
                }
                items={overflowItems}
              />
            ) : null}
          </div>
          {quickStats}
          {journalBlock}
          {media}
          {executionBlock}
          <JournalTradeDetailComparison trade={trade} />
          <TradeCopyTradingDetails trade={trade} accounts={ownerAccounts} />
          {tradeAi}
          <VaultDestinationModal
            open={vaultOpen}
            onClose={() => setVaultOpen(false)}
            ref={vaultRef}
          />
        </>
      ) : (
        <TradeSocialProvider
          tradeId={tradeId}
          currentUserId={userId}
          tradeOwnerUserId={trade.user_id}
          enableRealtime
        >
          <div className="flex flex-col gap-2.5">
            {visitorHeadline}
            {visitorCaption}
            {visitorStats}
            {media}
            <TradeSocialEngagementBar className="px-1 py-1" />
            {ownerProfile ? (
              <Link
                href={profilePath(ownerProfile)}
                className="px-1 text-sm font-medium text-blue-300"
              >
                View {profileSeoDisplayName(ownerProfile)}&apos;s profile
              </Link>
            ) : null}
            <TradeSocialCommentsSection className="px-1 pb-2" />
          </div>
        </TradeSocialProvider>
      )}
    </div>
  )
}