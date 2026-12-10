import {NextResponse} from 'next/server';
import {crawlKaani} from '../../../lib/kaani-crawler';
export const runtime='nodejs';
export const maxDuration=300;
let cached:{expires:number;data:Awaited<ReturnType<typeof crawlKaani>>}|null=null;
let pending:Promise<Awaited<ReturnType<typeof crawlKaani>>>|null=null;
export async function GET(){try{if(cached&&cached.expires>Date.now())return NextResponse.json(cached.data);if(!pending)pending=crawlKaani().then(data=>{cached={expires:Date.now()+300000,data};return data}).finally(()=>{pending=null});return NextResponse.json(await pending)}catch{return NextResponse.json({error:'The Kaani collector is temporarily unavailable. Retry later.'},{status:502})}}
