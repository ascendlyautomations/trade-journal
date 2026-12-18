"use client"

export default function BrokerIntegrationsDisclaimer() {
  return (
    <p
      className="m-0 text-sm leading-snug text-[color:var(--tt-text-secondary)]"
      data-testid="brokerIntegrations.securityDisclaimer"
    >
      Secure broker sign-in — passwords are not stored. Connections discover accounts
      and import trades on your request; they do not place orders.
    </p>
  )
}