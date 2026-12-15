import { isPrivateTypingRealtimeEnabledClient } from "@/lib/messaging/privateMediaFlags"

/** Realtime channel options for DM / room typing indicators. */
export function typingRealtimeChannelConfig(): {
  config: { broadcast: { self: boolean }; private?: boolean }
} {
  const broadcast = { self: false as const }
  if (isPrivateTypingRealtimeEnabledClient()) {
    return { config: { broadcast, private: true } }
  }
  return { config: { broadcast } }
}