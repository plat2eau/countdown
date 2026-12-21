begin;

create table if not exists public.event_entitlements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id, name)
);

insert into public.event_entitlements(event_id,name)
select distinct c.event_id,ce.name
from public.category_entitlements ce
join public.ticket_categories c on c.id=ce.category_id
on conflict(event_id,name) do nothing;

alter table public.category_entitlements
  add column if not exists entitlement_id uuid references public.event_entitlements(id) on delete restrict;

update public.category_entitlements ce
set entitlement_id=ee.id
from public.ticket_categories c,public.event_entitlements ee
where c.id=ce.category_id and ee.event_id=c.event_id and ee.name=ce.name
  and ce.entitlement_id is null;

with ranked as (
  select id,category_id,entitlement_id,quantity,sort_order,
    first_value(id) over(partition by category_id,entitlement_id order by created_at,id) keep_id,
    sum(quantity) over(partition by category_id,entitlement_id) total_quantity,
    min(sort_order) over(partition by category_id,entitlement_id) first_sort_order,
    row_number() over(partition by category_id,entitlement_id order by created_at,id) rn
  from public.category_entitlements
  where entitlement_id is not null
)
update public.category_entitlements ce
set quantity=r.total_quantity,sort_order=r.first_sort_order
from ranked r where ce.id=r.keep_id and r.rn=1;

with ranked as (
  select id,row_number() over(partition by category_id,entitlement_id order by created_at,id) rn
  from public.category_entitlements where entitlement_id is not null
)
delete from public.category_entitlements ce using ranked r where ce.id=r.id and r.rn>1;

alter table public.category_entitlements alter column entitlement_id set not null;

create unique index if not exists category_entitlements_category_catalog_key
  on public.category_entitlements(category_id,entitlement_id);
create index if not exists event_entitlements_event_name_idx
  on public.event_entitlements(event_id,name);

alter table public.event_entitlements enable row level security;

commit;
