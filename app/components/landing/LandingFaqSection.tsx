"use client"

import { useState } from "react"
import Link from "next/link"
import { LANDING_FAQ_ITEMS } from "@/lib/landingFaq"

export default function LandingFaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section
      id="faq"
      className="tt-section tt-section--faq scroll-mt-24"
      aria-labelledby="faq-heading"
    >
      <div className="tt-section-inner">
        <div className="tt-section-head tt-section-head--center">
          <h2 id="faq-heading" className="tt-section-title">
            Platform questions, answered
          </h2>
          <p className="tt-section-lede tt-section-lede--center">
            How TradeTraxs differs from a traditional journal, what Free includes, and how your
            data stays private until you share.
          </p>
        </div>

        <div className="tt-faq-list">
          {LANDING_FAQ_ITEMS.map((item, i) => {
            const isOpen = openIndex === i
            return (
              <div key={item.q} className="tt-mkt-card tt-faq-item">
                <button
                  type="button"
                  className="tt-faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                >
                  <span>{item.q}</span>
                  <span className="tt-faq-trigger-icon" aria-hidden>
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen ? <p className="tt-faq-answer">{item.a}</p> : null}
              </div>
            )
          })}
        </div>

        <p className="tt-faq-more">
          More detail on{" "}
          <Link href="/faq" className="tt-inline-link">
            the full FAQ page
          </Link>
          .
        </p>
      </div>
    </section>
  )
}