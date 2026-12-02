"use client";

import { useState } from "react";

// Parent tour-request form. Posts to /api/leads; the school (if any) is
// passed in as props so the request is tied to that preschool.
export default function InquiryForm({ preschool = null, title = "Request a tour", id = null }) {
  const [form, setForm] = useState({
    parent_name: "",
    phone: "",
    email: "",
    child_age: "",
    preferred_start: "",
    message: "",
  });
  const [status, setStatus] = useState(null); // null | "sending" | "ok" | "error"
  const [error, setError] = useState("");

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...(preschool
            ? {
                preschool_ppin: preschool.id,
                preschool_name: preschool.name,
                preschool_slug: preschool.slug,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        setStatus("error");
        return;
      }
      setStatus("ok");
    } catch {
      setError("Something went wrong. Please try again.");
      setStatus("error");
    }
  }

  if (status === "ok") {
    return (
      <div className="form" id={id || undefined}>
        <div className="form-success">
          <div className="check">✓</div>
          <h3>Request sent</h3>
          <p>
            Thank you — your tour request has been sent
            {preschool ? ` for ${preschool.name}` : ""}. The school will
            contact you to arrange a visit.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form className="form" id={id || undefined} onSubmit={onSubmit}>
      <h3>{title}</h3>
      <p>
        {preschool
          ? `Ask ${preschool.name} about a visit, availability and enrollment.`
          : "Tell us about your child and we will pass your request to the school."}
      </p>
      {status === "error" && <div className="form-err">{error}</div>}
      <label htmlFor="inq-name">Your name *</label>
      <input
        id="inq-name"
        required
        value={form.parent_name}
        onChange={(e) => set("parent_name", e.target.value)}
        placeholder="Parent or guardian name"
        autoComplete="name"
      />
      <div className="form-row">
        <div>
          <label htmlFor="inq-phone">Phone *</label>
          <input
            id="inq-phone"
            required
            type="tel"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="(555) 555-5555"
            autoComplete="tel"
          />
        </div>
        <div>
          <label htmlFor="inq-email">Email</label>
          <input
            id="inq-email"
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>
      </div>
      <div className="form-row">
        <div>
          <label htmlFor="inq-age">Child&apos;s age</label>
          <select
            id="inq-age"
            value={form.child_age}
            onChange={(e) => set("child_age", e.target.value)}
          >
            <option value="">Select age</option>
            <option value="Under 2">Under 2</option>
            <option value="2">2 years</option>
            <option value="3">3 years</option>
            <option value="4">4 years</option>
            <option value="5">5 years</option>
            <option value="Over 5">Over 5</option>
          </select>
        </div>
        <div>
          <label htmlFor="inq-start">Preferred start</label>
          <select
            id="inq-start"
            value={form.preferred_start}
            onChange={(e) => set("preferred_start", e.target.value)}
          >
            <option value="">Select timing</option>
            <option value="As soon as possible">As soon as possible</option>
            <option value="Next month">Next month</option>
            <option value="Next school year">Next school year</option>
            <option value="Just exploring">Just exploring</option>
          </select>
        </div>
      </div>
      <label htmlFor="inq-msg">Message</label>
      <textarea
        id="inq-msg"
        rows={3}
        value={form.message}
        onChange={(e) => set("message", e.target.value)}
        placeholder="Anything the school should know — schedule, days needed, questions…"
      />
      <button className="btn" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send tour request"}
      </button>
      <p className="form-note">
        Your details go only to the school you are asking about. No tuition,
        hours or availability are listed on this site — confirm those
        directly with the school.
      </p>
    </form>
  );
}
