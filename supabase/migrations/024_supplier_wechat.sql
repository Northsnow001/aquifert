-- Supplier product capabilities, WeChat conversation state, and an append-only audit.
-- Prompt 11 status (pending_approval, active, suspended, opted_out) is stored in
-- trade_suppliers.extras.match_status. trade_suppliers.status stays active, inactive, or dormant.
-- Safe to run more than once.

create table if not exists public.trade_supplier_capabilities (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.trade_suppliers (id) on delete cascade,
  product_id uuid not null references public.trade_products (id) on delete restrict,
  product_category text not null default '',
  capacity_quantity numeric,
  capacity_unit text not null default '',
  capacity_period text not null default '',
  min_order_quantity numeric,
  load_regions text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'removed', 'suspended')),
  source text not null check (source in ('onboarding', 'catalogue_chat', 'approver')),
  valid_from timestamptz,
  valid_to timestamptz,
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, product_id)
);
create index if not exists trade_supplier_capabilities_product_idx
  on public.trade_supplier_capabilities (product_id, status);

create table if not exists public.trade_wechat_conversations (
  wechat_openid text primary key,
  supplier_id uuid references public.trade_suppliers (id) on delete set null,
  workflow text not null check (workflow in ('onboarding', 'catalogue')),
  current_step text not null,
  partial_answers jsonb not null default '{}'::jsonb,
  message_ids text[] not null default '{}',
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.trade_supplier_audit (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor text not null default '',
  action text not null,
  entity text not null default '',
  before jsonb not null default '{}'::jsonb,
  after jsonb not null default '{}'::jsonb,
  source text not null default '',
  conversation_ref text,
  rfq_id uuid
);
create index if not exists trade_supplier_audit_entity_idx on public.trade_supplier_audit (entity, created_at desc);

alter table public.trade_supplier_capabilities enable row level security;
alter table public.trade_wechat_conversations enable row level security;
alter table public.trade_supplier_audit enable row level security;
revoke all on public.trade_supplier_capabilities from anon, authenticated;
revoke all on public.trade_wechat_conversations from anon, authenticated;
revoke all on public.trade_supplier_audit from anon, authenticated;

-- Exact catalogue name only. A free-text alias is not a capability.
insert into public.trade_supplier_capabilities (
  supplier_id, product_id, product_category, status, source, updated_by
)
select s.id, p.id, coalesce(p.extras->>'category', ''), 'active', 'approver', 'migration-024'
from public.trade_suppliers s
cross join lateral regexp_split_to_table(coalesce(s.products_supplied, ''), '\s*[,;/]\s*') as token
join public.trade_products p on lower(p.name) = lower(btrim(token))
where s.status = 'active'
  and btrim(token) <> ''
on conflict (supplier_id, product_id) do nothing;
