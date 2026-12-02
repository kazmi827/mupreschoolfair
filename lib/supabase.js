// Lazy Supabase client for preschool tour requests.
// Unlike the trucking site's lib/supabase.js, this module NEVER throws
// at import time when env vars are missing — the leads route must still
// return 201 (email only) when Supabase is not configured. Callers must
// check getSupabase() for null.
import { createClient } from "@supabase/supabase-js";

let client = null;
let attempted = false;

export function getSupabase() {
  if (attempted) return client;
  attempted = true;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    client = createClient(url, key);
  } catch (err) {
    console.error("supabase client failed:", err?.message || err);
    client = null;
  }
  return client;
}
