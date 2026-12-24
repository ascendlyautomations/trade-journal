"use client"

import "@/app/components/create/createV2Canvas.css"
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import ImageCropModal from "@/app/components/ImageCropModal"
import CustomSelect from "@/app/components/CustomSelect"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import TradeRoomDiscoveryTagsMultiSelect from "@/app/components/tradeRooms/TradeRoomDiscoveryTagsMultiSelect"
import { cn } from "@/app/components/ui/cn"
import {
  TRADE_ROOM_CATEGORIES,
  TRADE_ROOM_ACCESS_OPTIONS,
  TRADE_ROOM_PRESET_DISCOVERY_TAGS,
  TRADE_ROOM_VALIDATION,
  applyTradeRoomAccessMode,
  effectiveJoinPolicy,
  legacyPrivateAccessFootnote,
  persistedTradeRoomIsPrivate,
  tradeRoomAccessMode,
  validateTradeRoomConfiguration,
  type TradeRoomConfiguration,
  type TradeRoomJoinPolicy,
} from "@/lib/tradeRoomConfiguration"
import {
  assignMemberTag,
  createRoomMemberTag,
  deleteRoomMemberTag,
  deleteTradeRoom,
  ensureDefaultMemberTags,
  fetchMemberTagAssignments,
  fetchRoomMemberTags,
  listPendingTradeRoomJoinRequests,
  removeMemberTagAssignment,
  resolveTradeRoomJoinRequest,
  updateRoomMemberTag,
  updateTradeRoom,
  type RoomJoinRequest,
  type RoomMemberTag,
  type TradeRoomRow,
} from "@/lib/tradeRoomClient"
import {
  canDeleteTradeRoom,
  canManageTradeRoom,
} from "@/lib/tradeRoomManagementPermission"
import { supabase } from "@/lib/supabaseClient"
import { ProfileAvatarLink, ProfileUsernameLink } from "@/app/components/ProfileLink"
import {
  CREATE_V2_ATTACHMENT_BUTTON_CLASS,
  CREATE_V2_ERROR_BANNER_CLASS,
  CREATE_V2_FIELD_CONTROL_CLASS,
  CREATE_V2_FIELD_TEXTAREA_CLASS,
  CREATE_V2_LABEL_CLASS,
  CREATE_V2_PORTAL_MENU_CLASS,
  CREATE_V2_SECTION_TITLE_CLASS,
  CREATE_V2_SELECT_TRIGGER_CLASS,
} from "@/lib/createFormUi"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { uploadTradeRoomImage } from "@/lib/tradeRoomImageUpload"
import {
  OVERLAY_DROPDOWN_MENU_CLASS,
  OVERLAY_LINK_CANCEL_CLASS,
  OVERLAY_PANEL_CLASS,
  OVERLAY_PANEL_LG_CLASS,
  OVERLAY_SECTION_LABEL_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY, UI_THEME_BACKDROP } from "@/lib/uiPrimitiveStyles"
import { ConfirmModal, usePromptConfirm } from "@/app/components/ui"
import {
  ROOM_MEMBER_TAG_COLOR_OPTIONS,
  roomMemberTagToneAttr,
  type RoomMemberTagColorKey,
} from "@/lib/roomMemberTagAppearance"
import RoomMemberTagColorOptionLabel from "@/app/components/tradeRooms/RoomMemberTagColorOptionLabel"
import "./tradeRoomManageModal.css"

const FIELD = CREATE_V2_FIELD_CONTROL_CLASS
const FIELD_TEXTAREA = CREATE_V2_FIELD_TEXTAREA_CLASS
const LABEL = CREATE_V2_LABEL_CLASS
const SECTION_TITLE = CREATE_V2_SECTION_TITLE_CLASS
const SELECT_MENU = `fixed z-[10070] max-h-60 overflow-y-auto rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] shadow-lg ${CREATE_V2_PORTAL_MENU_CLASS}`

type Section = { id: string; name: string }

export type ManageTradeRoomTabId =
  | "details"
  | "channels"
  | "requests"
  | "tags"
  | "members"
  | "delete"

type TabId = ManageTradeRoomTabId

