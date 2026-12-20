import "@/app/components/profile/profileV2Canvas.css"
import { ProfileV2Workspace } from "@/app/components/profile/ProfileV2Layout"
import { SkeletonProfilePage } from "@/app/components/ui/skeletons"

export default function ProfileLoading() {
  return (
    <ProfileV2Workspace>
      <SkeletonProfilePage />
    </ProfileV2Workspace>
  )
}
