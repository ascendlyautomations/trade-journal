"use client"

import { useState } from "react"
import DetailModalShell from "@/app/components/ui/DetailModalShell"
import DetailModalImage from "@/app/components/ui/DetailModalImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import FeedAchievementDetailMeta from "@/app/components/feed/FeedAchievementDetailMeta"
import VaultEngagementButton from "@/app/components/vault/VaultEngagementButton"
import {
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
  detailModalMetaInLeftColumn,
} from "@/app/components/ui/detailModalEngagement"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import type { Achievement } from "@/lib/achievements"
import { achievementImagePublicUrl } from "@/lib/storagePublicUrl"

type AchievementDetailModalProps = {
  achievement: Achievement
  onClose: () => void
}

/** Read-only achievement detail — same split layout as feed achievement posts. */
export default function AchievementDetailModal({
  achievement,
  onClose,
}: AchievementDetailModalProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const imageSrc = achievementImagePublicUrl(achievement.image_url)
  const isMobile = useMobileWebShellViewport()
  const metaOnLeft = detailModalMetaInLeftColumn(imageSrc != null, isMobile)

  const achievementMeta = (
    <FeedAchievementDetailMeta
      achievement={achievement}
      showPrivacy
      className={DETAIL_MODAL_MEDIA_DETAILS_CLASS}
    />
  )

  const vaultButton = (
    <VaultEngagementButton
      contentRef={{
        contentType: "achievement",
        contentID: String(achievement.id),
      }}
      variant="boxed"
      className="tt-feed-v2-engagement-btn tt-feed-v2-engagement-btn--icon-only"
    />
  )

  return (
    <>
      <DetailModalShell
        ariaLabel="Achievement details"
        headerVariant="closeOnly"
        layout="split"
        onClose={onClose}
        splitMedia={
          imageSrc ? (
            <DetailModalImage src={imageSrc} onClick={setLightboxUrl} />
          ) : null
        }
        splitMediaDetails={metaOnLeft ? achievementMeta : undefined}
        splitMediaActions={vaultButton}
        splitPanel={
          <div className="tt-social-detail-right-column flex min-h-0 flex-1 flex-col overflow-hidden">
            {!metaOnLeft ? achievementMeta : null}
            {!metaOnLeft ? (
              <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                {vaultButton}
              </div>
            ) : null}
          </div>
        }
      />
      {lightboxUrl ? (
        <ImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      ) : null}
    </>
  )
}