type Props = {
  open: boolean
  room: TradeRoomRow
  viewerId: string
  isPlatformAdmin: boolean
  isMember: boolean
  sections: Section[]
  onClose: () => void
  onRoomUpdated: (room: TradeRoomRow) => void
  onOpenChannelSettings: (section: Section) => void
  showMembersTab?: boolean
  membersTabContent?: ReactNode
  onTabChange?: (tab: ManageTradeRoomTabId) => void
  onAddChannel: () => void
  onDeleted: () => void
  onLeaveRoom: () => void
  /** Increment to focus the Channels tab (e.g. after channel edit). */
  focusChannelsTabNonce?: number
}

function roomToDraft(room: TradeRoomRow): TradeRoomConfiguration {
  return {
    name: room.name ?? "",
    description: room.description ?? "",
    imageUrl: room.image_url ?? null,
    category: (room.category as TradeRoomConfiguration["category"]) ?? "general",
    discoveryTags: room.discovery_tags ?? [],
    visibility: room.is_private ? "private" : "public",
    showsOnProfile: room.show_on_profile !== false,
    joinPolicy: room.is_private
      ? "open"
      : ((room.join_policy as TradeRoomJoinPolicy) ?? "open"),
    rules: room.rules ?? "",
    membersCanMessage: room.members_can_message !== false,
    membersCanShareTrades: room.members_can_share_trades !== false,
    membersCanShareMedia: room.members_can_share_media !== false,
    channels: [],
    preservesLegacyPrivate: Boolean(room.is_private),
  }
}

