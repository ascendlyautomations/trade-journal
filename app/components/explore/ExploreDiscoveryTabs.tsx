"use client"

import type { ExploreDiscoveryTab } from "@/lib/exploreDiscoveryTabs"

const TABS: { id: ExploreDiscoveryTab; label: string }[] = [
  { id: "discover", label: "Discover" },
  { id: "traders", label: "Traders" },
  { id: "rooms", label: "Trade Rooms" },
]

type Props = {
  value: ExploreDiscoveryTab
  onChange: (tab: ExploreDiscoveryTab) => void
  className?: string
}

export default function ExploreDiscoveryTabs({ value, onChange, className = "" }: Props) {
  return (
    <div
      className={`tt-explore-v2-discovery-tabs ${className}`.trim()}
      role="tablist"
      aria-label="Explore discovery"
    >
      {TABS.map((tab) => {
        const selected = value === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`explore-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`explore-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className={`tt-explore-v2-discovery-tab${selected ? " tt-explore-v2-discovery-tab--active" : ""}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}