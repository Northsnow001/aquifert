-- AQ Zero. Supplier weekly prices stay in trade_quotes (kind = weekly).
-- This file does not copy those replies into another table.

alter table public.profiles
  add column if not exists aqz_subscription_status text not null default 'none',
  add column if not exists aqz_plan_interval text,
  add column if not exists aqz_subscribed_at timestamptz,
  add column if not exists aqz_current_period_end timestamptz,
  add column if not exists aqz_access_suspended boolean not null default false,
  add column if not exists aqz_suspended_reason text;

alter table public.profiles drop constraint if exists profiles_aqz_status_check;
alter table public.profiles
  add constraint profiles_aqz_status_check
  check (aqz_subscription_status in ('none', 'active', 'past_due', 'canceled', 'incomplete'));

create or replace function public.protect_profile_billing()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'authenticated'
    and (
      new.plan is distinct from old.plan
      or new.stripe_customer_id is distinct from old.stripe_customer_id
      or new.stripe_subscription_id is distinct from old.stripe_subscription_id
      or new.membership_tier is distinct from old.membership_tier
      or new.aqz_subscription_status is distinct from old.aqz_subscription_status
      or new.aqz_current_period_end is distinct from old.aqz_current_period_end
      or new.aqz_access_suspended is distinct from old.aqz_access_suspended
    )
  then
    raise exception 'Plan and billing are updated from Stripe';
  end if;
  return new;
end;
$$;

alter table public.trade_products
  add column if not exists slug text,
  add column if not exists category text,
  add column if not exists description text,
  add column if not exists aqz_visible boolean not null default false,
  add column if not exists active boolean not null default true,
  add column if not exists sort_order integer not null default 0,
  add column if not exists default_min_order_t numeric,
  add column if not exists n_pct numeric,
  add column if not exists p2o5_pct numeric,
  add column if not exists k2o_pct numeric,
  add column if not exists s_pct numeric,
  add column if not exists origins text[] not null default '{}',
  add column if not exists packing_options text[] not null default '{}';

create unique index if not exists trade_products_slug_key on public.trade_products (slug) where slug is not null and slug <> '';

alter table public.trade_quotes drop constraint if exists trade_quotes_status_check;
alter table public.trade_quotes
  add constraint trade_quotes_status_check
  check (status in ('incomplete', 'received', 'firm', 'general_rate', 'no_offer', 'superseded', 'rejected'));

alter table public.trade_quotes
  add column if not exists price_week_id uuid,
  add column if not exists product_id uuid references public.trade_products (id) on delete set null,
  add column if not exists min_qty_mt numeric,
  add column if not exists max_qty_mt numeric,
  add column if not exists parse_confidence numeric,
  add column if not exists unmatched boolean not null default false,
  add column if not exists reject_reason text,
  add column if not exists quote_version integer not null default 1,
  add column if not exists previous_quote_id uuid,
  add column if not exists is_late boolean not null default false,
  add column if not exists flags text[] not null default '{}',
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by text,
  add column if not exists entered_by text;

create table if not exists public.aqz_settings (
  id integer primary key default 1 check (id = 1),
  value jsonb not null default '{}'::jsonb,
  updated_by text,
  updated_at timestamptz not null default now()
);

insert into public.aqz_settings (id, value)
values (1, jsonb_build_object(
  'enabled', true,
  'currency', 'USD',
  'priceAlertPercent', 15,
  'timeZone', 'Europe/London',
  'requestTime', '09:00',
  'deadlineTime', '17:00',
  'publishTime', '08:00',
  'validTime', '17:00',
  'autoCreateWeek', true,
  'twoPersonPublish', false,
  'firmOfferReplyHours', 48,
  'updateDays', jsonb_build_array('Tuesday', 'Thursday'),
  'updateTime', '09:00',
  'updateReminderHours', 24,
  'firmOfferTerms', '',
  'planPriceLabel', '',
  'annualPriceLabel', ''
))
on conflict (id) do nothing;

create table if not exists public.aqz_price_weeks (
  id uuid primary key default gen_random_uuid(),
  iso_year integer not null,
  iso_week integer not null,
  status text not null default 'collecting'
    check (status in ('draft', 'collecting', 'reviewing', 'scheduled', 'published', 'expired')),
  request_at timestamptz,
  deadline_at timestamptz,
  publish_at timestamptz,
  valid_until timestamptz,
  requested_at timestamptz,
  published_at timestamptz,
  market_note text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (iso_year, iso_week)
);

alter table public.trade_quotes drop constraint if exists trade_quotes_price_week_fk;
alter table public.trade_quotes
  add constraint trade_quotes_price_week_fk
  foreign key (price_week_id) references public.aqz_price_weeks (id) on delete set null;

create index if not exists trade_quotes_weekly_week_idx
  on public.trade_quotes (price_week_id, status, received_at desc)
  where kind = 'weekly';

create table if not exists public.aqz_price_versions (
  id uuid primary key default gen_random_uuid(),
  price_week_id uuid not null references public.aqz_price_weeks (id) on delete cascade,
  version_no integer not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'scheduled', 'published', 'superseded')),
  scheduled_for timestamptz,
  published_at timestamptz,
  published_by text,
  approved_by text,
  reason text,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (price_week_id, version_no)
);

