"use client";

import { useEffect, useRef, useState } from "react";

// Fade/slide-in on scroll. Content is always in the HTML: the hiding CSS
// only applies under `html.js` (set by a tiny inline script in the
// layout), so with JS disabled or before hydration nothing is hidden.
//
// First-paint safety: above-the-fold content must never be faded on load,
// so pass `aboveFold` for anything visible without scrolling (hero, quote
// form). For everything else the element is shown immediately if it is
// already in (or just below) the viewport when the component mounts, and a
// safety timer reveals it anyway after 1.5s so a missed observer callback
// can never leave content ghosted. The hidden state keeps a high opacity
// floor (0.45, see globals.css), so even mid-transition the text stays
// readable.
export default function Reveal({ children, className = "", delay = 0, aboveFold = false }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(aboveFold);

  useEffect(() => {
    if (aboveFold) return;
    const el = ref.current;
    if (!el) return;
    // Already on screen (or about to be)? Show at once, no observer wait.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 200) {
      setVisible(true);
      return;
    }
    let done = false;
    const show = () => {
      if (!done) {
        done = true;
        setVisible(true);
      }
    };
    // Safety net: never leave content hidden if the observer never fires.
    const timer = setTimeout(show, 1500);
    if (typeof IntersectionObserver === "undefined") {
      show();
      return () => clearTimeout(timer);
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) show();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 120px 0px" }
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [aboveFold]);

  return (
    <div
      ref={ref}
      className={`${aboveFold ? "" : `reveal${visible ? " is-visible" : ""}`}${className ? ` ${className}` : ""}`.trim()}
      style={delay && !aboveFold ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
