create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date not null,
  venue text not null,
  capacity integer not null default 0 check (capacity >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  capacity integer not null default 0 check (capacity >= 0),
  price_minor integer not null default 0 check (price_minor >= 0),
  currency char(3) not null default 'INR',
  created_at timestamptz not null default now(),
  unique (event_id, name)
);

create table if not exists public.event_entitlements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table if not exists public.category_entitlements (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.ticket_categories(id) on delete cascade,
  entitlement_id uuid not null references public.event_entitlements(id) on delete restrict,
  name text not null,
  quantity integer not null default 1 check (quantity > 0),
  sort_order integer not null default 0,
  unique(category_id, entitlement_id)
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
  issued_at timestamptz not null default now()
);

create table if not exists public.entitlement_claims (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  entitlement_id uuid not null references public.category_entitlements(id) on delete restrict,
  quantity_claimed integer not null default 1 check (quantity_claimed > 0),
  claimed_by uuid,
  claimed_at timestamptz not null default now(),
  unique (ticket_id, entitlement_id)
);
