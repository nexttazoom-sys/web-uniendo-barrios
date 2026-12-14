import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { tables, contactSchema, type ContentRecord, type PublicContent } from './community';

export const getPublicContent=createServerFn({method:'GET'}).handler(async()=>{
 const {publicClient}=await import('./community.server'); const db=publicClient(); const result={} as PublicContent;
 for(const table of tables){const {data,error}=await db.from(table).select('*').order('sort_order').order('publish_at',{ascending:false}).limit(100);if(error)throw new Error('No pudimos cargar los contenidos.');result[table]=data as ContentRecord[];}
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 for(const table of tables)for(const row of result[table]){
  if(row.image && !row.image.startsWith('/__l5e/')){const {data}=await supabaseAdmin.storage.from('community-media').createSignedUrl(row.image,3600); row.image=data?.signedUrl??'';}
  if(row.gallery) row.gallery=await Promise.all(row.gallery.map(async path=>{const {data}=await supabaseAdmin.storage.from('community-media').createSignedUrl(path,3600);return data?.signedUrl??'';}));
 }
 return result;
});
export const submitContact=createServerFn({method:'POST'}).inputValidator(contactSchema).handler(async({data})=>{
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {trap,...fields}=data; const id=crypto.randomUUID();const {error}=await supabaseAdmin.from('contact_submissions').insert({id,...fields}); if(error) return {ok:false};
 if(!trap){const {notifyOwner}=await import('@lovable.dev/email-js');await notifyOwner({subject:'Nuevo mensaje · Uniendo Barrios',text:`Nombre: ${fields.name}\nCorreo: ${fields.email}\nMotivo: ${fields.reason}\n\n${fields.message}`,replyTo:fields.email},{apiKey:process.env['LOVABLE_API_KEY'],idempotencyKey:`contact-${id}`});}
 return {ok:true};
});
export const adminLogin=createServerFn({method:'POST'}).inputValidator(z.object({username:z.string().trim().min(1).max(100),password:z.string().min(1).max(200)})).handler(async({data})=>{
 const failure={ok:false as const,message:'No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.'};
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server'); const {publicClient}=await import('./community.server');
 let {data:profile}=await supabaseAdmin.from('profiles').select('id').eq('username',data.username).maybeSingle();
 if(!profile && process.env['ADMIN_USERNAME']===data.username && process.env['ADMIN_PASSWORD']){
 const supplied=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.password)); const expected=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(process.env['ADMIN_PASSWORD'])); const a=new Uint8Array(supplied),b=new Uint8Array(expected);let diff=0;for(let i=0;i<a.length;i++)diff|=(a[i]??0)^(b[i]??0);if(diff!==0)return failure;
 const email=`${data.username.toLowerCase().replace(/[^a-z0-9_]/g,'')}@admin.uniendobarrios.cl`;
 const {data:created,error}=await supabaseAdmin.auth.admin.createUser({email,password:process.env['ADMIN_PASSWORD'],email_confirm:true});if(error||!created.user)return failure;
 const id=created.user.id; const p=await supabaseAdmin.from('profiles').insert({id,username:data.username});const r=await supabaseAdmin.from('user_roles').insert({user_id:id,role:'admin'});if(p.error||r.error)return failure;profile={id};
 }
 if(!profile)return failure;
 const {data:user}=await supabaseAdmin.auth.admin.getUserById(profile.id);if(!user.user?.email)return failure;
 const {data:auth,error}=await publicClient().auth.signInWithPassword({email:user.user.email,password:data.password});if(error||!auth.session)return failure;
 const {data:role}=await supabaseAdmin.from('user_roles').select('id').eq('user_id',profile.id).eq('role','admin').maybeSingle();if(!role)return failure;
 return {ok:true as const,access_token:auth.session.access_token,refresh_token:auth.session.refresh_token};
});
export const getAdminContent=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:allowed}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(!allowed)throw new Error('Acceso restringido.');
 const result={} as PublicContent;for(const table of tables){const {data,error}=await context.supabase.from(table).select('*').order('sort_order').limit(100);if(error)throw new Error('No pudimos cargar el panel.');result[table]=data as ContentRecord[];}
 const {data:messages}=await context.supabase.from('contact_submissions').select('*').order('created_at',{ascending:false}).limit(100);return {content:result,messages:messages??[]};
});
const imagePath=z.string().max(2000).refine(v=>!v || v.startsWith('/__l5e/assets-v1/') || /^[a-zA-Z0-9_./-]+$/.test(v));
export const recordSchema=z.object({title:z.string().trim().min(2).max(200),body:z.string().max(50000).optional(),label:z.string().max(100).optional(),link:z.string().max(2000).refine(v=>v.startsWith('/')&&!v.startsWith('//')).optional(),emoji:z.string().max(20).optional(),image:imagePath.default(''),gallery:z.array(imagePath).max(10).optional(),slug:z.string().regex(/^[a-z0-9-]+$/).optional(),category:z.string().max(100).optional(),event_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),event_time:z.string().max(20).optional(),location:z.string().max(300).optional(),sponsors:z.string().max(1000).optional(),youtube_url:z.string().max(2000).optional(),active:z.boolean().optional(),starts_at:z.iso.datetime({offset:true}).nullable().optional(),ends_at:z.iso.datetime({offset:true}).nullable().optional(),sort_order:z.number().int().min(0).max(9999).default(0),status:z.enum(['draft','published']),publish_at:z.iso.datetime({offset:true})});
export const saveContent=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({table:z.enum(tables),id:z.uuid().optional(),record:recordSchema})).handler(async({context,data})=>{
 const {data:allowed}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(!allowed)throw new Error('Acceso restringido.');
 const fields: Record<string,string[]>={banners:['title','body','label','link','emoji','image','sort_order','active','starts_at','ends_at','status','publish_at'],events:['title','slug','body','category','event_date','event_time','location','image','gallery','sponsors','sort_order','status','publish_at'],news:['title','slug','body','category','image','gallery','youtube_url','sort_order','status','publish_at'],videos:['title','body','youtube_url','image','sort_order','status','publish_at'],collaborators:['title','category','image','sort_order','status','publish_at']};
 const row=Object.fromEntries(Object.entries(data.record).filter(([key])=>fields[data.table]?.includes(key)));
 if(data.table==='events'&&(!data.record.event_date||!data.record.slug))throw new Error('Completa la fecha y el enlace.');if(data.table==='news'&&!data.record.slug)throw new Error('Completa el enlace.');
 const result=data.id? await context.supabase.from(data.table).update(row as never).eq('id',data.id):await context.supabase.from(data.table).insert(row as never);if(result.error)throw new Error('No pudimos guardar. Revisa los campos y el enlace único.');return {ok:true};
});
export const deleteContent=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({table:z.enum([...tables,'contact_submissions']),id:z.uuid()})).handler(async({context,data})=>{const {data:allowed}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(!allowed)throw new Error('Acceso restringido.');const {error}=await context.supabase.from(data.table).delete().eq('id',data.id);if(error)throw new Error('No pudimos eliminar.');return {ok:true};});
