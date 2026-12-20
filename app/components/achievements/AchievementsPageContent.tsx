"use client"

import { useCallback, useMemo, useState } from "react"
import AchievementCard from "@/app/components/AchievementCard"
import AchievementsPageDetailModal from "@/app/components/AchievementsPageDetailModal"
import AchievementUploadModal, {
  type AchievementUploadInitialValues,
} from "@/app/components/AchievementUploadModal"
import SystemMilestonesSection from "@/app/components/milestones/SystemMilestonesSection"
import {
  ConfirmModal,
  FeedbackModal,
  useDeleteAchievementConfirmation,
  useFeedbackPopup,
} from "@/app/components/ui"
import { supabase } from "@/lib/supabaseClient"
import {
  type Achievement,
  ACHIEVEMENT_PAGE_MOBILE_FILTER_OPTIONS,
  ACHIEVEMENT_TYPE_FILTER_OPTIONS,
  achievementMatchesPageFilter,
  achievementPageMobileFilterActive,
  type AchievementPageFilter,
} from "@/lib/achievements"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useUserStreaks } from "@/lib/useUserStreaks"
import { useUserAchievements } from "@/lib/useUserAchievements"
import { patchUserAchievementsCache } from "@/lib/userAchievementsCache"
import { SkeletonAchievementsGrid } from "@/app/components/ui/skeletons"
import EmptyState from "@/app/components/ui/EmptyState"
import MobileWebProfileAchievementGrid from "@/app/components/mobile/profile/MobileWebProfileAchievementGrid"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"