export default function ManageTradeRoomModal({
  open,
  room,
  viewerId,
  isPlatformAdmin,
  isMember,
  sections,
  onClose,
  onRoomUpdated,
  onOpenChannelSettings,
  showMembersTab = false,
  membersTabContent,
  onTabChange,
  onAddChannel,
  onDeleted,
  onLeaveRoom,
  focusChannelsTabNonce = 0,
}: Props) {
  const { runUpload } = useUploadProgress()
  const { ask, confirmModalProps } = usePromptConfirm()
  const isOwner = room.owner_user_id === viewerId
  const canManage = canManageTradeRoom({
    viewerId,
    ownerUserId: room.owner_user_id,
    roomKind: room.room_kind,
    isPlatformAdmin,
  })

  const [tab, setTab] = useState<TabId>("details")
  const [draft, setDraft] = useState(() => roomToDraft(room))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joinRequests, setJoinRequests] = useState<RoomJoinRequest[]>([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [tags, setTags] = useState<RoomMemberTag[]>([])
  const [, setAssignments] = useState<{ user_id: string; tag_id: string }[]>([])
  const [newTagName, setNewTagName] = useState("")
  const [newTagColor, setNewTagColor] = useState<RoomMemberTagColorKey>("accent")
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [imageRemoved, setImageRemoved] = useState(false)

  const imageCrop = useImageCropUpload({
    preset: "room",
    onCropped: (file) => {
      setPendingImageFile(file)
      setImagePreview(URL.createObjectURL(file))
      setImageRemoved(false)
    },
    onValidationError: setError,
  })

  const tagColorSelectOptions = useMemo(
    () =>
      ROOM_MEMBER_TAG_COLOR_OPTIONS.map((opt) => ({
        value: opt.value,
        label: (
          <RoomMemberTagColorOptionLabel colorKey={opt.value} label={opt.label} />
        ),
      })),
    []
  )

  const showsJoinRequests =
    !room.is_private && String(room.join_policy) === "approval"

  const selectTab = useCallback(
    (next: TabId) => {
      setTab(next)
      onTabChange?.(next)
    },
    [onTabChange]
  )

  useEffect(() => {
    if (!open) return
    setDraft(roomToDraft(room))
    setTab("details")
    onTabChange?.("details")
    setError(null)
    setImagePreview(room.image_url ?? null)
    setPendingImageFile(null)
    setImageRemoved(false)
  }, [open, room, onTabChange])

  useEffect(() => {
    if (!open || focusChannelsTabNonce === 0) return
    selectTab("channels")
  }, [open, focusChannelsTabNonce, selectTab])

  const loadTags = useCallback(async () => {
    await ensureDefaultMemberTags(supabase, room.id)
    const [nextTags, nextAssignments] = await Promise.all([
      fetchRoomMemberTags(supabase, room.id),
      fetchMemberTagAssignments(supabase, room.id),
    ])
    setTags(nextTags)
    setAssignments(nextAssignments)
  }, [room.id])

  const loadJoinRequests = useCallback(async () => {
    setLoadingRequests(true)
    const rows = await listPendingTradeRoomJoinRequests(supabase, room.id)
    setJoinRequests(rows)
    setLoadingRequests(false)
  }, [room.id])

  useEffect(() => {
    if (!open || !canManage) return
    if (tab === "requests" && showsJoinRequests) void loadJoinRequests()
    if (tab === "tags") void loadTags()
  }, [open, tab, canManage, showsJoinRequests, loadJoinRequests, loadTags])

  const tabs = useMemo(() => {
    const items: { id: TabId; label: string; danger?: boolean }[] = [
      { id: "details", label: "Details" },
      { id: "channels", label: "Channels" },
    ]
    if (showsJoinRequests) items.push({ id: "requests", label: "Join requests" })
    items.push({ id: "tags", label: "Tags" })
    if (showMembersTab) {
      items.push({ id: "members", label: "Members & bans" })
    }
    items.push({ id: "delete", label: "Delete", danger: true })
    return items
  }, [showsJoinRequests, showMembersTab])

  async function saveDetails() {
    setError(null)
    const validation = validateTradeRoomConfiguration(draft, { skipChannels: true })
    if (validation) {
      setError(validation)
      return
    }

    setSaving(true)
    try {
      let imageUrl: string | null = draft.imageUrl
      if (pendingImageFile) {
        await runUpload({
          title: "Uploading room picture",
          execute: async (report) => {
            imageUrl = await uploadTradeRoomImage(
              supabase,
              viewerId,
              pendingImageFile,
              report
            )
          },
        })
      } else if (imageRemoved) {
        imageUrl = null
      }

      const { room: updated, error: updErr } = await updateTradeRoom(
        supabase,
        room.id,
        {
          name: draft.name.trim(),
          description: draft.description.trim() || null,
          image_url: imageUrl,
          show_on_profile: draft.showsOnProfile,
          is_private: persistedTradeRoomIsPrivate(draft),
          category: draft.category,
          discovery_tags: draft.discoveryTags,
          join_policy: effectiveJoinPolicy(draft),
          rules: draft.rules.trim() || null,
        }
      )
      if (updErr || !updated) {
        setError(updErr ?? "Save failed")
        return
      }
      setPendingImageFile(null)
      setImageRemoved(false)
      setImagePreview(updated.image_url ?? null)
      setDraft((prev) => ({ ...prev, imageUrl: updated.image_url ?? null }))
      onRoomUpdated(updated)
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const roomPictureSrc = imagePreview

  if (!open) return null

  if (!canManage && isMember && !isOwner) {
    return (
      <div className={`fixed inset-0 z-[10055] flex items-center justify-center bg-overlay p-4 ${UI_THEME_BACKDROP}`}>
        <div className={`${OVERLAY_PANEL_CLASS} w-full max-w-md p-6`} role="dialog" aria-modal>
          <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">Trade Room settings</h2>
          <p className={`mt-2 ${OVERLAY_SECTION_LABEL_CLASS}`}>Leave this room from settings below.</p>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="mt-4 w-full rounded-lg border border-red-400/30 bg-red-500/10 py-2 text-sm text-red-200"
          >
            Leave room
          </button>
          <button type="button" onClick={onClose} className={`${OVERLAY_LINK_CANCEL_CLASS} mt-3`}>
            Close
          </button>
        </div>
      </div>
    )
  }

  if (!canManage) return null

  return (
    <>
    <div
      className={`fixed inset-0 z-[10055] flex items-end justify-center bg-overlay p-0 sm:items-center sm:p-4 ${UI_THEME_BACKDROP}`}
      onClick={onClose}
      role="presentation"
    >
      <div
        className={OVERLAY_PANEL_LG_CLASS}
        role="dialog"
        aria-modal
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[color:var(--tt-border)] px-5 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[color:var(--tt-text-muted)]">
              Manage room
            </p>
            <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">
              {room.name ?? "Trade Room"}
            </h2>
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[color:var(--tt-border)] px-3 py-2">
          {tabs
            .filter((t) => t.id !== "delete")
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  tab === t.id
                    ? "bg-[color:var(--tt-selected)] text-[color:var(--tt-text)] font-semibold"
                    : "text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          {tabs
            .filter((t) => t.id === "delete")
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                className={`tt-trade-room-manage-tab--danger shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  tab === t.id ? "tt-trade-room-manage-tab--active" : ""
                } ${
                  tab !== t.id
                    ? "hover:bg-[color:var(--tt-surface-hover)]"
                    : ""
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto px-5 py-3"
          data-tt-create-v2={tab === "details" ? true : undefined}
        >
          {tab === "details" ? (
            <div className="space-y-0">
              <section className="tt-create-v2-form-section">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-3">
                  <div className="flex shrink-0 flex-col items-center gap-1 sm:w-[4.5rem]">
                    <h3
                      className={`${SECTION_TITLE} mb-0 w-full self-start text-left`}
                    >
                      Basic info
                    </h3>
                    {roomPictureSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={roomPictureSrc}
                        alt=""
                        className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-lg border border-[color:var(--tt-border)] object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-lg border border-dashed border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-xs text-[color:var(--tt-text-muted)]"
                        aria-hidden
                      >
                        Photo
                      </div>
                    )}
                    <label
                      className={`${CREATE_V2_ATTACHMENT_BUTTON_CLASS} cursor-pointer px-2 py-0.5 text-xs`}
                    >
                      {roomPictureSrc ? "Replace" : "Add"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          imageCrop.handleFileSelected(e.target.files?.[0])
                          e.target.value = ""
                        }}
                      />
                    </label>
                    {roomPictureSrc ? (
                      <button
                        type="button"
                        className="text-xs leading-tight text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)]"
                        onClick={() => {
                          setImagePreview(null)
                          setPendingImageFile(null)
                          setImageRemoved(true)
                        }}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="min-w-0">
                      <label className={LABEL}>Room name *</label>
                      <input
                        className={FIELD}
                        value={draft.name}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, name: e.target.value }))
                        }
                        maxLength={TRADE_ROOM_VALIDATION.nameMaxLength}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className={LABEL}>Description</label>
                      <textarea
                        className={`${FIELD_TEXTAREA} min-h-[2.75rem] resize-y`}
                        rows={2}
                        value={draft.description}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            description: e.target.value,
                          }))
                        }
                        maxLength={TRADE_ROOM_VALIDATION.descriptionMaxLength}
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="tt-create-v2-form-section">
                <h3 className={`${SECTION_TITLE} tt-trade-room-create-section-title`}>
                  Discovery
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className={LABEL}>Category</label>
                    <CustomSelect
                      value={draft.category}
                      onChange={(value) =>
                        setDraft((p) => ({
                          ...p,
                          category: value as TradeRoomConfiguration["category"],
                        }))
                      }
                      triggerClassName={CREATE_V2_SELECT_TRIGGER_CLASS}
                      menuClassName={SELECT_MENU}
                      options={TRADE_ROOM_CATEGORIES.map((c) => ({
                        label: c.label,
                        value: c.value,
                      }))}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={LABEL}>Discovery tags</label>
                    <TradeRoomDiscoveryTagsMultiSelect
                      options={TRADE_ROOM_PRESET_DISCOVERY_TAGS.map((tag) => ({
                        value: tag,
                        label: tag,
                      }))}
                      selected={draft.discoveryTags}
                      maxSelected={TRADE_ROOM_VALIDATION.maxDiscoveryTags}
                      onChange={(next) =>
                        setDraft((p) => ({ ...p, discoveryTags: next }))
                      }
                    />
                  </div>
                </div>
              </section>

              <section className="tt-create-v2-form-section">
                <h3 className={`${SECTION_TITLE} tt-trade-room-create-section-title`}>
                  Access
                </h3>
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {TRADE_ROOM_ACCESS_OPTIONS.map((opt) => {
                      const active = tradeRoomAccessMode(draft) === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraft((p) => applyTradeRoomAccessMode(p, opt.value))
                          }
                          className={cn(
                            "rounded-lg border px-3 py-2 text-sm transition-colors",
                            active
                              ? "border-[color:var(--tt-accent)] bg-[color-mix(in_srgb,var(--tt-accent)_12%,var(--tt-surface-nested))] text-[color:var(--tt-text)]"
                              : "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]"
                          )}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-xs text-[color:var(--tt-text-muted)]">
                    {
                      TRADE_ROOM_ACCESS_OPTIONS.find(
                        (opt) => opt.value === tradeRoomAccessMode(draft)
                      )?.summary
                    }
                  </p>
                  {legacyPrivateAccessFootnote(draft) ? (
                    <p className="text-xs text-[color:var(--tt-warning)]">
                      {legacyPrivateAccessFootnote(draft)}
                    </p>
                  ) : null}
                  <label className="flex items-start gap-2 text-sm text-[color:var(--tt-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={draft.showsOnProfile}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          showsOnProfile: e.target.checked,
                        }))
                      }
                      className="mt-0.5 shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="font-medium text-[color:var(--tt-text)]">
                        Show on my profile
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-[color:var(--tt-text-muted)]">
                        Hiding from your profile does not make the room private.
                      </span>
                    </span>
                  </label>
                </div>
              </section>

              <section className="tt-create-v2-form-section">
                <h3 className={`${SECTION_TITLE} tt-trade-room-create-section-title`}>
                  Room rules
                </h3>
                <textarea
                  className={`${FIELD_TEXTAREA} min-h-[3.5rem] resize-y`}
                  value={draft.rules}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, rules: e.target.value }))
                  }
                  placeholder="Optional guidelines for members"
                  maxLength={TRADE_ROOM_VALIDATION.rulesMaxLength}
                />
              </section>

              {error ? (
                <p className={CREATE_V2_ERROR_BANNER_CLASS} role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          ) : null}

          {tab === "channels" ? (
            <div className="space-y-2">
              {sections.map((section) => (
                <div
                  key={section.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2"
                >
                  <span className="text-sm text-white">{section.name}</span>
                  <button
                    type="button"
                    onClick={() => onOpenChannelSettings(section)}
                    className="text-xs text-blue-300"
                  >
                    Edit
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={onAddChannel}
                className="mt-2 text-sm text-blue-300"
              >
                + Add channel
              </button>
            </div>
          ) : null}

          {tab === "requests" && showsJoinRequests ? (
            <div className="space-y-2">
              {loadingRequests ? (
                <p className="text-sm text-gray-400">Loading…</p>
              ) : joinRequests.length === 0 ? (
                <p className="text-sm text-gray-400">No pending join requests.</p>
              ) : (
                joinRequests.map((req) => {
                  const profile = req.profiles
                  return (
                    <div
                      key={req.id}
                      className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 p-2"
                    >
                      <ProfileAvatarLink
                        userId={req.user_id}
                        username={profile?.username ?? undefined}
                        src={profile?.avatar_url}
                        imgClassName="h-9 w-9 rounded-full"
                      />
                      <div className="min-w-0 flex-1">
                        <ProfileUsernameLink
                          userId={req.user_id}
                          username={profile?.username ?? undefined}
                          className="text-sm text-white"
                        />
                      </div>
                      <button
                        type="button"
                        className="rounded bg-emerald-500/20 px-2 py-1 text-xs text-emerald-200"
                        onClick={() =>
                          void resolveTradeRoomJoinRequest("approve", req.id).then(
                            () => loadJoinRequests()
                          )
                        }
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="rounded bg-red-500/20 px-2 py-1 text-xs text-red-200"
                        onClick={() =>
                          void resolveTradeRoomJoinRequest("decline", req.id).then(
                            () => loadJoinRequests()
                          )
                        }
                      >
                        Decline
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          ) : null}

          {tab === "tags" ? (
            <div className="space-y-3">
              <p className="text-xs text-[color:var(--tt-text-muted)]">
                Member tags for organizing your community (separate from Explore
                discovery tags).
              </p>
              <div className="tt-trade-room-manage-tags-compose">
                <input
                  className={`${FIELD} tt-trade-room-manage-tags-compose__name`}
                  placeholder="New tag name"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                />
                <CustomSelect
                  value={newTagColor}
                  onChange={(v) =>
                    setNewTagColor(roomMemberTagToneAttr(v))
                  }
                  options={tagColorSelectOptions}
                  aria-label="Tag color"
                  className="tt-trade-room-manage-tags-compose__color"
                  triggerClassName={`${FIELD} flex items-center justify-between`}
                  menuClassName={OVERLAY_DROPDOWN_MENU_CLASS}
                  triggerLabelClassName="flex min-w-0 flex-1 items-center text-left"
                  placeholder="Color"
                />
                <button
                  type="button"
                  className={`${UI_BUTTON_PRIMARY} tt-trade-room-manage-tags-compose__create w-full sm:w-auto`}
                  onClick={() => {
                    void createRoomMemberTag(
                      supabase,
                      room.id,
                      viewerId,
                      newTagName,
                      newTagColor
                    ).then(({ error: tagErr }) => {
                      if (tagErr) setError(tagErr)
                      else {
                        setNewTagName("")
                        void loadTags()
                      }
                    })
                  }}
                >
                  Create tag
                </button>
              </div>
              {tags.length > 0 ? (
                <div className="tt-trade-room-manage-tag-grid">
                  {tags.map((tag) => {
                    const tone = roomMemberTagToneAttr(tag.color_key)
                    return (
                      <div key={tag.id} className="tt-trade-room-manage-tag-row">
                        <div className="tt-trade-room-manage-tag-row__name">
                          <span
                            className="tt-room-member-tag-chip tt-room-member-tag-chip--editable"
                            data-tt-room-tag-tone={tone}
                          >
                            <input
                              className="tt-trade-room-manage-tag-row__input bg-transparent font-[inherit] text-[length:inherit] text-[color:inherit] placeholder:text-[color:var(--tt-text-muted)]"
                              style={{ color: "inherit" }}
                              defaultValue={tag.name}
                              size={Math.min(28, Math.max(4, tag.name.length))}
                              aria-label={`Tag name ${tag.name}`}
                              onBlur={(e) => {
                                const name = e.target.value.trim()
                                if (!name || name === tag.name) return
                                void updateRoomMemberTag(supabase, {
                                  ...tag,
                                  name,
                                }).then(() => loadTags())
                              }}
                            />
                          </span>
                        </div>
                        <button
                          type="button"
                          className="tt-trade-room-manage-tag-delete"
                          onClick={() => {
                            ask({
                              title: "Delete member tag?",
                              description:
                                "This tag will be unassigned from all members.",
                              confirmLabel: "Delete tag",
                              destructive: true,
                              onConfirm: async () => {
                                await deleteRoomMemberTag(
                                  supabase,
                                  room.id,
                                  tag.id
                                )
                                await loadTags()
                              },
                            })
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-[color:var(--tt-text-muted)]">
                  No member tags yet.
                </p>
              )}
            </div>
          ) : null}

          {tab === "members" && showMembersTab && membersTabContent ? (
            <div className="min-h-0">{membersTabContent}</div>
          ) : null}

          {tab === "delete" ? (
            <div className="tt-trade-room-manage-delete-panel">
              {canDeleteTradeRoom({
                viewerId,
                ownerUserId: room.owner_user_id,
                roomKind: room.room_kind,
              }) ? (
                <>
                  <p className="tt-trade-room-manage-delete-warning">
                    Deleting this Trade Room is permanent. All channels, messages,
                    and member data for this room will be removed and cannot be
                    recovered.
                  </p>
                  <button
                    type="button"
                    className="tt-trade-room-manage-delete-btn"
                    onClick={() => {
                      ask({
                        title: "Delete this Trade Room?",
                        description:
                          "This removes the room, channels, messages, and member data for everyone. This cannot be undone.",
                        confirmLabel: "Delete room",
                        destructive: true,
                        onConfirm: async () => {
                          const { error: delErr } = await deleteTradeRoom(
                            supabase,
                            room.id
                          )
                          if (delErr) {
                            setError(delErr)
                            throw new Error(delErr)
                          }
                          onDeleted()
                        },
                      })
                    }}
                  >
                    Delete Trade Room
                  </button>
                </>
              ) : (
                <p className="text-sm text-[color:var(--tt-text-muted)]">
                  Official rooms cannot be deleted here.
                </p>
              )}
            </div>
          ) : null}

          {tab !== "details" && error ? (
            <p
              className="mt-3 text-sm text-[color:var(--tt-negative)]"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>

        {tab === "details" ? (
          <div className="flex shrink-0 justify-end border-t border-[color:var(--tt-border)] px-5 py-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveDetails()}
              className={`${UI_BUTTON_PRIMARY} h-[var(--tt-control-height)] min-w-[9rem] px-4 text-sm font-semibold disabled:opacity-50`}
            >
              {saving ? "Saving…" : "Save details"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
      <ImageCropModal
        open={imageCrop.cropSourceFile != null}
        file={imageCrop.cropSourceFile}
        preset="room"
        onCancel={imageCrop.handleCropCancel}
        onSave={imageCrop.handleCropSave}
      />
      <ConfirmModal {...confirmModalProps} />
    </>
  )
}

// Exported for member tag assignment from manage members (future hook-up)
export { assignMemberTag, removeMemberTagAssignment }
