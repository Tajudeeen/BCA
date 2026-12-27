import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
const load=async(file,bindings={})=>{
 globalThis.__showcaseFixture=bindings;
 const body=readFileSync(file,'utf8').replace(/^import .*;\n/gm,'');
 return import('data:text/javascript;base64,'+Buffer.from('const {'+Object.keys(bindings).join(',')+'}=globalThis.__showcaseFixture;\n'+stripTypeScriptTypes(body)).toString('base64'));
};
const base=await load('lib/projects.ts');
const model=await load('lib/showcase.ts',base);
const {readCollection,validate,visible,person,referenced}=model;
const {collection:c}=readCollection([{slug:'irin',content:'{"name":"Existing override"}',updatedAt:123}]);
assert.equal(c.items.find(p=>p.slug==='irin').name,'Existing override');
assert.equal(visible(c).people.length,0);
assert.equal(visible(c).projects.length,5);
const portrait='/api/showcase/12345678-1234-1234-1234-123456789012.jpg';
c.assets.push({url:portrait,name:'Headshot',duration:0});
c.people.push({...person('designer'),name:'Fixture',role:'Designer',portrait});
assert.equal(referenced(c,portrait),false);
c.people[1].state='published';
const safe=validate(c,c);
assert.equal(referenced(safe,portrait),true);
assert.equal(visible(safe).people[0].name,'Fixture');
assert.ok(!JSON.stringify(visible(safe)).includes('Headshot'));
assert.throws(()=>validate({...c,people:[{...c.people[0],linkedin:'javascript:alert(1)'}]},c));
assert.throws(()=>validate({...c,people:[{...c.people[0],portrait:'/private/example'}]},c));
const draft={...c.items[0],slug:'new-study',images:[],film:undefined,state:'draft'};
const expanded=validate({...c,items:[...c.items,draft]},c);
assert.equal(visible(expanded).projects.length,5);
draft.state='published';
assert.throws(()=>validate({...c,items:[draft]},c));
draft.images=[portrait];draft.featured=true;
assert.equal(visible(validate({...c,items:[...c.items,draft]},c)).projects[0].slug,draft.slug);
const deleted=validate({...c,items:[]},c);
assert.throws(()=>validate(c,deleted),/retired/);
const env={BUCKET:{head:async()=>({size:10}),get:async()=>({body:'abc'})}};
const getCollection=async()=>({collection:safe,revision:2});
const media=await load('app/api/showcase/[slug]/route.ts',{...model,getCollection,env});
const request=new Request('https://studio.test'+portrait,{headers:{range:'bytes=0-2'}});
const params=Promise.resolve({slug:portrait.split('/').pop()});
const res=await media.GET(request,{params});
assert.equal(res.status,206);
assert.equal(res.headers.get('content-range'),'bytes 0-2/10');
safe.people[1].state='archived';
assert.equal((await media.GET(request,{params})).status,404);
let admin=false;
const api=await load('app/api/admin/publishing/route.ts',{...model,getCollection,env,isAdmin:async()=>admin,sameOrigin:()=>true});
assert.equal((await api.GET(request)).status,403);
assert.equal((await api.POST(request)).status,403);
admin=true;
assert.equal((await api.POST(new Request(request.url,{method:'POST',body:'{"revision":1}'}))).status,409);
console.log('PASS legacy portfolio, profile visibility, links, media access, byte ranges, project publication, retired URLs, owner guard and revision conflicts');
const storage=new Map();
const bucket={
 put:async(k,v)=>storage.set(k,v),
 get:async k=>({arrayBuffer:async()=>storage.get(k).buffer}),
 delete:async keys=>[keys].flat().forEach(k=>storage.delete(k))
};
let record;
const db={insert:()=>({values:v=>({onConflictDoNothing:()=>({returning:async()=>[record=v]})})})};
const publishing=await load('app/api/admin/publishing/route.ts',{
 ...model,env:{BUCKET:bucket},isAdmin:async()=>true,sameOrigin:()=>true,log:async()=>{},
 getCollection:async()=>readCollection(record?[record]:[]),getDb:()=>db,projectContent:{slug:'slug'}
});
const send=(params,bytes)=>publishing.POST(new Request('https://studio.test/api/admin/publishing?upload=1&revision=0&'+params,{method:'POST',body:new Uint8Array(bytes)}));
assert.equal((await send('part=0&count=1',[1,2,3])).status,400);
const {token}=await (await send('part=0&count=2',[0,0,0,20,...Buffer.from('ftypisom')])).json();
const uploaded=await (await send('part=1&count=2&duration=4&token='+token,[1,2,3])).json();
assert.equal(uploaded.collection.assets.length,1);
assert.equal(storage.size,1);
assert.equal([...storage.values()][0].size,15);
assert.equal(visible(uploaded.collection).people.length,0);
assert.equal(referenced(uploaded.collection,uploaded.collection.assets[0].url),false);
console.log('PASS invalid media rejection, split upload assembly, staging cleanup and unpublished library asset');
