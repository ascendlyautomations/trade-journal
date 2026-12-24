/**
 * Web V2 DM thread — semantic bubble shells (not used in native iOS webview).
 */

export function dmMessageBubbleShellClass(
  isOutgoing: boolean,
  opts: { nativeIos: boolean; extra?: string }
): string {
  const { nativeIos, extra = "" } = opts
  const shape = `overflow-visible p-3 rounded-xl ${
    nativeIos ? "" : "max-md:rounded-[18px]"
  }`

  if (nativeIos) {
    return `${shape} ${
      isOutgoing
        ? "bg-blue-500 text-white"
        : "border border-white/10 bg-white/10 text-white"
    } ${extra}`.trim()
  }

  return `${shape} ${
    isOutgoing
      ? "tt-messages-v2-bubble-outgoing"
      : "tt-messages-v2-bubble-incoming"
  } ${extra}`.trim()
}

export function dmVoiceBubbleShellClass(
  isOutgoing: boolean,
  nativeIos: boolean
): string {
  if (nativeIos) {
    return isOutgoing
      ? "bg-blue-500 text-white"
      : "border border-white/10 bg-white/10 text-white"
  }
  return isOutgoing
    ? "tt-messages-v2-bubble-outgoing"
    : "tt-messages-v2-bubble-incoming"
}

export function dmStoryReplyBubbleShellClass(nativeIos: boolean): string {
  const shape = `overflow-hidden rounded-2xl shadow-sm ${
    nativeIos
      ? "border border-white/10 bg-white/10"
      : "tt-messages-v2-story-reply-bubble border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)]"
  }`
  return shape
}

export function dmShareCardShellClass(nativeIos: boolean): string {
  return nativeIos
    ? "w-full overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-sm"
    : "tt-messages-v2-share-card w-full overflow-hidden rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] shadow-none"
}

export function dmPlaceholderBubbleClass(nativeIos: boolean): string {
  return nativeIos
    ? "max-w-xs rounded-lg border border-white/10 bg-white/10 p-3 text-sm text-gray-300"
    : "tt-messages-v2-bubble-incoming max-w-xs rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-3 text-sm text-[color:var(--tt-text-secondary)]"
}

export const MESSAGES_V2_COMPOSER_ACTION_CLASS =
  "tt-messages-v2-composer-action flex h-9 w-9 max-lg:min-h-11 max-lg:min-w-11 max-lg:h-11 max-lg:w-11 shrink-0 items-center justify-center rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2 text-[color:var(--tt-text)] transition hover:bg-[color:var(--tt-surface-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--tt-accent)] disabled:cursor-not-allowed disabled:opacity-50"