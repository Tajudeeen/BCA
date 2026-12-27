import {env} from 'cloudflare:workers';
export async function getDeskServices(){return {database:!!env.DB,files:!!env.BUCKET};}

// The integrated backend ships the publishing routes with this page.
export async function supportsPublishing(){return true;}
