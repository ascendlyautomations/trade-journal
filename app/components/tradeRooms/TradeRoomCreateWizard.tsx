"use client"

import "@/app/components/create/createV2Canvas.css"
import { useEffect, useMemo, useState } from "react"
import ImageCropModal from "@/app/components/ImageCropModal"
import CustomSelect from "@/app/components/CustomSelect"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import TradeRoomDiscoveryTagsMultiSelect from "@/app/components/tradeRooms/TradeRoomDiscoveryTagsMultiSelect"
import { cn } from "@/app/components/ui/cn"
import { ChevronDown, ChevronUp, Plus } from "lucide-react"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { supabase } from "@/lib/supabaseClient"
import { createTradeRoomViaRpc, type TradeRoomRow } from "@/lib/tradeRoomClient"
import { uploadTradeRoomImage } from "@/lib/tradeRoomImageUpload"
import {
  defaultTradeRoomDraft,
  TRADE_ROOM_CATEGORIES,
  TRADE_ROOM_ACCESS_OPTIONS,
  TRADE_ROOM_PRESET_DISCOVERY_TAGS,
  TRADE_ROOM_VALIDATION,
  applyTradeRoomAccessMode,
  tradeRoomAccessMode,
  validateTradeRoomConfiguration,
  type TradeRoomConfiguration,
  type TradeRoomDraftChannel,
} from "@/lib/tradeRoomConfiguration"
import {
  CREATE_V2_ATTACHMENT_BUTTON_CLASS,
  CREATE_V2_FIELD_CONTROL_CLASS,
  CREATE_V2_FIELD_TEXTAREA_CLASS,
  CREATE_V2_LABEL_CLASS,
  CREATE_V2_PORTAL_MENU_CLASS,
  CREATE_V2_SECTION_TITLE_CLASS,
  CREATE_V2_SELECT_TRIGGER_CLASS,
} from "@/lib/createFormUi"

const FIELD = CREATE_V2_FIELD_CONTROL_CLASS
const FIELD_TEXTAREA = CREATE_V2_FIELD_TEXTAREA_CLASS
const LABEL = CREATE_V2_LABEL_CLASS
const SECTION_TITLE = CREATE_V2_SECTION_TITLE_CLASS
const SELECT_MENU = `fixed z-[10070] max-h-60 overflow-y-auto rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] shadow-lg ${CREATE_V2_PORTAL_MENU_CLASS}`

type Props = {
  open: boolean
  userId: string
  username?: string | null
  ownedRoomSlug?: string | null
  onClose: () => void
  onCreated: (room: TradeRoomRow) => void
}

