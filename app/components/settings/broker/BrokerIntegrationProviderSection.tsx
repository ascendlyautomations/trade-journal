"use client"

import type { ReactNode } from "react"
import { SETTINGS_V2_PROFILE_SECTION_HEADING } from "@/app/components/settings/settingsV2Chrome"

type BrokerBrand = "tradovate" | "rithmic"

type Props = {
  brand: BrokerBrand
  title: string
  testId?: string
  children: ReactNode
}

const BRAND_LABEL: Record<BrokerBrand, string> = {
  tradovate: "TV",
  rithmic: "RM",
}

export default function BrokerIntegrationProviderSection({
  brand,
  title,
  testId,
  children,
}: Props) {
  return (
    <section
      className="tt-settings-v2-broker-provider-section min-w-0"
      data-testid={testId}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span
          className={`tt-settings-v2-broker-brand tt-settings-v2-broker-brand--${brand}`}
          aria-hidden
        >
          {BRAND_LABEL[brand]}
        </span>
        <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>{title}</h3>
      </div>
      {children}
    </section>
  )
}