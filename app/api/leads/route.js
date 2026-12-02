import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { sendLeadNotification } from "@/lib/lead-email";

function clean(v, max = 200) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parent_name = clean(body.parent_name, 120);
  const phone = clean(body.phone, 40);
  if (!parent_name || !phone) {
    return NextResponse.json(
      { error: "Your name and phone number are required." },
      { status: 400 }
    );
  }

  const row = {
    parent_name,
    phone,
    email: clean(body.email, 160),
    child_age: clean(body.child_age, 20),
    preferred_start: clean(body.preferred_start, 40),
    message: clean(body.message, 2000),
    preschool_ppin: clean(body.preschool_ppin, 20),
    preschool_name: clean(body.preschool_name, 200),
    preschool_slug: clean(body.preschool_slug, 200),
  };

  // Best-effort Supabase insert, ONLY if configured. Insert with NO
  // .select(): preschool_leads has no SELECT policy for anon (by design
  // — parent details must stay private), so asking PostgREST to return
  // the inserted row fails even though the insert itself succeeds.
  // Any insert error is logged and ignored — the form still returns 201.
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from("preschool_leads").insert(row);
      if (error) console.error("preschool_leads insert failed:", error.message);
    } catch (err) {
      console.error("preschool_leads insert failed:", err?.message || err);
    }
  } else {
    console.log("preschool_leads insert skipped: Supabase is not configured");
  }

  // Email notification AFTER the save attempt. sendLeadNotification
  // never throws and never fails the form: without RESEND_API_KEY it
  // only logs a skip.
  await sendLeadNotification({ ...row, created_at: new Date().toISOString() });
  return NextResponse.json({ ok: true }, { status: 201 });
}
