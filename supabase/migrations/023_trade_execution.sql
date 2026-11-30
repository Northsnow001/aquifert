-- Trade execution records. Additive. desk_deals is unchanged.
-- Service role only, same as desk_deals. Safe to run more than once.

create table if not exists public.trade_stages (
  deal_id text primary key,
  stage text not null check (stage in ('close_trade', 'trade_execution')),
  accepted_at timestamptz,
  accepted_by text
);

create table if not exists public.trade_tracker_events (
  id text primary key,
  deal_id text not null,
  step integer not null check (step between 1 and 10),
  at timestamptz not null,
  note text,
  moved_by text,
  unique (deal_id, step)
);
create index if not exists trade_tracker_events_deal_idx on public.trade_tracker_events (deal_id, step);

create table if not exists public.trade_doc_visibility (
  id text primary key,
  deal_id text not null,
  doc_id text not null,
  visible boolean not null default false,
  changed_by text,
  changed_at timestamptz not null default now(),
  unique (deal_id, doc_id)
);
create index if not exists trade_doc_visibility_deal_idx on public.trade_doc_visibility (deal_id);

create table if not exists public.trade_certificates (
  id text primary key,
  deal_id text not null,
  cert_type text not null check (cert_type in ('COA', 'COO', 'TDS')),
  state text not null,
  original_path text,
  extracted jsonb,
  rules jsonb,
  copy_path text,
  approved_by text,
  approved_at timestamptz,
  unique (deal_id, cert_type)
);

create table if not exists public.trade_audit_events (
  id text primary key,
  deal_id text not null,
  stage text,
  area text,
  at timestamptz not null,
  channel text,
  actor text,
  what text not null,
  detail text
);
create index if not exists trade_audit_events_deal_idx on public.trade_audit_events (deal_id, at desc);

create table if not exists public.trade_summaries (
  id text primary key,
  deal_id text not null,
  version text not null check (version in ('interim', 'final')),
  generated_at timestamptz not null,
  storage_path text
);
create index if not exists trade_summaries_deal_idx on public.trade_summaries (deal_id, generated_at desc);

create table if not exists public.trade_doc_sends (
  id text primary key,
  deal_id text not null,
  recipient text not null check (recipient in ('buyer', 'supplier')),
  to_email text,
  subject text,
  body text,
  document_ids jsonb not null default '[]'::jsonb,
  mode text not null,
  scheduled_at timestamptz,
  status text not null,
  attempts integer not null default 0,
  last_error text,
  idempotency_key text unique
);
create index if not exists trade_doc_sends_due_idx on public.trade_doc_sends (status, scheduled_at);

alter table public.trade_stages enable row level security;
alter table public.trade_tracker_events enable row level security;
alter table public.trade_doc_visibility enable row level security;
alter table public.trade_certificates enable row level security;
alter table public.trade_audit_events enable row level security;
alter table public.trade_summaries enable row level security;
alter table public.trade_doc_sends enable row level security;

revoke all on public.trade_stages from anon, authenticated;
revoke all on public.trade_tracker_events from anon, authenticated;
revoke all on public.trade_doc_visibility from anon, authenticated;
revoke all on public.trade_certificates from anon, authenticated;
revoke all on public.trade_audit_events from anon, authenticated;
revoke all on public.trade_summaries from anon, authenticated;
revoke all on public.trade_doc_sends from anon, authenticated;
