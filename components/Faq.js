"use client";

import { useState } from "react";

// Smooth accordion FAQ. Every question and answer is rendered in the
// HTML (open state only changes visibility), so content is crawlable.
export default function Faq({ items, idPrefix = "faq" }) {
  const [open, setOpen] = useState(0); // first item open by default
  return (
    <div className="faq">
      {items.map((f, i) => {
        const isOpen = open === i;
        return (
          <div
            className={`faq-item${isOpen ? " faq-open" : ""}`}
            key={`${idPrefix}-${i}`}
          >
            <h3 className="faq-q-wrap">
              <button
                type="button"
                className="faq-q"
                aria-expanded={isOpen}
                aria-controls={`${idPrefix}-a-${i}`}
                id={`${idPrefix}-q-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
              >
                <span>{f.q}</span>
                <span className="faq-chevron" aria-hidden="true">
                  ▾
                </span>
              </button>
            </h3>
            <div
              className="faq-a"
              id={`${idPrefix}-a-${i}`}
              role="region"
              aria-labelledby={`${idPrefix}-q-${i}`}
            >
              <p>{f.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
