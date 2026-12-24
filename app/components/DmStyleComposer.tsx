"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react"
import { useAutoResizeTextarea } from "@/lib/useAutoResizeTextarea"
import { applyTextareaNewlineInsert } from "@/lib/insertTextareaNewline"
import { useVoiceRecorder } from "@/lib/useVoiceRecorder"
import { formatVoiceDuration, type VoiceRecordingFormat } from "@/lib/voiceMessage"
import { BarChart2, ImageIcon, Mic, Plus, SendHorizontal } from "lucide-react"
import { MESSAGES_V2_COMPOSER_ACTION_CLASS } from "@/lib/messagesV2Ui"
import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"

export type VoiceSendPayload = {
  blob: Blob
  durationMs: number
  format: VoiceRecordingFormat
}

export type DmStyleComposerProps = {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  placeholder?: string
  textDisabled?: boolean
  sendDisabled?: boolean
  onImageChange: (e: ChangeEvent<HTMLInputElement>) => void
  imageDisabled?: boolean
  onTradeClick?: () => void
  tradeDisabled?: boolean
  onSendVoice?: (payload: VoiceSendPayload) => void
  voiceDisabled?: boolean
  /** Shown above the input row (e.g. typing indicator) */
  beforeRow?: ReactNode
  /** Shown below the input row (e.g. selected file name) */
  afterRow?: ReactNode
  /** Optional ref on the hidden file input (Messages clears this after send) */
  fileInputRef?: RefObject<HTMLInputElement | null>
  /** Phone-web Messages only. Never set from Rooms or Capacitor. */
  mobileWebPresentation?: boolean
  /**
   * `shift-newline`: Enter sends, Shift+Enter newline (Messages V2).
   * `ctrl-newline`: legacy Enter sends, Ctrl/Cmd+Enter newline.
   */
  keyboardSendStyle?: "shift-newline" | "ctrl-newline"
  /** V2 composer field class hook */
  textFieldClassName?: string
  /** Messages V2 desktop/web chrome (semantic composer bar + Lucide actions). */
  messagesV2Chrome?: boolean
}

const desktopActionBtnClass =
  "flex shrink-0 items-center justify-center rounded bg-[#1f2937] p-2 md:hover:bg-[#334155] disabled:cursor-not-allowed disabled:opacity-50"

const messageFieldClass =
  "min-w-0 flex-1 resize-none rounded bg-[#111827] px-3 py-2 text-sm leading-normal text-white placeholder:text-gray-400 disabled:opacity-60"

const MAX_TEXTAREA_LINES = 3

const hasShareActions = (
  imageDisabled: boolean,
  onTradeClick?: () => void
) => !imageDisabled || Boolean(onTradeClick)

function SharePlusIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

/**
 * Shared bottom composer matching the Messages / DM layout.
 */
