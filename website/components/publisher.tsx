'use client';
import {useEffect,useState} from 'react';
import {mediaPath,person,type Asset,type Collection,type Entry,type Person,type State} from '@/lib/showcase';
import {projects,statuses} from '@/lib/projects';
import {People} from './people';

const api='/api/admin/publishing';
const preview=(url:string)=>url.startsWith(mediaPath)?api+'?asset='+url.slice(mediaPath.length):url;
async function request(path='',body?:BodyInit){
 const r=await fetch(api+path,{method:body?'POST':'GET',body,cache:'no-store'});
 const result=await r.json();
 if(!r.ok)throw Error(result.error||'Request failed.');
 return result;
}
async function duration(file:File){
 const video=document.createElement('video');
 video.preload='metadata';
 video.src=URL.createObjectURL(file);
 try{return await new Promise<number>((resolve,reject)=>{
  video.onloadedmetadata=()=>resolve(video.duration);
  video.onerror=()=>reject(Error('Choose a playable MP4.'));
 });}finally{URL.revokeObjectURL(video.src);}
}
function move<T,>(list:T[],i:number,to:number){
 const copy=[...list];
 copy.splice(to,0,...copy.splice(i,1));
 return copy;
}
export function Publisher({tab}:{tab:'people'|'projects'|'media'}){
 const [data,setData]=useState<Collection>();
 const [revision,setRevision]=useState(0);
 const [index,select]=useState(0);
 const [busy,setBusy]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [message,say]=useState('Loading…');
 const [show,toggle]=useState(false);
 useEffect(()=>{let active=true;request().then(r=>{
  if(active){setData(r.collection);setRevision(r.revision);say('');}
 }).catch(()=>say('Unable to load Studio Desk. Check your sign-in and the publishing service.'));
 return ()=>{active=false;};},[]);
 useEffect(()=>{
  if(!dirty&&!busy)return;
  function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[busy,dirty]);
 if(!data)return <p role="status">{message}</p>;
 const c=data;
 const team=tab==='people';
 const p=team?c.people[index]:undefined;
 const item=tab==='projects'?c.items[index]:undefined;
 const current=p||item;
 const list=team?c.people:c.items;
 const original=projects.find(b=>b.slug===item?.slug);
 function change(next:Collection){
  setData(next);setDirty(true);say('Unsaved changes');
 }
 function patch(fields:Partial<Entry>|Partial<Person>){
  if(p)change({...c,people:c.people.map((v,i)=>i===index?{...v,...fields}:v)});
  if(item)change({...c,items:c.items.map((v,i)=>i===index?{...v,...fields}:v)});
 }
 function add(){
  select(list.length);toggle(false);
  if(team)change({...c,people:[...c.people,person(crypto.randomUUID())]});
  else change({...c,items:[...c.items,{name:'',slug:'',category:'',status:statuses[0],summary:'',description:[],images:[],state:'draft',featured:false}]});
 }
 async function save(next=c){
  setBusy(true);say('Saving…');
  try{
   const r=await request('',JSON.stringify({revision,collection:next}));
   setRevision(r.revision);setData(r.collection);setDirty(false);say('Saved. Published entries are visible on the website.');
   if(next!==c){select(0);toggle(false);}
  }catch(e){say((e as Error).message);}finally{setBusy(false);}
 }
 async function upload(files:File[]){
  setBusy(true);
  let rev=revision;
  try{
   for(const file of files){
    const film=file.type==='video/mp4';
    const size=3*1024*1024,count=Math.ceil(file.size/size);
    if(!count||count>(film?8:2))throw Error('Choose an image up to 6 MiB or MP4 up to 24 MiB.');
    const params=new URLSearchParams({name:file.name,revision:String(rev),count:String(count),duration:film?String(await duration(file)):'0'});
    for(let i=0;i<count;i++){
     say('Uploading '+file.name+' · '+(i+1)+' / '+count);
     params.set('part',String(i));
     const r=await request('?upload=1&'+params,file.slice(i*size,(i+1)*size));
     if(r.token)params.set('token',r.token);
     else{
      rev=r.revision;setRevision(rev);
      setData(old=>old&&({...old,assets:r.collection.assets}));
     }
    }
   }
   say('Uploaded. Select the media below to use it.');
  }catch(e){say((e as Error).message);}finally{setBusy(false);}
 }
 function choose(a:Asset){
  if(p)patch({portrait:a.url});
  if(item){
   if(a.duration)patch({film:{src:a.url,poster:item.images[0],label:'Concept film',description:'',durationSeconds:a.duration}});
   else if(!item.images.includes(a.url))patch({images:[...item.images,a.url]});
  }
 }
 function field(label:string,key:'name'|'role'|'bio'|'experience'|'vision'|'linkedin'|'summary'|'category',value:string,multi=false){
  const props={value,maxLength:key==='name'?100:key==='linkedin'?300:key==='summary'?2000:multi?4000:150,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>patch({[key]:e.target.value})};
  return <label>{label}{multi?<textarea {...props} rows={4}/>:<input {...props}/>}</label>;
 }
 const library=<section className="pub-library"><h3>{tab==='media'?'Studio uploads':p?'Choose a portrait':'Add gallery images or choose a film'}</h3>
 <label>Upload files<input type="file" multiple accept={'image/jpeg,image/png,image/webp'+(p?'':',video/mp4')} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)void upload(files);}}/></label>
 <small>JPEG, PNG or WebP up to 6 MiB{!p?' · MP4 up to 24 MiB':''}. Uploads stay in the library when detached.</small>
 <div className="pub-grid">{c.assets.filter(a=>!p||!a.duration).map(a=><div key={a.url}>
 {a.duration?<video src={preview(a.url)} preload="none" controls/>:<img src={preview(a.url)} alt={a.name} loading="lazy"/>}
 <small>{a.name}</small>{current&&<button onClick={()=>choose(a)}>{a.duration?'Use film':p?'Use portrait':'Add image'}</button>}</div>)}</div></section>;
 return <div className="publisher"><header><div><p className="eyebrow">Studio Desk / Publishing</p><h1>{team?'Founder & team':tab==='media'?'Media library':'Portfolio'}</h1></div>
 {tab!=='media'&&<button disabled={busy} onClick={add}>{team?'+ Add team member':'+ New project'}</button>}</header>
 <div className="pub-actions"><span role="status">{message}</span>{current&&<><button onClick={()=>toggle(!show)}>{show?'Edit':'Preview'}</button>
 <button className="pub-save" disabled={busy||!dirty} onClick={()=>void save()}>Save changes</button></>}</div>
 <fieldset disabled={busy}>
 {tab==='media'?library:<div className="pub-layout"><aside>{list.map((v,i)=><button key={i} aria-pressed={index===i} onClick={()=>{select(i);toggle(false);}}>{v.name||'Untitled'}<small>{v.state}</small></button>)}</aside>
 {current&&<section className="pub-form">
 {show?<div>{p?<People people={[{...p,portrait:preview(p.portrait)}]}/>:item&&<><h2>{item.name}</h2><strong>{item.category} · {item.status}</strong><p>{item.summary}</p>
 {item.images.map(i=><img key={i} src={preview(i)} alt={item.name}/>)}{item.film&&<video src={preview(item.film.src)} controls/>}{item.description?.map((d,i)=><p key={i}>{d}</p>)}</>}</div>:<>
 <label>Visibility<select value={current.state} onChange={e=>patch({state:e.target.value as State})}><option value="draft">Draft · hidden</option><option value="published">Published</option><option value="archived">Archived · hidden</option></select></label>
 {field('Name','name',current.name)}
 {p&&<>{field('Role','role',p.role)}{field('Biography','bio',p.bio,true)}
 {p.id==='founder'?<>{field('Experience and accomplishments','experience',p.experience,true)}{field('Vision for African mobility','vision',p.vision,true)}</>:<div>
 {index>1&&<button onClick={()=>{change({...c,people:move(c.people,index,index-1)});select(index-1);}}>Move up</button>}
 {index<c.people.length-1&&<button onClick={()=>{change({...c,people:move(c.people,index,index+1)});select(index+1);}}>Move down</button>}</div>}
 {field('LinkedIn profile URL','linkedin',p.linkedin)}
 {p.portrait&&<div><img className="pub-portrait" src={preview(p.portrait)} alt={p.name}/><button onClick={()=>patch({portrait:''})}>Remove portrait</button></div>}</>}
 {item&&<><label>Project URL · /projects/<input disabled={!!original} value={item.slug} placeholder="e.g. urban-ev" onChange={e=>patch({slug:e.target.value.toLowerCase()})}/></label>
 {field('Category','category',item.category)}
 <label>Development phase<select value={item.status} onChange={e=>patch({status:e.target.value})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
 {field('Summary','summary',item.summary,true)}
 <label>Description · one paragraph per line<textarea rows={6} value={item.description?.join('\n')||''} onChange={e=>patch({description:e.target.value.split('\n')})}/></label>
 <label><input type="checkbox" checked={item.featured} onChange={e=>patch({featured:e.target.checked})}/> Feature at the top of Projects</label>
 <h3>Gallery · first image is the cover</h3>
 <div className="pub-grid">{item.images.map((img,i)=><div key={img}><img src={preview(img)} alt={'Render '+(i+1)}/>
 {i>0&&<><button onClick={()=>patch({images:move(item.images,i,0)})}>Set cover</button><button onClick={()=>patch({images:move(item.images,i,i-1)})}>Move earlier</button></>}
 <button onClick={()=>patch({images:item.images.filter(v=>v!==img)})}>Remove</button></div>)}</div>
 {original?.images.filter(v=>!item.images.includes(v)).map(v=><button key={v} onClick={()=>patch({images:[...item.images,v]})}>Restore {v.split('/').pop()}</button>)}
 {item.film&&<button onClick={()=>patch({film:undefined})}>Remove film · {item.film.label}</button>}
 {original?.film&&item.film?.src!==original.film.src&&<button onClick={()=>patch({film:original.film})}>Restore original film</button>}</>}
 {library}
 {p?.id!=='founder'&&<button className="pub-delete" onClick={()=>{
 if(confirm('Delete this entry and save all pending edits? Media will remain in the library.'))void save(team?{...c,people:c.people.filter((_,i)=>i!==index)}:{...c,items:c.items.filter((_,i)=>i!==index)});
 }}>Delete {team?'team member':'project'}</button>}
 </>}
 </section>}</div>}
 </fieldset></div>;
}
