"use client"

import { useState } from "react"
import DetailModalShell from "@/app/components/ui/DetailModalShell"
import DetailModalImage from "@/app/components/ui/DetailModalImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import FeedAchievementDetailMeta from "@/app/components/feed/FeedAchievementDetailMeta"
import VaultEngagementButton from "@/app/components/vault/VaultEngagementButton"
import { DETAIL_MODAL_MEDIA_DETAILS_CLASS } from "@/app/components/ui/detailModalEngagement"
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
          ) : undefined
        }
        splitMediaDetails={
          <FeedAchievementDetailMeta
            achievement={achievement}
            showPrivacy
            className={DETAIL_MODAL_MEDIA_DETAILS_CLASS}
          />
        }
        splitMediaActions={
          <div className="flex w-full items-center gap-3">
            <VaultEngagementButton
              contentRef={{
                contentType: "achievement",
                contentID: String(achievement.id),
              }}
              variant="boxed"
            />
          </div>
        }
        splitPanel={<div className="min-h-0 flex-1" aria-hidden />}
      />
      {lightboxUrl ? (
        <ImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      ) : null}
    </>
  )
}
