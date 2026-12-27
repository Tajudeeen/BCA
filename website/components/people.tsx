import type {Person} from '@/lib/showcase';

function Portrait({profile:p}:{profile:Person}){
 return p.portrait?<img src={p.portrait} alt={p.name} loading="lazy"/>:null;
}
export function People({people,compact=false}:{people:Person[];compact?:boolean}){
 const founder=people.find(p=>p.id==='founder');
 const team=people.filter(p=>p.id!=='founder');
 if(!founder&&(compact||!team.length))return null;
 return <div className="bca-people section" id="people">
 {founder&&<section className={'bca-founder '+(compact?'brief':'')}>
 <Portrait profile={founder}/>
 <div><p className="eyebrow">Meet the founder</p><h2>{founder.name}</h2><strong>{founder.role}</strong>
 {founder.bio&&<p>{compact?founder.bio.split('\n')[0].slice(0,240)+(founder.bio.split('\n')[0].length>240?'…':''):founder.bio}</p>}
 {compact?<a className="underlined-link" href="/about#people">Meet the studio ↗</a>:<>
 {founder.experience&&<><h3>Experience</h3><p>{founder.experience}</p></>}
 {founder.vision&&<><h3>Vision for African mobility</h3><p>{founder.vision}</p></>}
 {founder.linkedin&&<a className="underlined-link" href={founder.linkedin}>LinkedIn ↗</a>}</>}
 </div></section>}
 {!compact&&team.length>0&&<section className="bca-team"><p className="eyebrow">The team</p><h2>People behind the work</h2>
 <div>{team.map(p=><article key={p.id}><Portrait profile={p}/><h3>{p.name}</h3><strong>{p.role}</strong>
 {p.bio&&<p>{p.bio}</p>}{p.linkedin&&<a className="underlined-link" href={p.linkedin}>LinkedIn ↗</a>}</article>)}</div></section>}
 </div>;
}
