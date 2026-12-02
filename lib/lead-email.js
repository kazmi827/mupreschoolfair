// Lead email notifications via Resend (free tier: 100 emails/day).
// The email is sent after the tour request is received. If no
// RESEND_API_KEY is configured, the email is silently skipped (logged
// only) and the request is still accepted — the form never fails
// because of email. No secrets are stored here; the key comes from
// env only.

export const DEFAULT_NOTIFY_EMAIL = "sayyedizzenali@gmail.com";
export const DEFAULT_SENDER = "onboarding@resend.dev";

function line(label, value) {
  return value ? `${label}: ${value}` : null;
}

export function buildLeadEmail(lead) {
  const subject = `New tour request — ${lead.parent_name || "unknown"} — ${lead.preschool_name || "general inquiry"}`;
  const created = lead.created_at
    ? new Date(lead.created_at).toLocaleString("en-US", { timeZone: "Asia/Karachi" })
    : new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" });

  const rows = [
    line("Parent name", lead.parent_name),
    line("Phone", lead.phone),
    line("Email", lead.email),
    line("Child's age", lead.child_age),
    line("Preferred start", lead.preferred_start),
    line("Preschool", lead.preschool_name),
    line("Preschool PPIN", lead.preschool_ppin),
    line("Preschool page", lead.preschool_slug ? `https://mypreschoolfair.com/preschools/${lead.preschool_slug}` : null),
    line("Message", lead.message),
    line("Received (PKT)", created),
  ].filter(Boolean);

  const text = ["New preschool tour request — My Preschool Fair", "", ...rows].join("\n");
  const html = `<h2>New preschool tour request — My Preschool Fair</h2><table border="0" cellpadding="6" cellspacing="0">${rows
    .map((r) => {
      const i = r.indexOf(":");
      return `<tr><td><strong>${escapeHtml(r.slice(0, i))}</strong></td><td>${escapeHtml(r.slice(i + 1).trim())}</td></tr>`;
    })
    .join("")}</table>`;
  return { subject, text, html };
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Sends the notification email. Never throws: missing key or a Resend
// error only logs and returns { sent: false } so the lead flow is safe.
export async function sendLeadNotification(lead) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log("lead email skipped: RESEND_API_KEY is not set");
    return { sent: false, skipped: true };
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { subject, text, html } = buildLeadEmail(lead);
    const to = process.env.LEAD_NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL;
    const { data, error } = await resend.emails.send({
      from: DEFAULT_SENDER,
      to,
      subject,
      text,
      html,
      ...(lead.email ? { replyTo: lead.email } : {}),
    });
    if (error) {
      console.error("lead email failed:", error.message || error);
      return { sent: false, error: error.message || String(error) };
    }
    console.log("lead email sent:", data?.id || "ok");
    return { sent: true, id: data?.id || null };
  } catch (err) {
    console.error("lead email failed:", err?.message || err);
    return { sent: false, error: err?.message || String(err) };
  }
}
