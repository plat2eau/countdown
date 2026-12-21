import { NextResponse } from 'next/server';
import { pool, query } from '../../../../../server/db.js';
import { createSupabaseServerClient } from '../../../../../lib/supabase/server';
export const dynamic='force-dynamic';
async function user(){const s=await createSupabaseServerClient();const {data:{user}}=await s.auth.getUser();return user}
export async function POST(request:Request,context:{params:Promise<{eventId:string}>}){
 const actor=await user();if(!actor)return NextResponse.json({error:'Unauthorized'},{status:401});
 const {eventId}=await context.params;const b=await request.json();
 const capacity=b.capacity===null||b.unlimited?null:Number(b.capacity);
 if(typeof b.name!=='string'||!b.name.trim()||(capacity!==null&&(!Number.isInteger(capacity)||capacity<0))||!Array.isArray(b.entitlements))return NextResponse.json({error:'Valid name, capacity and entitlements are required'},{status:400});
 const client=await pool.connect();
 try{
  await client.query('begin');
  let id=b.id;
  if(id){const r=await client.query('update public.ticket_categories set name=$3,capacity=$4,updated_at=now() where id=$1 and event_id=$2 returning id',[id,eventId,b.name.trim(),capacity]);if(!r.rows[0]){await client.query('rollback');return NextResponse.json({error:'Category not found'},{status:404});}}
  else {const r=await client.query('insert into public.ticket_categories(event_id,name,capacity) values($1,$2,$3) on conflict(event_id,name) do update set capacity=excluded.capacity,updated_at=now() returning id',[eventId,b.name.trim(),capacity]);id=r.rows[0].id;}
  const current=await client.query('select id,entitlement_id from public.category_entitlements where category_id=$1',[id]);
  const currentByCatalog=new Map((current.rows as {id:string;entitlement_id:string|null}[]).filter(x=>x.entitlement_id).map(x=>[x.entitlement_id!,x.id]));
  const currentIds=new Set((current.rows as {id:string}[]).map(x=>x.id));
  const keepIds=new Set<string>();
  for(let i=0;i<b.entitlements.length;i++){
   const x=b.entitlements[i];if(typeof x.catalogId!=='string'||!x.catalogId)continue;
   const catalog=await client.query('select name from public.event_entitlements where id=$1 and event_id=$2',[x.catalogId,eventId]);
   if(!catalog.rows[0])throw new Error('Entitlement not found for this event');
   const quantity=Math.max(1,+x.quantity||1);
   const mappingId=currentByCatalog.get(x.catalogId);
   if(mappingId){keepIds.add(mappingId);await client.query('update public.category_entitlements set name=$2,quantity=$3,sort_order=$4 where id=$1 and category_id=$5',[mappingId,catalog.rows[0].name,quantity,i,id]);}
   else {const inserted=await client.query('insert into public.category_entitlements(category_id,entitlement_id,name,quantity,sort_order) values($1,$2,$3,$4,$5) returning id',[id,x.catalogId,catalog.rows[0].name,quantity,i]);keepIds.add(inserted.rows[0].id);}
  }
  for(const existingId of currentIds)if(!keepIds.has(existingId))await client.query('delete from public.category_entitlements where id=$1 and category_id=$2',[existingId,id]);
  await client.query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id) values($1,$2,'category.saved','ticket_category',$3)",[eventId,actor.id,id]);
  const {rows}=await client.query('select c.id,c.name,c.capacity,coalesce(jsonb_agg(jsonb_build_object(\'id\',ce.id,\'catalogId\',ce.entitlement_id,\'name\',ce.name,\'quantity\',ce.quantity) order by ce.sort_order) filter(where ce.id is not null),\'[]\'::jsonb) entitlements from public.ticket_categories c left join public.category_entitlements ce on ce.category_id=c.id where c.id=$1 group by c.id',[id]);
  await client.query('commit');return NextResponse.json({category:rows[0]});
 }catch(error){
  await client.query('rollback').catch(()=>{});
  if((error as {code?:string}).code==='23505')return NextResponse.json({error:'Each entitlement can only be added once to a category'},{status:409});
  console.error('Category save failed:',error);return NextResponse.json({error:'Could not save category'},{status:503});
 }finally{client.release()}
}
export async function DELETE(request:Request,context:{params:Promise<{eventId:string}>}){
 const actor=await user();if(!actor)return NextResponse.json({error:'Unauthorized'},{status:401});const {eventId}=await context.params;const id=new URL(request.url).searchParams.get('id');if(!id)return NextResponse.json({error:'Category id required'},{status:400});
 try{const check=await query('select count(*)::int n from public.tickets where category_id=$1',[id]);if((check.rows[0] as any).n)return NextResponse.json({error:'Category has issued tickets and cannot be deleted'},{status:409});const r=await query('delete from public.ticket_categories where id=$1 and event_id=$2 returning id',[id,eventId]);if(!r.rows[0])return NextResponse.json({error:'Category not found'},{status:404});await query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id) values($1,$2,'category.deleted','ticket_category',$3)",[eventId,actor.id,id]);return NextResponse.json({ok:true});}catch{return NextResponse.json({error:'Could not delete category'},{status:503})}
}
