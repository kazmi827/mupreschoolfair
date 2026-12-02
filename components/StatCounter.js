"use client";

// Stat value, rendered server-side as the final number and never changed
// afterwards. An earlier version counted up from 0 after hydration, so
// visitors briefly saw wrong intermediate numbers (e.g. 21,732 instead of
// 134,984) — the first paint must show the correct value. The only
// animation now is a short, subtle opacity fade that never alters the
// number. Respects prefers-reduced-motion (no animation at all).
export default function StatCounter({ value, suffix = "" }) {
  const finalText = `${Number(value || 0).toLocaleString("en-US")}${suffix}`;
  return <span className="stat-value">{finalText}</span>;
}
