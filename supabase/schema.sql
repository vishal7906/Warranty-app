-- Warranty + Receipt Manager — V1 schema
-- Run this in the Supabase SQL editor (Database → SQL Editor → New query).
-- Safe to re-run: every statement is guarded.

-- ---------------------------------------------------------------- profiles --
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  name text,
  created_at timestamptz not null default now()
);

-- Preferences. Added as separate statements so existing projects pick them
-- up by re-running this file.
alter table public.profiles add column if not exists default_currency text not null default 'INR';
-- IANA zone (e.g. 'Asia/Kolkata'), kept in sync from the device, so
-- reminders go out at the user's local reminder_hour.
alter table public.profiles add column if not exists timezone text not null default 'UTC';
alter table public.profiles add column if not exists notifications_enabled boolean not null default true;
-- Days before expiry that get a reminder; 0 is the day itself.
alter table public.profiles add column if not exists reminder_days integer[] not null default '{30,7,1,0}';
alter table public.profiles add column if not exists reminder_hour smallint not null default 9
  check (reminder_hour between 0 and 23);
-- Profile picture: a path in the `receipts` bucket, `<user_id>/avatar-<n>.<ext>`.
alter table public.profiles add column if not exists avatar_path text;

-- Mirror new auth users into profiles so the app has a place for app-level
-- user data without touching the auth schema.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    -- Password sign-up sends 'name'; Google sends 'full_name'.
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------------------------- purchases --
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  product_name text not null,
  brand text,
  category text,
  price numeric(12, 2),
  currency text not null default 'INR',
  purchase_date date not null,
  seller text,
  warranty_months integer,
  warranty_start date,
  warranty_end date,
  invoice_number text,
  serial_number text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists purchases_user_warranty_end_idx
  on public.purchases (user_id, warranty_end);

-- Return window. Stored as days (what the shop states) plus the derived last
-- day, like warranty_months/warranty_end, so reminders can query the date.
alter table public.purchases add column if not exists return_days integer
  check (return_days is null or return_days between 0 and 365);
alter table public.purchases add column if not exists return_by date;

-- ---------------------------------------------------------------- receipts --
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  -- Path inside the `receipts` storage bucket, not a public URL.
  file_path text not null,
  file_type text,
  created_at timestamptz not null default now()
);

create index if not exists receipts_purchase_idx on public.receipts (purchase_id);

-- --------------------------------------------------------------- reminders --
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  reminder_date date not null,
  reminder_type text not null default 'warranty_expiry',
  is_sent boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reminders_due_idx on public.reminders (reminder_date, is_sent);

-- The date a reminder counts down to: the warranty end for warranty
-- reminders, the last return day for return-window ones. Named for the first
-- kind it served. Keying milestones on it means editing a purchase's dates
-- gives the new date fresh reminders, while the inbox keeps the old ones.
alter table public.reminders add column if not exists warranty_end date;

-- Each milestone fires once per purchase per end date, so the hourly
-- notification job can upsert with `on conflict do nothing` and stay safe to
-- re-run. Replaces the original one-per-day index.
drop index if exists public.reminders_purchase_date_type_uidx;
create unique index if not exists reminders_purchase_type_end_uidx
  on public.reminders (purchase_id, reminder_type, warranty_end);

-- The in-app inbox. Only reminders that were actually delivered get a title;
-- rows recorded for milestones that were skipped over leave it null.
alter table public.reminders add column if not exists title text;
alter table public.reminders add column if not exists body text;
alter table public.reminders add column if not exists read_at timestamptz;

create index if not exists reminders_inbox_idx
  on public.reminders (user_id, created_at desc) where title is not null;

-- ------------------------------------------------------------------ claims --
-- Repair, replacement, refund and paid-service history for a purchase.
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  issue text not null check (length(trim(issue)) > 0),
  kind text not null default 'repair'
    check (kind in ('repair', 'replacement', 'refund', 'service')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved', 'rejected')),
  reference_number text,
  service_center text,
  opened_on date not null default current_date,
  resolved_on date,
  -- What the user paid, if anything; in the purchase's currency.
  cost numeric(12, 2) check (cost is null or cost >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists claims_purchase_idx on public.claims (purchase_id, opened_on desc);

-- -------------------------------------------------------------- categories --
-- Custom categories only; the built-in ones live in the app. Purchases store
-- the category name as text, so deleting one here never touches a purchase.
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create unique index if not exists categories_user_name_uidx
  on public.categories (user_id, lower(name));

-- ------------------------------------------------------------ receipt_scans --
-- One row per receipt read by the parse-receipt function, so it can cap how
-- many a user scans per day. Only the function (service role) touches it:
-- RLS is on and no policy grants anyone else access.
create table if not exists public.receipt_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists receipt_scans_user_created_idx
  on public.receipt_scans (user_id, created_at);

alter table public.receipt_scans enable row level security;

-- ------------------------------------------------------- device_push_tokens --
create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  -- An Expo push token identifies a device+install, not an account, so it's
  -- globally unique — see upsert_push_token() below for reassignment.
  token text not null unique,
  platform text not null default 'unknown',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists device_push_tokens_user_id_idx
  on public.device_push_tokens (user_id);

-- Registers/reassigns a push token to the calling user. A plain client-side
-- upsert can't do this under RLS when the token already belongs to a
-- different account (e.g. a shared device signed into a new account) since
-- the pre-image row's user_id isn't the caller's. This function always
-- writes auth.uid() as the owner, so it's safe to run as security definer.
create or replace function public.upsert_push_token(p_token text, p_platform text default 'unknown')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.device_push_tokens (user_id, token, platform)
  values (auth.uid(), p_token, p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = now();
end;
$$;

grant execute on function public.upsert_push_token(text, text) to authenticated;

-- -------------------------------------------------------------- updated_at --
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists purchases_touch_updated_at on public.purchases;
create trigger purchases_touch_updated_at
  before update on public.purchases
  for each row execute function public.touch_updated_at();

drop trigger if exists claims_touch_updated_at on public.claims;
create trigger claims_touch_updated_at
  before update on public.claims
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------- row level security
alter table public.profiles          enable row level security;
alter table public.purchases         enable row level security;
alter table public.receipts          enable row level security;
alter table public.reminders         enable row level security;
alter table public.device_push_tokens enable row level security;
alter table public.categories        enable row level security;
alter table public.claims            enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own purchases" on public.purchases;
create policy "own purchases" on public.purchases
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own receipts" on public.receipts;
create policy "own receipts" on public.receipts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own device push tokens" on public.device_push_tokens;
create policy "own device push tokens" on public.device_push_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own categories" on public.categories;
create policy "own categories" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own claims" on public.claims;
create policy "own claims" on public.claims
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Product photo: a path in the `receipts` bucket,
-- `<user_id>/<purchase_id>/photo-<n>.<ext>`, beside the purchase's receipts.
alter table public.purchases add column if not exists image_path text;

-- ----------------------------------------------------------------- storage --
-- Private bucket for receipt images and PDF invoices, product photos and
-- profile pictures. Everything sits under the owner's id, which is what the
-- policy below checks.
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

-- Objects are stored under `<user_id>/<purchase_id>/<file>` so ownership can be
-- checked from the path.
drop policy if exists "own receipt files" on storage.objects;
create policy "own receipt files" on storage.objects
  for all
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
