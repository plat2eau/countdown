import { query } from './db.js';

export async function getPublicPass(token) {
  const result = await query(
    `select ticket.ticket_code, ticket.guest_name, ticket.food_preference, ticket.status,
            coalesce((select jsonb_agg(item.value || jsonb_build_object('claimed',exists(select 1 from public.entitlement_claims ec where ec.ticket_id=ticket.id and ec.entitlement_snapshot_id=item.value->>'id'))) from jsonb_array_elements(ticket.entitlement_snapshot) item(value)),'[]'::jsonb) entitlement_snapshot,
            event.name as event_name, to_char(event.event_date,'YYYY-MM-DD') as event_date,
            event.venue, category.name as category_name
       from public.tickets ticket join public.events event on event.id = ticket.event_id
       join public.ticket_categories category on category.id=ticket.category_id
      where ticket.public_token = $1 and ticket.status <> 'cancelled' limit 1`,
    [token],
  );
  return result.rows[0] ?? null;
}
