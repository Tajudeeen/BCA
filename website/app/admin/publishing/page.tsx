import {Publisher} from '@/components/publisher';
export default async function Publishing({searchParams}:{searchParams:Promise<{tab?:string}>}){
 const {tab}=await searchParams;
 return <Publisher key={tab} tab={tab==='people'||tab==='media'?tab:'projects'}/>;
}