export default function TradeRoomCreateWizard({
  open,
  userId,
  username,
  ownedRoomSlug,
  onClose,
  onCreated,
}: Props) {
  const { runUpload } = useUploadProgress()
  const [config, setConfig] = useState<TradeRoomConfiguration>(() =>
    defaultTradeRoomDraft(username)
  )
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)

  const imageCrop = useImageCropUpload({
    preset: "room",
    onCropped: (file) => {
      setPendingImageFile(file)
      setImagePreview(URL.createObjectURL(file))
    },
    onValidationError: setError,
  })

  useEffect(() => {
    if (!open) return
    setConfig(defaultTradeRoomDraft(username))
    setError(null)
    setImagePreview(null)
    setPendingImageFile(null)
  }, [open, username])


  const canSubmit = useMemo(() => {
    if (ownedRoomSlug) return false
    return config.name.trim().length > 0 && !submitting
  }, [config.name, ownedRoomSlug, submitting])

  function updateChannel(id: string, patch: Partial<TradeRoomDraftChannel>) {
    setConfig((prev) => ({
      ...prev,
      channels: prev.channels.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)),
    }))
  }

  function addChannel() {
    if (config.channels.length >= TRADE_ROOM_VALIDATION.maxChannels) return
    setConfig((prev) => ({
      ...prev,
      channels: [
        ...prev.channels,
        { id: crypto.randomUUID(), name: "", allowMembersChat: true },
      ],
    }))
  }

  function removeChannel(id: string) {
    setConfig((prev) => ({
      ...prev,
      channels: prev.channels.filter((ch) => ch.id !== id),
    }))
  }

  function moveChannel(id: string, direction: -1 | 1) {
    setConfig((prev) => {
      const idx = prev.channels.findIndex((ch) => ch.id === id)
      if (idx < 0) return prev
      const next = idx + direction
      if (next < 0 || next >= prev.channels.length) return prev
      const channels = [...prev.channels]
      const [item] = channels.splice(idx, 1)
      channels.splice(next, 0, item)
      return { ...prev, channels }
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const validation = validateTradeRoomConfiguration(config)
    if (validation) {
      setError(validation)
      return
    }

    setSubmitting(true)
    try {
      let imageUrl = config.imageUrl
      if (pendingImageFile) {
        await runUpload({
          title: "Uploading room picture",
          execute: async (report) => {
            imageUrl = await uploadTradeRoomImage(
              supabase,
              userId,
              pendingImageFile,
              report
            )
          },
        })
      }

      const payload = { ...config, imageUrl }
      const { room, error: createError } = await createTradeRoomViaRpc(
        supabase,
        userId,
        payload
      )
      if (createError || !room) {
        setError(createError ?? "Failed to create room")
        return
      }
      onCreated(room)
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Failed to create room")
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-[10060] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
        role="presentation"
        onClick={() => {
          if (submitting) return
          onClose()
        }}
      >
        <div
          data-tt-create-v2
          className="flex max-h-[min(92dvh,820px)] w-full max-w-3xl flex-col rounded-t-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] shadow-[var(--tt-shadow-elevated)] sm:rounded-[var(--tt-radius-lg)]"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-labelledby="create-trade-room-title"
        >
          <div className="flex shrink-0 items-start justify-between border-b border-[color:var(--tt-border)] px-5 py-3.5">
            <div>
              <h2
                id="create-trade-room-title"
                className="tt-create-v2-page-heading text-base font-semibold"
              >
                Create Trade Room
              </h2>
              <p className="tt-create-v2-page-subtitle mt-0.5 text-sm">
                Set up channels, discovery tags, and access for members.
              </p>
            </div>
            <ModalCloseButton onClick={onClose} disabled={submitting} />
          </div>

          {ownedRoomSlug ? (
            <div className="p-6 text-center">
              <p className="text-sm text-gray-300">You already have a Trade Room.</p>
              <button
                type="button"
                className="tt-v2-btn-primary mt-4 h-[var(--tt-control-height)] px-4 text-sm font-semibold"
                onClick={onClose}
              >
                Go to your room
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              <section className="tt-create-v2-form-section">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-3">
                  <div className="flex shrink-0 flex-col items-center gap-1 sm:w-[4.5rem]">
                    <h3
                      className={`${SECTION_TITLE} mb-0 w-full self-start text-left`}
                    >
                      Basic info
                    </h3>
                    {imagePreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imagePreview}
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
                      {imagePreview ? "Replace" : "Add"}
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
                    {imagePreview ? (
                      <button
                        type="button"
                        className="text-xs leading-tight text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)]"
                        onClick={() => {
                          setImagePreview(null)
                          setPendingImageFile(null)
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
                        value={config.name}
                        onChange={(e) =>
                          setConfig((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Room name"
                        maxLength={TRADE_ROOM_VALIDATION.nameMaxLength}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className={LABEL}>Description</label>
                      <textarea
                        className={`${FIELD_TEXTAREA} min-h-[2.75rem] resize-y`}
                        rows={2}
                        value={config.description}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            description: e.target.value,
                          }))
                        }
                        placeholder="Optional description"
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
                      value={config.category}
                      onChange={(value) =>
                        setConfig((p) => ({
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
                      selected={config.discoveryTags}
                      maxSelected={TRADE_ROOM_VALIDATION.maxDiscoveryTags}
                      onChange={(next) =>
                        setConfig((p) => ({ ...p, discoveryTags: next }))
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
                      const active = tradeRoomAccessMode(config) === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setConfig((p) => applyTradeRoomAccessMode(p, opt.value))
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

                  <label className="flex items-start gap-2 text-sm text-[color:var(--tt-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={config.showsOnProfile}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, showsOnProfile: e.target.checked }))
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
                <div className="tt-trade-room-create-section-header flex items-center justify-between gap-2">
                  <h3 className={`${SECTION_TITLE} mb-0`}>Sub-rooms</h3>
                  {config.channels.length < TRADE_ROOM_VALIDATION.maxChannels ? (
                    <button
                      type="button"
                      onClick={addChannel}
                      className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[color:var(--tt-accent)] hover:underline"
                    >
                      <Plus className="h-4 w-4" aria-hidden />
                      Add sub-room
                    </button>
                  ) : null}
                </div>
                <div className="space-y-2">
                  {config.channels.map((channel, index) => (
                    <div
                      key={channel.id}
                      className="rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <input
                          className={cn(FIELD, "min-w-0 flex-1 py-2 text-sm")}
                          value={channel.name}
                          onChange={(e) =>
                            updateChannel(channel.id, { name: e.target.value })
                          }
                          placeholder="Sub-room name"
                        />
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            title="Move up"
                            aria-label="Move sub-room up"
                            onClick={() => moveChannel(channel.id, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[color:var(--tt-text-muted)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)] disabled:opacity-30"
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={index === config.channels.length - 1}
                            title="Move down"
                            aria-label="Move sub-room down"
                            onClick={() => moveChannel(channel.id, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[color:var(--tt-text-muted)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)] disabled:opacity-30"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          {config.channels.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeChannel(channel.id)}
                              className="ml-1 text-xs text-[color:var(--tt-danger,#f87171)]"
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <label className="mt-1.5 flex items-center gap-2 text-xs text-[color:var(--tt-text-secondary)]">
                        <input
                          type="checkbox"
                          checked={channel.allowMembersChat}
                          onChange={(e) =>
                            updateChannel(channel.id, {
                              allowMembersChat: e.target.checked,
                            })
                          }
                        />
                        Members can post in this sub-room
                      </label>
                    </div>
                  ))}
                </div>
              </section>

              <section className="tt-create-v2-form-section">
                <h3 className={`${SECTION_TITLE} tt-trade-room-create-section-title`}>
                  Room rules
                </h3>
                <textarea
                  className={`${FIELD_TEXTAREA} min-h-[3.5rem] resize-y`}
                  value={config.rules}
                  onChange={(e) => setConfig((p) => ({ ...p, rules: e.target.value }))}
                  placeholder="Optional guidelines for members"
                  maxLength={TRADE_ROOM_VALIDATION.rulesMaxLength}
                />
              </section>

              {error ? (
                <p className="mb-3 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              ) : null}
              </div>
              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[color:var(--tt-border)] px-5 py-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="tt-v2-btn-secondary h-[var(--tt-control-height)] px-4 text-sm font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="tt-v2-btn-primary h-[var(--tt-control-height)] min-w-[9rem] px-4 text-sm font-semibold disabled:opacity-50"
                >
                  {submitting ? "Creating…" : "Create Trade Room"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
      <ImageCropModal
        open={imageCrop.cropSourceFile != null}
        file={imageCrop.cropSourceFile}
        preset="room"
        onCancel={imageCrop.handleCropCancel}
        onSave={imageCrop.handleCropSave}
      />
    </>
  )
}
