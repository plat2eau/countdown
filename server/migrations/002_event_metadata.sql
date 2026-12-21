begin;
alter table public.events
  add column if not exists timezone text not null default 'Asia/Kolkata',
  add column if not exists doors_open_at timestamptz,
  add column if not exists venue_address text,
  add column if not exists status text not null default 'draft' check (status in ('draft','published','completed','cancelled')),
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists brand_settings jsonb not null default '{}'::jsonb;
create index if not exists events_date_status_idx on public.events(event_date,status);
commit;
