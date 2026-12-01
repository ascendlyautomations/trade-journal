"use client"

import { useMemo, useState } from "react"
import type { VaultItem } from "@/lib/vault/types"
import { formatRR, formatSignedTradeCardPnl } from "@/lib/formatDisplay"
import type { VaultContentPreview } from "@/lib/vault/vaultContentPreview"
import { vaultPreviewImagePreset } from "@/lib/vault/vaultPreviewMediaUrl"
import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import StorageImage from "@/app/components/ui/StorageImage"
import VaultHexagonIcon from "./VaultHexagonIcon"

type Props = {
  item: VaultItem
  preview: VaultContentPreview | undefined
  savedLabel: string
  onOpen: () => void
  onUnsave: () => void
  unsaving: boolean
}

function fallbackTypeLabel(item: VaultItem): string {
  switch (item.ref.contentType) {
    case "trade":
      return "Trade"
    case "feed_post":
    case "profile_post":
      return "Post"
    case "reel":
      return "Clip"
    case "achievement":
      return "Achievement"
  }
}

export default function VaultItemGridCard({
  item,
  preview,
  savedLabel,
  onOpen,
  onUnsave,
  unsaving,
}: Props) {
  const [mediaFailed, setMediaFailed] = useState(false)
  const previewPending = preview === undefined && !unsaving
  const unavailable = preview?.status === "unavailable"
  const ready = preview?.status === "ready" ? preview : null
  const imageUrl = ready?.imageUrl ?? null
  const showMedia = Boolean(imageUrl) && !mediaFailed
  const showPlayOverlay = ready?.showPlayOverlay === true
  const useTradeScreenshot =
    ready?.presentationKind === "trade" ||
    ready?.presentationKind === "trade_post"

  const imagePreset = useMemo(
    () =>
      vaultPreviewImagePreset(
        item.ref.contentType,
        ready?.presentationKind
      ),
    [item.ref.contentType, ready?.presentationKind]
  )

  const headline = ready?.headline ?? fallbackTypeLabel(item)
  const subline = ready?.subline ?? fallbackTypeLabel(item)

  const pnlClass =
    ready?.pnl != null
      ? ready.pnl > 0
        ? "tt-vault-v2-pnl--pos"
        : ready.pnl < 0
          ? "tt-vault-v2-pnl--neg"
          : ""
      : ""

  const showPlaceholder =
    !previewPending && !showMedia && !unavailable

  return (
    <article
      className={`tt-vault-v2-card relative${unavailable ? " tt-vault-v2-card--unavailable" : ""}`}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col text-left"
        onClick={onOpen}
        disabled={unavailable}
      >
        <div className="tt-vault-v2-card-media" aria-hidden={!showMedia && !previewPending}>
          {previewPending ? (
            <div className="tt-vault-v2-card-media-skeleton" aria-hidden />
          ) : null}
          {!previewPending && showMedia && imageUrl ? (
            <>
              {useTradeScreenshot ? (
                <TradeScreenshotImage
                  key={imageUrl}
                  src={imageUrl}
                  preset={imagePreset}
                  alt=""
                  objectFit="cover"
                  fillFrame
                  priority={false}
                  className="h-full w-full"
                  fallbackToOriginal
                  onClick={undefined}
                  onError={() => setMediaFailed(true)}
                />
              ) : (
                <StorageImage
                  key={imageUrl}
                  src={imageUrl}
                  preset={imagePreset}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                  fallbackToOriginal
                  onError={() => setMediaFailed(true)}
                />
              )}
              {showPlayOverlay ? (
                <span className="tt-vault-v2-card-play" aria-hidden>
                  ▶
                </span>
              ) : null}
            </>
          ) : null}
          {showPlaceholder ? (
            <div className="tt-vault-v2-card-media-placeholder">
              <VaultHexagonIcon
                filled
                className="h-7 w-7 text-[color:var(--tt-accent)]"
              />
            </div>
          ) : null}
        </div>
        <div className="tt-vault-v2-card-body">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tt-vault-v2-card-type">{subline}</span>
            {ready?.linkedBadges.map((badge) => (
              <span
                key={badge.kind}
                className="tt-vault-v2-card-linked-badge"
              >
                {badge.label}
              </span>
            ))}
          </div>
          <p className="tt-vault-v2-card-headline">{headline}</p>
          {unavailable ? (
            <p className="tt-vault-v2-card-meta">{preview.message}</p>
          ) : (
            <p className="tt-vault-v2-card-meta">
              {ready?.authorLabel ? `${ready.authorLabel} · ` : ""}
              Saved {savedLabel}
            </p>
          )}
          {ready &&
          (ready.pnl != null || ready.direction || ready.rrLabel) ? (
            <div className="tt-vault-v2-card-stats">
              {ready.pnl != null ? (
                <span className={pnlClass}>
                  {formatSignedTradeCardPnl(ready.pnl)}
                </span>
              ) : null}
              {ready.direction ? (
                <span className="text-[color:var(--tt-text-secondary)]">
                  {String(ready.direction).toUpperCase()}
                </span>
              ) : null}
              {ready.rrLabel ? (
                <span className="text-[color:var(--tt-text-tertiary)]">
                  R:R {formatRR(ready.rrLabel)}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </button>
      <div className="absolute right-2 top-2 z-[1]">
        <button
          type="button"
          className="tt-vault-v2-unsave"
          aria-label="Remove from Vault"
          disabled={unsaving}
          onClick={(event) => {
            event.stopPropagation()
            onUnsave()
          }}
        >
          <VaultHexagonIcon filled className="h-4 w-4" />
        </button>
      </div>
    </article>
  )
}