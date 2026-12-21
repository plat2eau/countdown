import { NextResponse } from 'next/server';
import { query } from '../../../../../server/db.js';
import { createSupabaseServerClient } from '../../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
async function authorized() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}
export async function GET(_request: Request, context: { params: Promise<{ eventId: string }> }) {
  if (!await authorized()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { eventId } = await context.params;
    const { rows } = await query(`select t.ticket_code,t.public_token,t.guest_name,t.phone,t.food_preference,t.status,t.issued_at,t.entitlement_snapshot,
      c.id category_id,c.name category_name,coalesce((select jsonb_object_agg(x.entitlement_snapshot_id,true) from public.entitlement_claims x where x.ticket_id=t.id),'{}'::jsonb) claims
      from public.tickets t join public.ticket_categories c on c.id=t.category_id where t.event_id=$1 order by t.issued_at desc`,[eventId]);
    return NextResponse.json({tickets:rows});
  } catch { return NextResponse.json({error:'Database unavailable'},{status:503}); }
}
export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const user = await authorized();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { eventId } = await context.params;
  const body = await request.json();
  const { guest, phone, categoryId, food } = body;
  if (![guest,phone,categoryId].every(v=>typeof v==='string'&&v.trim())) return NextResponse.json({error:'Guest name, phone and category are required'},{status:400});
  try {
    const result = await query(`with category as (
      select id,name from public.ticket_categories where id=$2 and event_id=$1
    ), next_code as (
      select 'BH-' || upper(substr(encode(gen_random_bytes(4),'hex'),1,8)) code
    ), inserted as (
      insert into public.tickets(event_id,category_id,ticket_code,guest_name,phone,food_preference,entitlement_snapshot,issued_by)
      select $1,c.id,n.code,$3,$4,nullif($5,''),coalesce((select jsonb_agg(jsonb_build_object('id',ce.id::text,'name',ce.name,'quantity',ce.quantity) order by ce.sort_order) from public.category_entitlements ce where ce.category_id=c.id),'[]'::jsonb),$6
      from category c cross join next_code n returning ticket_code,public_token,guest_name,phone,food_preference,status,issued_at,entitlement_snapshot,category_id,event_id
    ) select * from inserted`,[eventId,categoryId,guest.trim(),phone.trim(),food||'',user.id]);
    if (!result.rows[0]) return NextResponse.json({error:'Category not found for this event'},{status:404});
    const t=result.rows[0] as Record<string, any>;
    await query(`insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id,details) values($1,$2,'ticket.issued','ticket',$3,jsonb_build_object('category_id',$4::text))`,[eventId,user.id,t.ticket_code,t.category_id]);
    return NextResponse.json({ticket:t},{status:201});
  } catch { return NextResponse.json({error:'Could not issue ticket'},{status:503}); }
}
export async function PATCH(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const user=await authorized();
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {eventId}=await context.params;const body=await request.json();
  if(typeof body.ticketCode!=='string')return NextResponse.json({error:'Ticket code required'},{status:400});
  try{
    if(typeof body.entitlementId==='string'){
      const t=await query('select id,entitlement_snapshot from public.tickets where event_id=$1 and ticket_code=$2',[eventId,body.ticketCode]);
      if(!t.rows[0])return NextResponse.json({error:'Ticket not found'},{status:404});const row=t.rows[0] as any;
      const item=(row.entitlement_snapshot as any[]).find(x=>x.id===body.entitlementId);if(!item)return NextResponse.json({error:'Entitlement not found'},{status:404});
      if(body.claimed){await query('insert into public.entitlement_claims(ticket_id,entitlement_snapshot_id,entitlement_name,quantity_claimed,claimed_by) values($1,$2,$3,$4,$5) on conflict(ticket_id,entitlement_snapshot_id) do update set quantity_claimed=excluded.quantity_claimed,claimed_by=excluded.claimed_by,claimed_at=now()',[row.id,item.id,item.name,item.quantity,user.id]);}
      else await query('delete from public.entitlement_claims where ticket_id=$1 and entitlement_snapshot_id=$2',[row.id,item.id]);
      await query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id,details) values($1,$2,$3,'ticket',$4,jsonb_build_object('entitlement_id',$5::text))",[eventId,user.id,body.claimed?'entitlement.claimed':'entitlement.unclaimed',body.ticketCode,item.id]);return NextResponse.json({ok:true});
    }
    if(!['checked_in','issued','cancelled'].includes(body.status))return NextResponse.json({error:'Invalid ticket update'},{status:400});
    const result=await query('update public.tickets set status=$3,updated_at=now() where event_id=$1 and ticket_code=$2 returning ticket_code,status',[eventId,body.ticketCode,body.status]);
    if(!result.rows[0])return NextResponse.json({error:'Ticket not found'},{status:404});
    await query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id) values($1,$2,$3,'ticket',$4)",[eventId,user.id,`ticket.${body.status}`,body.ticketCode]);
    return NextResponse.json({ticket:result.rows[0]});
  }catch{return NextResponse.json({error:'Could not update ticket'},{status:503})}
}