create table if not exists public.aqz_published_prices (
  id uuid primary key default gen_random_uuid(),
  price_version_id uuid not null references public.aqz_price_versions (id) on delete cascade,
  price_week_id uuid not null references public.aqz_price_weeks (id) on delete cascade,
  product_id uuid references public.trade_products (id) on delete set null,
  product_label text not null default '',
  basis text not null default '',
  location text not null default '',
  currency text not null default 'USD',
  source text not null default 'MANUAL' check (source in ('SUPPLIER', 'MANUAL')),
  source_quote_id uuid references public.trade_quotes (id) on delete set null,
  price_minor integer not null,
  min_order_t numeric,
  valid_until timestamptz,
  status text not null default 'LIVE' check (status in ('LIVE', 'NO_PRICE', 'UNPUBLISHED', 'SUPERSEDED', 'EXPIRED')),
  change_minor integer,
  change_pct numeric,
  manual_override_by text,
  manual_override_reason text,
  created_at timestamptz not null default now()
);

create index if not exists aqz_published_prices_week_idx
  on public.aqz_published_prices (price_week_id, product_id, status);

create table if not exists public.aqz_price_cost_lines (
  id uuid primary key default gen_random_uuid(),
  published_price_id uuid not null references public.aqz_published_prices (id) on delete cascade,
  kind text not null,
  label text not null default '',
  amount_minor integer not null default 0,
  currency text not null default 'USD',
  sort_order integer not null default 0
);

create table if not exists public.aqz_members (
  member_id text primary key,
  company_type text,
  country text,
  destinations text[] not null default '{}',
  preferred_bases text[] not null default '{}',
  packing text[] not null default '{}',
  currency text,
  buying_frequency text,
  buying_months text[] not null default '{}',
  interests text[] not null default '{}',
  alert_channels text[] not null default '{}',
  whatsapp_number text,
  weekly_reminder boolean not null default true,
  answers jsonb not null default '{}'::jsonb,
  onboarding_completed_at timestamptz,
  tour_seen_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.aqz_followed_products (
  id uuid primary key default gen_random_uuid(),
  member_id text not null,
  product_id uuid not null references public.trade_products (id) on delete cascade,
  default_quantity_t numeric,
  default_destination text,
  default_basis text,
  default_packing text,
  created_at timestamptz not null default now(),
  unique (member_id, product_id)
);

create index if not exists aqz_followed_member_idx on public.aqz_followed_products (member_id);

create table if not exists public.aqz_requests (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  member_id text not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'withdrawn', 'sent', 'offers', 'awarded', 'execution', 'shipped', 'completed', 'not_filled', 'cancelled')),
  consignee jsonb not null default '{}'::jsonb,
  notify_party jsonb not null default '{}'::jsonb,
  payment_terms text,
  documents_required text[] not null default '{}',
  special_requirements text,
  terms_accepted_at timestamptz,
  submitted_at timestamptz not null default now(),
  assigned_to text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.aqz_request_lines (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.aqz_requests (id) on delete cascade,
  published_price_id uuid references public.aqz_published_prices (id) on delete set null,
  product_id uuid references public.trade_products (id) on delete set null,
  product_label text not null default '',
  quantity_t numeric not null,
  destination text,
  packing text,
  delivery_window text,
  notes text,
  snapshot jsonb not null default '{}'::jsonb
);

create table if not exists public.aqz_dispatches (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.aqz_requests (id) on delete cascade,
  price_week_id uuid references public.aqz_price_weeks (id) on delete cascade,
  supplier_id uuid references public.trade_suppliers (id) on delete set null,
  channel text not null,
  recipient text,
  template_key text,
  body text,
  show_buyer boolean not null default false,
  sent_at timestamptz not null default now(),
  sent_by text,
  reply_by timestamptz,
  reminder_sent_at timestamptz
);

create table if not exists public.aqz_supplier_offers (
  id uuid primary key default gen_random_uuid(),
  request_line_id uuid references public.aqz_request_lines (id) on delete cascade,
  supplier_id uuid references public.trade_suppliers (id) on delete set null,
  price_minor integer,
  currency text,
  basis text,
  port text,
  qty_offered_t numeric,
  packing text,
  shipment_window text,
  payment_terms text,
  valid_until timestamptz,
  notes text,
  raw_message text,
  source text not null default 'EMAIL' check (source in ('EMAIL', 'MANUAL')),
  status text not null default 'needs_check' check (status in ('needs_check', 'valid', 'rejected', 'expired')),
  shortlisted boolean not null default false,
  received_at timestamptz not null default now()
);

create table if not exists public.aqz_trades (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  request_id uuid references public.aqz_requests (id) on delete set null,
  member_id text not null,
  supplier_id uuid references public.trade_suppliers (id) on delete set null,
  stage text not null default 'firm_offer',
  product_label text not null default '',
  quantity_t numeric,
  price_minor integer,
  currency text not null default 'USD',
  basis text,
  destination text,
  payment_terms text,
  owner_id text,
  completed_at timestamptz,
  completed_by text,
  completion_notes text,
  final_quantity_t numeric,
  final_price_minor integer,
  final_value_minor integer,
  reopen_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.aqz_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index if not exists aqz_audit_entity_idx on public.aqz_audit_log (entity_type, entity_id, created_at desc);

create table if not exists public.aqz_notification_log (
  id uuid primary key default gen_random_uuid(),
  member_id text,
  supplier_id uuid,
  channel text not null,
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'logged',
  provider_message_id text,
  sent_at timestamptz not null default now(),
  error text
);

create table if not exists public.aqz_webhook_events (
  id text primary key,
  received_at timestamptz not null default now()
);
