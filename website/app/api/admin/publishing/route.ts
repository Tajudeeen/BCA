import {env} from 'cloudflare:workers';
import {and,eq} from 'drizzle-orm';
import {isAdmin,sameOrigin,log} from '@/lib/access';
import {getDb} from '@/db';
import {projectContent} from '@/db/schema';
import {getCollection} from '@/lib/content';
import {assetId,key,mediaPath,validate,type Collection} from '@/lib/showcase';

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(error:string,status=400)=>reply({error},status);
const conflict=()=>fail('Another session saved changes. Reload before editing again.',409);
export async function GET(req:Request){
 if(!await isAdmin())return fail('Owner access required.',403);
 const id=new URL(req.url).searchParams.get('asset');
 if(!id)return reply(await getCollection());
 if(!assetId.test(id))return fail('Unknown file.',404);
 const file=await env.BUCKET.get('showcase/'+id);
 if(!file)return fail('Missing file.',404);
 return new Response(file.body,{headers:{'Content-Type':file.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
function format(b:Uint8Array){
 const ascii=(i:number,n:number)=>String.fromCharCode(...b.slice(i,i+n));
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';
 if(ascii(0,8)==='\x89PNG\r\n\x1a\n')return 'png';
 if(ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP')return 'webp';
 if(ascii(4,4)==='ftyp'&&/^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(ascii(8,4)))return 'mp4';
}
export async function POST(req:Request){
 if(!sameOrigin(req)||!await isAdmin())return fail('Owner access required.',403);
 const url=new URL(req.url);
 const upload=url.searchParams.has('upload');
 const limit=upload?3145728:800000;
 if(Number(req.headers.get('content-length'))>limit)return fail('Request too large.',413);
 const bytes=new Uint8Array(await req.arrayBuffer());
 if(bytes.length>limit)return fail('Request too large.',413);
 const {revision,collection}=await getCollection();
 let next:Collection;
 let stored='';
 if(upload){
  if(Number(url.searchParams.get('revision'))!==revision)return conflict();
  const index=Number(url.searchParams.get('part')),count=Number(url.searchParams.get('count'));
  const token=index===0?crypto.randomUUID():url.searchParams.get('token')||'';
  if(!/^[a-f0-9-]{36}$/.test(token)||!Number.isInteger(index)||!Number.isInteger(count)||index<0||index>=count||count>8||!bytes.length)return fail('Invalid upload.');
  const prefix='showcase-parts/'+token+'/';
  if(index<count-1){
   await env.BUCKET.put(prefix+index,bytes);
   return reply({token});
  }
  const parts:ArrayBuffer[]=[];
  for(let i=0;i<index;i++){
   const part=await env.BUCKET.get(prefix+i);
   if(!part)return fail('Upload interrupted. Retry the file.');
   parts.push(await part.arrayBuffer());
  }
  const ext=format(parts.length?new Uint8Array(parts[0]):bytes);
  if(!ext||(ext!=='mp4'&&count>2))return fail('Use JPEG, PNG or WebP up to 6 MiB, or MP4 up to 24 MiB.');
  const duration=Number(url.searchParams.get('duration'));
  if(ext==='mp4'&&(!Number.isFinite(duration)||duration<=0))return fail('Check the video duration.');
  const id=crypto.randomUUID()+'.'+ext;
  stored='showcase/'+id;
  const mime=ext==='mp4'?'video/mp4':'image/'+(ext==='jpg'?'jpeg':ext);
  await env.BUCKET.put(stored,new Blob([...parts,bytes]),{httpMetadata:{contentType:mime}});
  if(index)await env.BUCKET.delete(parts.map((_,i)=>prefix+i));
  next={...collection,assets:[{url:mediaPath+id,name:(url.searchParams.get('name')||id).slice(0,120),duration:ext==='mp4'?duration:0},...collection.assets]};
 }else{
  try{
   const data=JSON.parse(new TextDecoder().decode(bytes));
   if(data.revision!==revision)return conflict();
   next=validate(data.collection,collection);
  }catch(e){return fail(e instanceof Error?e.message:'Invalid content.');}
 }
 const content=JSON.stringify(next),updatedAt=Math.max(Date.now(),revision+1);
 if(new TextEncoder().encode(content).length>750000){
  if(stored)await env.BUCKET.delete(stored);
  return fail('Collection is too large.',413);
 }
 const db=getDb();
 const rows=revision?await db.update(projectContent).set({content,updatedAt}).where(and(eq(projectContent.slug,key),eq(projectContent.updatedAt,revision))).returning({slug:projectContent.slug}):await db.insert(projectContent).values({slug:key,content,updatedAt}).onConflictDoNothing().returning({slug:projectContent.slug});
 if(!rows.length){
  if(stored)await env.BUCKET.delete(stored);
  return conflict();
 }
 await log(upload?'upload-showcase':'save-showcase',stored||key);
 return reply({revision:updatedAt,collection:next});
}
