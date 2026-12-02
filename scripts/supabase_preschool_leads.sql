-- My Preschool Fair — preschool_leads table.
-- Run this in the Supabase SQL Editor (PostgREST cannot create tables).
-- Parent tour requests only. No SELECT policy by design: parent names,
-- phones and emails must stay private, so the site inserts with
-- return=minimal and never asks PostgREST to return the inserted row.

create table if not exists public.preschool_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  parent_name text not null,
  phone text not null,
  email text,
  child_age text,
  preferred_start text,
  message text,
  preschool_ppin text,
  preschool_name text,
  preschool_slug text
);

alter table public.preschool_leads enable row level security;

-- Anon may INSERT only. There is deliberately NO select policy for anon:
-- lead data must never be readable through the public key.
grant insert on public.preschool_leads to anon;
