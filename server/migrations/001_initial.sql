begin;

create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date not null,
  venue text not null,
  capacity integer not null default 0 check (capacity >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  capacity integer not null default 0 check (capacity >= 0),
  price_minor integer not null default 0 check (price_minor >= 0),
  currency char(3) not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table if not exists public.category_entitlements (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.ticket_categories(id) on delete cascade,
  name text not null,
  quantity integer not null default 1 check (quantity > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  category_id uuid not null references public.ticket_categories(id) on delete restrict,
  ticket_code text not null unique,
  public_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  guest_name text not null,
  phone text not null,
  food_preference text check (food_preference in ('Vegetarian','Non-vegetarian','Eggetarian')),
  status text not null default 'issued' check (status in ('issued','checked_in','cancelled')),
  entitlement_snapshot jsonb not null default '[]'::jsonb,
  issued_by uuid references auth.users(id) on delete set null,
  issued_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(entitlement_snapshot) = 'array')
);

create table if not exists public.entitlement_claims (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  entitlement_snapshot_id text not null,
  entitlement_name text not null,
  quantity_claimed integer not null default 1 check (quantity_claimed > 0),
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz not null default now(),
  unique (ticket_id, entitlement_snapshot_id)
);

create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('owner','admin','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.event_admins (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.admin_profiles(user_id) on delete cascade,
  primary key (event_id, user_id)
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  event_id uuid references public.events(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tickets_event_issued_idx on public.tickets(event_id, issued_at desc);
create index if not exists tickets_category_idx on public.tickets(category_id);
create index if not exists tickets_phone_idx on public.tickets(event_id, phone);
create index if not exists entitlement_claims_ticket_idx on public.entitlement_claims(ticket_id);
create index if not exists audit_log_event_created_idx on public.audit_log(event_id, created_at desc);

alter table public.events enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.category_entitlements enable row level security;
alter table public.tickets enable row level security;
alter table public.entitlement_claims enable row level security;
alter table public.admin_profiles enable row level security;
alter table public.event_admins enable row level security;
alter table public.audit_log enable row level security;

-- The Next.js server uses the DATABASE_URL role for authorized operations.
-- No anon/authenticated policies are created here, so browser clients cannot
-- read or mutate these tables directly. Public passes are served via a narrow
-- server route that selects only guest-facing columns by public_token.

commit;
