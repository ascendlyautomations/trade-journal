import type { UserProfileSlice } from "@/lib/UserProfileProvider"
import type { SessionBootstrapV1, SessionProfileV1 } from "./contracts.ts"

function fromSessionProfile(
  sessionProfile: SessionProfileV1,
  displayName: string | null
): UserProfileSlice {
  return {
    id: sessionProfile.id,
    name: displayName,
    username: sessionProfile.username,
    avatar_url: sessionProfile.avatar_url,
    is_pro: sessionProfile.is_pro,
    creator_access: sessionProfile.creator_access,
    subscription_status: sessionProfile.subscription_status,
    trial_end: sessionProfile.trial_end,
    stripe_customer_id: sessionProfile.stripe_customer_id ?? null,
    signup_flow_source: sessionProfile.signup_flow_source,
    early_access_enrolled_at: sessionProfile.early_access_enrolled_at,
    early_access_started_at: sessionProfile.early_access_started_at,
    early_access_ends_at: sessionProfile.early_access_ends_at,
    early_access_status: sessionProfile.early_access_status,
    early_access_campaign_id: sessionProfile.early_access_campaign_id,
    early_access_enrollment_source: sessionProfile.early_access_enrollment_source,
    lifetime_access_source: sessionProfile.lifetime_access_source,
    lifetime_access_granted_at: sessionProfile.lifetime_access_granted_at,
    is_banned: sessionProfile.is_banned,
    banned_reason: sessionProfile.banned_reason,
    referral_code: sessionProfile.referral_code,
    is_beta_tester: sessionProfile.is_beta_tester,
    use_free_tier: sessionProfile.use_free_tier,
    onboarding_completed: sessionProfile.onboarding_completed,
    has_seen_getting_started_intro:
      sessionProfile.has_seen_getting_started_intro,
    has_seen_onboarding_complete_popup:
      sessionProfile.has_seen_onboarding_complete_popup,
    bio: sessionProfile.bio,
    trading_style: sessionProfile.trading_style,
    trader_type: sessionProfile.trader_type,
    primary_market: sessionProfile.primary_market,
    started_trading: sessionProfile.started_trading,
    max_drawdown_limit: sessionProfile.max_drawdown_limit,
    is_private: sessionProfile.is_private,
    has_email_password: sessionProfile.has_email_password,
    free_plan_trade_slots_epoch: null,
    free_plan_trade_slots_confirmed_epoch: null,
  }
}

/** Map rpc_v1_session_bootstrap payload → shell UserProfileSlice (single writer). */
export function userProfileSliceFromSessionBootstrap(
  bootstrap: SessionBootstrapV1
): UserProfileSlice {
  const sp = bootstrap.data.session_profile
  const displayName = bootstrap.data.viewer.display_name ?? null
  const slice = fromSessionProfile(sp, displayName)
  const epoch = sp as SessionProfileV1 & {
    free_plan_trade_slots_epoch?: number | null
    free_plan_trade_slots_confirmed_epoch?: number | null
  }
  if (typeof epoch.free_plan_trade_slots_epoch === "number") {
    slice.free_plan_trade_slots_epoch = epoch.free_plan_trade_slots_epoch
  }
  if (typeof epoch.free_plan_trade_slots_confirmed_epoch === "number") {
    slice.free_plan_trade_slots_confirmed_epoch =
      epoch.free_plan_trade_slots_confirmed_epoch
  }
  return slice
}

export function sessionProfileRowFromBootstrap(
  bootstrap: SessionBootstrapV1
): Record<string, unknown> {
  return {
    ...bootstrap.data.session_profile,
    name: bootstrap.data.viewer.display_name,
  }
}