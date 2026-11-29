-- Stripe webhook idempotency and the billing audit the admin can read.
-- Service role only. Members cannot insert or select these rows.

create table if not exists public.billing_events (
  id text primary key,
  type text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.billing_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);

alter table public.billing_events enable row level security;
alter table public.billing_audit enable row level security;
