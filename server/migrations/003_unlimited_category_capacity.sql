begin;

alter table public.ticket_categories
  alter column capacity drop not null;

comment on column public.ticket_categories.capacity is
  'Optional category-specific limit. NULL means unlimited; tickets still count toward events.capacity.';

commit;
