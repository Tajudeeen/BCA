import {Publisher} from '@/components/publisher';
import {supportsPublishing} from '@/lib/admin-services';
import {redirect} from 'next/navigation';

export default async function Publishing({searchParams}:{searchParams:Promise<{tab?:string}>}){
 const {tab}=await searchParams;
 if(!await supportsPublishing()){
  if(tab!=='people'&&tab!=='media')redirect('/admin?view=projects');
  return <section className="desk-panel">
   <h1>{tab==='people'?'Founder & team':'Media library'}</h1>
   <p>The studio backend needs an update before this editor is available. You can still edit existing projects.</p>
   <a className="underlined-link" href="/admin?view=projects">Open portfolio ↗</a>
  </section>;
 }
 return <Publisher key={tab} tab={tab==='people'||tab==='media'?tab:'projects'}/>;
}
