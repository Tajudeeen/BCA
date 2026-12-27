import {getDb} from '@/db';
import {projectContent} from '@/db/schema';
import {readCollection,visible} from './showcase';

export async function getCollection(){
 return readCollection(await getDb().select().from(projectContent));
}
export async function getShowcase(){
 return visible((await getCollection()).collection);
}
export async function getProjects(){return (await getShowcase()).projects;}
export async function getPeople(){return (await getShowcase()).people;}
