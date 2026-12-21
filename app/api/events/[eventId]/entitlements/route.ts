import { NextResponse } from 'next/server';
import { query } from '../../../../../server/db.js';
import { createSupabaseServerClient } from '../../../../../lib/supabase/server';

export const dynamic='force-dynamic';
async function actor(){const s=await createSupabaseServerClient();const {data:{user}}=await s.auth.getUser();return user}

export async function POST(request:Request,context:{params:Promise<{eventId:string}>}){
 const user=await actor();if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
 const {eventId}=await context.params;const body=await request.json();
 if(typeof body.name!=='string'||!body.name.trim()||body.name.trim().length>60)return NextResponse.json({error:'Enter an entitlement name up to 60 characters'},{status:400});
 try{
  const result=body.id
   ? await query('update public.event_entitlements set name=$3,updated_at=now() where id=$1 and event_id=$2 returning id,name',[body.id,eventId,body.name.trim()])
   : await query('insert into public.event_entitlements(event_id,name) values($1,$2) returning id,name',[eventId,body.name.trim()]);
  const entitlement=result.rows[0] as unknown as {id:string;name:string}|undefined;
  if(!entitlement)return NextResponse.json({error:'Entitlement not found'},{status:404});
  if(body.id)await query('update public.category_entitlements set name=$2 where entitlement_id=$1',[body.id,body.name.trim()]);
  await query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id) values($1,$2,'entitlement.saved','event_entitlement',$3)",[eventId,user.id,entitlement.id]);
  return NextResponse.json({entitlement});
 }catch(error){if((error as {code?:string}).code==='23505')return NextResponse.json({error:'An entitlement with this name already exists for the event'},{status:409});console.error('Entitlement save failed:',error);return NextResponse.json({error:'Could not save entitlement'},{status:503})}
}

export async function DELETE(request:Request,context:{params:Promise<{eventId:string}>}){
 const user=await actor();if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
 const {eventId}=await context.params;const id=new URL(request.url).searchParams.get('id');if(!id)return NextResponse.json({error:'Entitlement id required'},{status:400});
 try{
  const used=await query('select count(*)::int count from public.category_entitlements ce join public.ticket_categories c on c.id=ce.category_id where ce.entitlement_id=$1 and c.event_id=$2',[id,eventId]);
  if((used.rows[0] as unknown as {count:number}).count)return NextResponse.json({error:'Remove this entitlement from its ticket categories before deleting it'},{status:409});
  const result=await query('delete from public.event_entitlements where id=$1 and event_id=$2 returning id',[id,eventId]);
  if(!result.rows[0])return NextResponse.json({error:'Entitlement not found'},{status:404});
  await query("insert into public.audit_log(event_id,actor_id,action,entity_type,entity_id) values($1,$2,'entitlement.deleted','event_entitlement',$3)",[eventId,user.id,id]);
  return NextResponse.json({ok:true});
 }catch(error){console.error('Entitlement delete failed:',error);return NextResponse.json({error:'Could not delete entitlement'},{status:503})}
}
