/** @typedef {'primary_pro' | 'secondary_pro' | 'free_trader' | 'trial_trader' | 'expired_trader' | 'private_trader' | 'onboarding_empty' | 'showcase_guest'} Wp000eRole */

export const WP000E_SEED_NAMESPACE = "wp000e:v1"

/** @type {readonly { role: Wp000eRole; email: string; username: string; label: string }[]} */
export const WP000E_PERSONAS = [
  {
    role: "primary_pro",
    email: "wp000e-primary-pro@example.com",
    username: "wp000e_primary_pro",
    label: "Primary Pro trader (main journal + social data owner)",
  },
  {
    role: "secondary_pro",
    email: "wp000e-secondary-pro@example.com",
    username: "wp000e_secondary_pro",
    label: "Secondary Pro trader (cross-user social / DMs)",
  },
  {
    role: "free_trader",
    email: "wp000e-free-trader@example.com",
    username: "wp000e_free",
    label: "Free trader",
  },
  {
    role: "trial_trader",
    email: "wp000e-trial-trader@example.com",
    username: "wp000e_trial",
    label: "Active trial Pro",
  },
  {
    role: "expired_trader",
    email: "wp000e-expired-trader@example.com",
    username: "wp000e_expired",
    label: "Expired subscription",
  },
  {
    role: "private_trader",
    email: "wp000e-private-trader@example.com",
    username: "wp000e_private",
    label: "Private profile trader",
  },
  {
    role: "onboarding_empty",
    email: "wp000e-onboarding-empty@example.com",
    username: "wp000e_new",
    label: "Empty account for onboarding flows",
  },
  {
    role: "showcase_guest",
    email: "wp000e-showcase-guest@example.com",
    username: "wp000e_showcase",
    label: "Staging showcase / guest-session target",
  },
]