export default function AchievementsPageContent() {
  useScrollPageTopOnMount()

  const { user, profile, loading: profileLoading } = useUserProfile()
  const userId = user?.id ?? null
  const { snapshot: streakSnapshot, loading: streaksLoading } = useUserStreaks(
    userId,
    { onboardingCompleted: profile?.onboarding_completed }
  )
  const {
    achievements,
    loading,
    error,
    refresh: refreshAchievements,
  } = useUserAchievements(userId)
  const { showPopup, feedbackModalProps } = useFeedbackPopup({ autoDismissMs: 2500 })
  const [filter, setFilter] = useState<AchievementPageFilter>("all")
  const [showForm, setShowForm] = useState(false)
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(
    null
  )
  const [createInitialValues, setCreateInitialValues] = useState<
    AchievementUploadInitialValues | undefined
  >(undefined)
  const [selectedAchievementDetail, setSelectedAchievementDetail] =
    useState<Achievement | null>(null)

  const authError =
    !profileLoading && !userId && !isDemoModeActive()
      ? "Please log in to view achievements."
      : null
  const displayError = authError ?? error
  const pageLoading = profileLoading || loading

  const filteredAchievements = useMemo(
    () => achievements.filter((a) => achievementMatchesPageFilter(a, filter)),
    [achievements, filter]
  )

  const featured = useMemo(
    () =>
      achievements.filter(
        (a) => a.is_featured && !achievementMatchesPageFilter(a, "milestones")
      ),
    [achievements]
  )

  const showMilestonesTab = filter === "milestones"
  const visible = filteredAchievements

  function openCreate() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("upload")
      return
    }
    setEditingAchievement(null)
    setCreateInitialValues(undefined)
    setShowForm(true)
  }

  function openEdit(a: Achievement) {
    setEditingAchievement(a)
    setCreateInitialValues(undefined)
    setShowForm(true)
  }

  async function handleSaved() {
    if (userId) await refreshAchievements()
    showPopup({ type: "success", message: "Achievement saved" })
  }

  const handleDeleteAchievement = useCallback(
    async (achievementId: string) => {
      if (!userId) return
      if (isExploreWriteBlocked()) {
        requestDemoSignup("delete")
        return
      }
      const { error: delErr } = await supabase
        .from("achievements")
        .delete()
        .eq("id", achievementId)
        .eq("user_id", userId)
      if (delErr) {
        console.error("[achievements] delete failed", delErr)
        throw delErr
      }
      patchUserAchievementsCache(userId, (prev) =>
        prev.filter((row) => row.id !== achievementId)
      )
    },
    [userId]
  )

  const { requestDelete, confirmModalProps } =
    useDeleteAchievementConfirmation(handleDeleteAchievement)

  const gridCards = (items: Achievement[]) =>
    items.map((a) => (
      <AchievementCard
        key={a.id}
        achievement={a}
        gallery
        onOpenDetail={setSelectedAchievementDetail}
        onEdit={() => openEdit(a)}
        onDelete={() => requestDelete(a.id)}
      />
    ))

  return (
    <>
      <div
        data-tt-achievements-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={`tt-achievements-v2-page tt-ach-page ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <div className="tt-achievements-v2-stack">
          <header className="tt-achievements-v2-toolbar">
            <div className="min-w-0 flex-1">
              <h1 className="tt-achievements-v2-title lg:sr-only">Achievements</h1>
              <p className="tt-achievements-v2-subtitle max-md:sr-only">
                Payouts, passed evals, and milestones you choose to record — not
                gamification points.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="tt-achievements-v2-btn-primary max-md:min-h-11 max-md:w-full"
            >
              Create achievement
            </button>
          </header>

          <div className="tt-achievements-v2-filter-row-desktop tt-achievements-v2-filters">
            {ACHIEVEMENT_TYPE_FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                data-active={filter === option.value ? "true" : "false"}
                className="tt-achievements-v2-filter"
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="tt-achievements-v2-filter-row-mobile">
            {ACHIEVEMENT_PAGE_MOBILE_FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                data-active={
                  achievementPageMobileFilterActive(filter, option.value)
                    ? "true"
                    : "false"
                }
                className="tt-achievements-v2-filter tt-mobile-web-hit-y min-w-0 flex-1"
              >
                {option.label}
              </button>
            ))}
          </div>

          {displayError ? (
            <div className="tt-achievements-v2-error" role="alert">
              {displayError}
            </div>
          ) : null}

          {showMilestonesTab ? (
            <>
              <SystemMilestonesSection
                userId={userId}
                signals={streakSnapshot?.milestoneSignals}
                loading={profileLoading || streaksLoading}
              />
              {!pageLoading && visible.length > 0 ? (
                <section className="tt-achievements-v2-grid">{gridCards(visible)}</section>
              ) : null}
            </>
          ) : null}

          {!showMilestonesTab && !pageLoading && featured.length > 0 ? (
            <section className="tt-achievements-v2-featured max-md:hidden">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="tt-achievements-v2-featured-title">Featured</h2>
                <span className="tt-achievements-v2-featured-meta">
                  {featured.length} highlighted
                </span>
              </div>
              <div className="tt-achievements-v2-grid tt-achievements-v2-grid--featured">
                {featured.map((a) => (
                  <AchievementCard
                    key={a.id}
                    achievement={a}
                    gallery
                    featured
                    showVisibility={false}
                    onOpenDetail={setSelectedAchievementDetail}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showMilestonesTab ? null : pageLoading ? (
            <SkeletonAchievementsGrid count={6} />
          ) : visible.length === 0 ? (
            <EmptyState
              title={
                achievements.length === 0
                  ? "No achievements yet"
                  : "No achievements match these filters"
              }
              description={
                achievements.length === 0
                  ? "Track payouts, passed evals, and milestone moments you want to remember."
                  : "Try another filter or create a new achievement."
              }
              action={
                achievements.length === 0 ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="tt-achievements-v2-btn-primary"
                  >
                    Create achievement
                  </button>
                ) : undefined
              }
              className="py-10"
            />
          ) : (
            <>
              <div className="md:hidden">
                <MobileWebProfileAchievementGrid
                  achievements={visible}
                  onOpenDetail={setSelectedAchievementDetail}
                />
              </div>
              <section className="tt-achievements-v2-grid hidden md:grid">
                {gridCards(visible)}
              </section>
            </>
          )}
        </div>
      </div>

      <AchievementUploadModal
        open={showForm}
        onClose={() => {
          setShowForm(false)
          setEditingAchievement(null)
          setCreateInitialValues(undefined)
        }}
        userId={userId}
        onSaved={handleSaved}
        initialValues={createInitialValues}
        editingAchievement={editingAchievement}
      />

      <ConfirmModal {...confirmModalProps} />

      {selectedAchievementDetail ? (
        <AchievementsPageDetailModal
          achievement={selectedAchievementDetail}
          onClose={() => setSelectedAchievementDetail(null)}
          onEdit={() => {
            openEdit(selectedAchievementDetail)
            setSelectedAchievementDetail(null)
          }}
          onDelete={() => {
            requestDelete(selectedAchievementDetail.id)
            setSelectedAchievementDetail(null)
          }}
        />
      ) : null}

      <FeedbackModal {...feedbackModalProps} />
    </>
  )
}