export default function DmStyleComposer({
  value,
  onChange,
  onSend,
  placeholder = "Send message...",
  textDisabled = false,
  sendDisabled = false,
  onImageChange,
  imageDisabled = false,
  onTradeClick,
  tradeDisabled = false,
  onSendVoice,
  voiceDisabled = false,
  beforeRow,
  afterRow,
  fileInputRef,
  mobileWebPresentation = false,
  keyboardSendStyle = "ctrl-newline",
  textFieldClassName,
  messagesV2Chrome = false,
}: DmStyleComposerProps) {
  const [mobileAttachOpen, setMobileAttachOpen] = useState(false)
  const [desktopAttachOpen, setDesktopAttachOpen] = useState(false)
  const fileInputId = useId()
  const textareaRef = useAutoResizeTextarea(value, {
    maxLines: MAX_TEXTAREA_LINES,
  })
  const internalFileInputRef = useRef<HTMLInputElement>(null)
  const resolvedFileInputRef = fileInputRef ?? internalFileInputRef
  const pendingCaretRef = useRef<number | null>(null)
  const showShare = hasShareActions(imageDisabled, onTradeClick)
  const voiceRecorder = useVoiceRecorder()
  const canSendText = value.trim().length > 0
  const voiceEnabled = Boolean(onSendVoice) && !voiceDisabled
  const showMic =
    voiceEnabled && voiceRecorder.phase !== "recording"
  const useUnifiedAttach = messagesV2Chrome && showShare
  const desktopActionClass = messagesV2Chrome
    ? MESSAGES_V2_COMPOSER_ACTION_CLASS
    : desktopActionBtnClass

  useLayoutEffect(() => {
    const el = textareaRef.current
    const caret = pendingCaretRef.current
    if (!el || caret == null) return
    pendingCaretRef.current = null
    el.setSelectionRange(caret, caret)
  }, [value, textareaRef])

  useEffect(() => {
    if (!voiceRecorder.completedTake || !onSendVoice) return
    onSendVoice(voiceRecorder.completedTake)
    voiceRecorder.consumeCompletedTake()
  }, [
    voiceRecorder.completedTake,
    onSendVoice,
    voiceRecorder.consumeCompletedTake,
  ])

  useEffect(() => {
    if (!desktopAttachOpen) return
    const handlePointer = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      const root = textareaRef.current?.closest(".tt-messages-v2-composer-shell")
      if (root?.contains(target)) return
      setDesktopAttachOpen(false)
    }
    document.addEventListener("mousedown", handlePointer)
    return () => document.removeEventListener("mousedown", handlePointer)
  }, [desktopAttachOpen, textareaRef])

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter") return
    if (e.nativeEvent.isComposing) return

    if (keyboardSendStyle === "shift-newline") {
      if (e.shiftKey) {
        e.preventDefault()
        pendingCaretRef.current = applyTextareaNewlineInsert(
          e.currentTarget,
          value,
          onChange
        )
        return
      }
      e.preventDefault()
      if (!sendDisabled && canSendText) onSend()
      return
    }

    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      pendingCaretRef.current = applyTextareaNewlineInsert(
        e.currentTarget,
        value,
        onChange
      )
      return
    }

    e.preventDefault()
    if (!sendDisabled && canSendText) onSend()
  }

  function openPhotoPicker() {
    setMobileAttachOpen(false)
    if (imageDisabled) return
    resolvedFileInputRef.current?.click()
  }

  function openTradePicker() {
    setMobileAttachOpen(false)
    if (tradeDisabled || !onTradeClick) return
    onTradeClick()
  }

  async function handleVoiceSend() {
    await voiceRecorder.finish()
  }

  const shellPaddingClass = messagesV2Chrome
    ? "p-3 md:p-3"
    : "p-2 md:p-4"

  const shellClassName = messagesV2Chrome
    ? `relative mt-auto shrink-0 overflow-visible border-t border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] ${shellPaddingClass} tt-messages-v2-composer-shell`
    : `relative mt-auto shrink-0 overflow-visible border-t border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] ${shellPaddingClass}`

  return (
    <div
      className={`${shellClassName}${
        mobileWebPresentation
          ? " tt-mobile-web-keyboard-composer max-lg:p-2.5 max-lg:pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          : ""
      }`}
    >
      {beforeRow ? <div className="mb-1">{beforeRow}</div> : null}
      <input
        ref={resolvedFileInputRef}
        id={fileInputId}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={imageDisabled}
        onChange={onImageChange}
      />
      {voiceRecorder.phase === "recording" ? (
        <div className="flex w-full items-center gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-red-500" />
            <span
              className={`font-mono text-sm ${
                messagesV2Chrome
                  ? "text-[color:var(--tt-text)]"
                  : "text-white"
              }`}
            >
              {formatVoiceDuration(voiceRecorder.elapsedMs / 1000)}
            </span>
          </div>
          <button
            type="button"
            aria-label="Cancel recording"
            onClick={voiceRecorder.cancel}
            className={
              messagesV2Chrome
                ? "shrink-0 rounded-md px-3 py-2 text-sm text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)]"
                : "shrink-0 rounded px-3 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white"
            }
          >
            Cancel
          </button>
          <button
            type="button"
            aria-label="Send voice message"
            onClick={() => void handleVoiceSend()}
            className={
              messagesV2Chrome
                ? "shrink-0 rounded-md bg-[color:var(--tt-accent)] px-3 py-2 text-sm font-medium text-[color:var(--tt-on-accent)] hover:bg-[color:var(--tt-accent-hover)]"
                : "tt-v2-btn-primary shrink-0 px-3 py-2 text-sm"
            }
          >
            Send
          </button>
        </div>
      ) : (
        <div
          className={`relative flex w-full gap-2 ${
            messagesV2Chrome ? "items-center" : "items-end gap-1.5"
          }`}
        >
          {useUnifiedAttach ? (
            <>
              <button
                type="button"
                aria-label="Attachments"
                aria-expanded={desktopAttachOpen}
                onClick={() => {
                  if (mobileWebPresentation && typeof window !== "undefined" && window.matchMedia(MOBILE_WEB_SHELL_MEDIA).matches) {
                    setMobileAttachOpen(true)
                    return
                  }
                  setDesktopAttachOpen((open) => !open)
                }}
                className={desktopActionClass}
              >
                <Plus className="h-4 w-4" aria-hidden />
              </button>
              {desktopAttachOpen ? (
                <div
                  className="tt-messages-v2-composer-attach-menu tt-messages-v2-portaled-menu absolute bottom-full left-0 z-[120] mb-2 min-w-[11.5rem] rounded-[var(--tt-radius-md)] border p-1 shadow-lg max-lg:hidden"
                  role="menu"
                >
                  {onTradeClick ? (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={tradeDisabled}
                      onClick={() => {
                        setDesktopAttachOpen(false)
                        openTradePicker()
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] disabled:opacity-50"
                    >
                      <BarChart2 className="h-4 w-4 shrink-0" aria-hidden />
                      Send Trade
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={imageDisabled}
                    onClick={() => {
                      setDesktopAttachOpen(false)
                      openPhotoPicker()
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] disabled:opacity-50"
                  >
                    <ImageIcon className="h-4 w-4 shrink-0" aria-hidden />
                    Send Image
                  </button>
                </div>
              ) : null}
            </>
          ) : null}

          <textarea
            ref={textareaRef}
            rows={1}
            placeholder={placeholder}
            value={value}
            disabled={textDisabled}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            enterKeyHint={mobileWebPresentation ? "send" : undefined}
            autoCorrect="on"
            className={
              textFieldClassName ??
              (mobileWebPresentation
                ? `${messageFieldClass} max-lg:min-h-11 max-lg:rounded-[var(--tt-radius-md)] max-lg:px-3.5 max-lg:py-2.5 max-lg:text-[16px]`
                : messageFieldClass)
            }
          />

          {!useUnifiedAttach && showShare ? (
            <button
              type="button"
              aria-label="Share photo or trade"
              title="Share photo or trade"
              onClick={() => setMobileAttachOpen(true)}
              className={`tt-v2-btn-primary flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full shadow-md transition active:scale-95 lg:hidden${
                mobileWebPresentation ? " max-lg:h-11 max-lg:w-11 max-lg:min-h-11 max-lg:min-w-11" : ""
              }`}
            >
              <SharePlusIcon className="h-5 w-5" />
            </button>
          ) : null}
          {!useUnifiedAttach ? (
            <>
              <label
                htmlFor={fileInputId}
                className={`${desktopActionClass} hidden cursor-pointer lg:flex`}
              >
                {messagesV2Chrome ? (
                  <ImageIcon className="h-4 w-4" aria-hidden />
                ) : (
                  <span aria-hidden>📷</span>
                )}
              </label>
              {onTradeClick ? (
                <button
                  type="button"
                  onClick={onTradeClick}
                  disabled={tradeDisabled}
                  aria-label="Send a trade"
                  title="Send a trade"
                  className={`${desktopActionClass} hidden lg:flex`}
                >
                  <span aria-hidden>📊</span>
                </button>
              ) : null}
            </>
          ) : null}

          {showMic ? (
            <button
              type="button"
              aria-label="Record voice message"
              title="Record voice message"
              disabled={voiceDisabled}
              onClick={() => void voiceRecorder.start()}
              className={`${desktopActionClass} flex`}
            >
              {messagesV2Chrome ? (
                <Mic className="h-4 w-4" aria-hidden />
              ) : (
                <span aria-hidden>🎤</span>
              )}
            </button>
          ) : null}

          {messagesV2Chrome ? (
            <button
              type="button"
              aria-label="Send message"
              onClick={onSend}
              disabled={sendDisabled || !canSendText}
              className="tt-messages-v2-composer-send flex h-9 w-9 max-lg:min-h-11 max-lg:min-w-11 max-lg:h-11 max-lg:w-11 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] bg-[color:var(--tt-accent)] text-[color:var(--tt-on-accent)] transition hover:bg-[color:var(--tt-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SendHorizontal className="h-4 w-4" aria-hidden />
            </button>
          ) : canSendText ? (
            <button
              type="button"
              onClick={onSend}
              disabled={sendDisabled}
              className={`tt-v2-btn-primary shrink-0 whitespace-nowrap px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50${
                mobileWebPresentation
                  ? " max-lg:min-h-11 max-lg:rounded-[var(--tt-radius-md)] max-lg:px-4 max-lg:text-[15px] max-lg:font-semibold"
                  : ""
              }`}
            >
              Send
            </button>
          ) : null}
        </div>
      )}
      {voiceRecorder.lastError ? (
        <p className="mt-2 text-xs text-red-400">{voiceRecorder.lastError}</p>
      ) : null}
      {afterRow ? <div className="mt-1.5">{afterRow}</div> : null}

      {mobileAttachOpen ? (
        <div
          className="fixed inset-0 z-[70] lg:hidden"
          role="presentation"
          onClick={() => setMobileAttachOpen(false)}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div
            className="tt-pres-overlay-sheet absolute bottom-0 left-0 right-0 rounded-t-[var(--tt-radius-xl)] border-t border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 pb-[max(1rem,var(--safe-area-bottom))] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[color:var(--tt-border-strong)]" />
            <div className="space-y-1">
              <button
                type="button"
                disabled={imageDisabled}
                onClick={openPhotoPicker}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span aria-hidden>📷</span>
                <span>Send Photo</span>
              </button>
              {onTradeClick ? (
                <button
                  type="button"
                  disabled={tradeDisabled}
                  onClick={openTradePicker}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span aria-hidden>📊</span>
                  <span>Send Trade</span>
                </button>
              ) : null}
              {voiceEnabled ? (
                <button
                  type="button"
                  disabled={voiceDisabled}
                  onClick={() => {
                    void voiceRecorder.start().then((started) => {
                      if (started) setMobileAttachOpen(false)
                    })
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span aria-hidden>🎤</span>
                  <span>Voice Message</span>
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setMobileAttachOpen(false)}
              className="mt-3 w-full rounded-lg py-2.5 text-sm text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
