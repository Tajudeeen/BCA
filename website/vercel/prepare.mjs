import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),source=path.dirname(here);
for(const directory of ['app','components','lib','public']){fs.rmSync(path.join(here,directory),{recursive:true,force:true});fs.mkdirSync(path.join(here,directory),{recursive:true});}
const copy=(file)=>fs.cpSync(path.join(source,file),path.join(here,file),{recursive:true});
for(const file of ['app/page.tsx','app/layout.tsx','app/globals.css','app/not-found.tsx','app/[section]','app/projects','app/blog','app/admin','app/sign-in','app/sign-up','app/sitemap.xml','app/robots.txt'])copy(file);
for(const name of ['people','publisher','shell','page-surface','social-icon','enquiry-form','gallery','concept-preview','project-film','article-body','structured-data','admin-shell','admin-desk','blog-editor','owner-sign-in','owner-account'])copy('components/'+name+'.tsx');
for(const name of ['showcase','studio','contact','projects','ara-variants','mace-variants','seo','blog-model','admin-model','admin-types'])copy('lib/'+name+'.ts');
copy('public');
copy('app/showcase.css');
const write=(file,text)=>{const target=path.join(here,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text);};
write('lib/backend.ts',fs.readFileSync(path.join(here,'backend.template.ts'),'utf8'));
write('lib/content.ts',"import {publicContent} from './backend';\nexport async function getProjects(){return (await publicContent()).projects;}\nexport async function getPeople(){return (await publicContent()).people||[];}\n");
write('lib/blog.ts',"import {publicContent} from './backend';\nimport {ownerFetch} from './owner-auth';\nimport type {BlogPost} from './blog-model';\nexport async function getPublishedPosts(){return (await publicContent()).posts;}\nexport async function getPublishedPost(slug:string){return (await getPublishedPosts()).find(post=>post.slug===slug);}\nexport async function getAllPosts():Promise<BlogPost[]>{return (await ownerFetch('/api/studio/desk?resource=blog')).posts;}\n");
write('app/api/enquiries/route.ts',fs.readFileSync(path.join(here,'enquiries.template.ts'),'utf8'));
write('app/api/films/[slug]/route.ts',fs.readFileSync(path.join(here,'films.template.ts'),'utf8'));
write('lib/owner-auth.ts',fs.readFileSync(path.join(here,'owner.template.ts'),'utf8'));
write('lib/admin-data.ts',"import {ownerFetch} from './owner-auth';\nimport type {deskQuery} from './admin-model';\nimport type {DeskData} from './admin-types';\nexport type {DeskData} from './admin-types';\nexport async function getDeskData(query:ReturnType<typeof deskQuery>):Promise<DeskData>{return (await ownerFetch('/api/studio/desk?'+new URLSearchParams(Object.entries(query).map(([k,v])=>[k,String(v)])))).data;}\n");
write('lib/admin-services.ts',`import {ownerFetch} from './owner-auth';
import {publicContent} from './backend';

export async function getDeskServices():Promise<{database:boolean;files:boolean}>{
 return (await ownerFetch('/api/studio/desk')).services;
}

// Only the publishing backend returns people, including when every profile is hidden.
export async function supportsPublishing(){
 return Array.isArray((await publicContent()).people);
}
`);
write('app/api/showcase/[slug]/route.ts',fs.readFileSync(path.join(here,'films.template.ts'),'utf8').replace("const allowed=['ami','orange','ara'];","import {assetId} from '@/lib/showcase';").replace('allowed.includes(slug)','assetId.test(slug)').replace('/api/films/','/api/showcase/'));
const proxy=fs.readFileSync(path.join(here,'admin-proxy.template.ts'),'utf8');
for(const route of ['app/api/auth/[...path]/route.ts','app/api/admin/[[...path]]/route.ts','app/api/materials/[id]/route.ts'])write(route,proxy);
let seo=fs.readFileSync(path.join(here,'lib/seo.ts'),'utf8').replace("export const siteOrigin='https://bonire-concepts-art.deeen-code.chatgpt.site';","export const siteOrigin=process.env.BCA_PUBLIC_ORIGIN||'https://bonireconceptsart.vercel.app';");write('lib/seo.ts',seo);
write('app/error.tsx',"'use client';\nexport default function ErrorPage({reset}:{reset:()=>void}){return <section className=\"section page-intro\"><p className=\"eyebrow\">Studio website</p><h1>Please try again.</h1><p>We couldn’t load this page. Try again in a moment.</p><button className=\"button\" onClick={reset}>Try again</button></section>;}\n");
console.log('Prepared BCA website, company owner sign-in and protected dashboard.');
