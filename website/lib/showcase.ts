import {projects,statuses,type Project} from './projects';

export type State='draft'|'published'|'archived';
export type Person={id:string;name:string;role:string;bio:string;experience:string;vision:string;linkedin:string;portrait:string;state:State};
export type Entry=Project & {state:State;featured:boolean};
export type Asset={url:string;name:string;duration:number};
export type Collection={people:Person[];items:Entry[];assets:Asset[];retired?:string[]};
export const key='@showcase';
export const mediaPath='/api/showcase/';
export const assetId=/^[a-f0-9-]{36}\.(png|jpg|webp|mp4)$/;
export function person(id:string):Person{
 return {id,name:id==='founder'?'Bonire Kayode Yusuf':'',role:id==='founder'?'Founder and Lead Designer':'',bio:'',experience:'',vision:'',linkedin:'',portrait:'',state:'draft'};
}
export function readCollection(rows:{slug:string;content:string;updatedAt:number}[]):{revision:number;collection:Collection}{
 const row=rows.find(r=>r.slug===key);
 if(row)return {revision:row.updatedAt,collection:JSON.parse(row.content)};
 const items=projects.map(p=>{
  const edit=rows.find(r=>r.slug===p.slug);
  return {...p,...(edit?JSON.parse(edit.content):{}),slug:p.slug,state:'published',featured:false};
 });
 return {revision:0,collection:{people:[person('founder')],items,assets:[]}};
}
export function visible(c:Collection){
 const people=c.people.filter(p=>p.state==='published');
 const items=c.items.filter(p=>p.state==='published').sort((a,b)=>Number(b.featured)-Number(a.featured));
 return {people,projects:items};
}
export function referenced(c:Collection,url:string){
 const pub=visible(c);
 return pub.people.some(p=>p.portrait===url)||pub.projects.some(p=>p.images.includes(url)||p.film?.src===url);
}
function field(v:unknown,max:number,required=false){
 if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Check required fields and text lengths.');
 return v.trim();
}
function state(s:State){
 if(!['draft','published','archived'].includes(s))throw Error('Invalid visibility.');
 return s;
}
export function validate(c:Collection,previous:Collection):Collection{
 const {assets}=previous;
 const retired=new Set(previous.retired);
 if(!Array.isArray(c.people)||!Array.isArray(c.items)||c.people.length>150||c.items.length>150)throw Error('Invalid collection size.');
 const ids=new Set<string>();
 function unique(id:string){
  if(typeof id!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)||id.length>90||ids.has(id)||id==='studio')throw Error('Choose a unique ID using lowercase letters, numbers and hyphens.');
  ids.add(id);
 }
 const images=new Set(assets.filter(a=>!a.url.endsWith('.mp4')).map(a=>a.url));
 const people=c.people.map(p=>{
  unique(p.id);
  const linkedin=field(p.linkedin,300);
  if(linkedin&&!/^https:\/\/(www\.)?linkedin\.com\/in\/[a-z0-9_%.-]+\/?$/i.test(linkedin))throw Error('Use a LinkedIn profile URL starting with https://www.linkedin.com/in/');
  const portrait=field(p.portrait,150);
  if(portrait&&!images.has(portrait))throw Error('Select an uploaded portrait.');
  return {id:p.id,name:field(p.name,100,true),role:field(p.role,150,true),bio:field(p.bio,4000),experience:field(p.experience,4000),vision:field(p.vision,4000),linkedin,portrait,state:state(p.state)};
 });
 if(!ids.has('founder'))throw Error('Keep the founder record. Hide it using Draft.');
 ids.clear();
 const items=c.items.map(p=>{
  unique(p.slug);
  if(retired.has(p.slug))throw Error('This project URL is retired. Choose a new one.');
  const base=projects.find(b=>b.slug===p.slug);
  const live=p.state==='published';
  if(!statuses.includes(p.status)||!Array.isArray(p.images)||p.images.length>50||(live&&!p.images.length)||p.images.some(i=>!images.has(i)&&!base?.images.includes(i)))throw Error('Check the phase and select a cover before publishing.');
  if(!Array.isArray(p.description)||p.description.length>12)throw Error('Use up to 12 paragraphs.');
  const description=p.description.map(d=>field(d,4000)).filter(Boolean);
  let film;
  if(p.film){
   const asset=assets.find(a=>a.url===p.film?.src&&a.url.endsWith('.mp4'));
   if(asset)film={src:asset.url,poster:p.images[0]||'',durationSeconds:asset.duration,label:'Concept film',description:field(p.name,100)+' concept film'};
   else if(base?.film&&base.film.src===p.film.src)film=base.film;
   else throw Error('Choose a film from the media library.');
  }
  return {slug:p.slug,name:field(p.name,100,true),category:field(p.category,150,live),summary:field(p.summary,2000,live),description,status:p.status,images:[...new Set(p.images)],film,note:base?.note,state:state(p.state),featured:p.featured===true};
 });
 for(const p of previous.items)if(!ids.has(p.slug))retired.add(p.slug);
 return {people,items,assets,retired:[...retired]};
}
