import { NextResponse } from 'next/server';
import { query } from '../../../server/db.js';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const result = await query(
      `select e.id,e.name,e.event_date,e.venue,e.capacity,e.timezone,e.doors_open_at,e.venue_address,e.status,e.metadata,e.brand_settings,
        coalesce((select jsonb_agg(jsonb_build_object('id',ee.id,'name',ee.name) order by ee.name) from public.event_entitlements ee where ee.event_id=e.id),'[]'::jsonb) entitlements,
        coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'capacity',c.capacity,'entitlements',c.entitlements) order by c.name) filter(where c.id is not null),'[]'::jsonb) categories
       from public.events e left join lateral (
         select tc.id,tc.name,tc.capacity,coalesce(jsonb_agg(jsonb_build_object('id',ce.id,'catalogId',ce.entitlement_id,'name',ce.name,'quantity',ce.quantity) order by ce.sort_order) filter(where ce.id is not null),'[]'::jsonb) entitlements
         from public.ticket_categories tc left join public.category_entitlements ce on ce.category_id=tc.id where tc.event_id=e.id group by tc.id
       ) c on true group by e.id order by e.event_date`);
    return NextResponse.json({ events: result.rows });
  } catch {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
}
