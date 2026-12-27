import {env} from 'cloudflare:workers';
import {getCollection} from '@/lib/content';
import {mediaPath,assetId,referenced} from '@/lib/showcase';

async function serve(req:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 if(!assetId.test(slug)||!referenced((await getCollection()).collection,mediaPath+slug))return new Response(null,{status:404});
 const key='showcase/'+slug;
 const info=await env.BUCKET.head(key);
 if(!info)return new Response(null,{status:404});
 const size=info.size;
 const h=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Type':info.httpMetadata?.contentType||'application/octet-stream'});
 let offset=0,end=size-1;
 const range=req.headers.get('range');
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  offset=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
  if(m[1]&&m[2])end=Math.min(end,Number(m[2]));
  if(offset>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  h.set('Content-Range','bytes '+offset+'-'+end+'/'+size);
 }
 const length=end-offset+1;
 h.set('Content-Length',String(length));
 const file=req.method==='HEAD'?null:await env.BUCKET.get(key,{range:{offset,length}});
 return new Response(file?.body||null,{headers:h,status:range?206:200});
}
export const GET=serve;
export const HEAD=serve;
