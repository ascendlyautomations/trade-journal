import {
  consumeDurableUserRateLimit,
  rateLimitExceededResponse,
  type DurableRateLimitAction,
} from "@/lib/server/durableUserRateLimit"

export type BrokerApiRateLimitAction = Extract<
  DurableRateLimitAction,
  "broker_sync_manual" | "broker_import_batch" | "broker_oauth_authorize"
>

export const consumeBrokerApiRateLimit = Object.assign(
  (userId: string, action: BrokerApiRateLimitAction) =>
    consumeDurableUserRateLimit(userId, action),
  { rateLimitResponse: rateLimitExceededResponse }
)