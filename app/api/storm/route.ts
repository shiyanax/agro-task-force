import {NextResponse} from 'next/server';
import {normalizeStorm} from '../../../lib/storm';
export async function GET(){
 try {
  const responses=await Promise.all(['data.json','fixes.json'].map(file=>fetch(`https://storm.msro.mv/${file}`,{next:{revalidate:300},signal:AbortSignal.timeout(15000)})));
  if(responses.some(r=>!r.ok))throw new Error('Storm source unavailable');
  const [raw,fixes]=await Promise.all(responses.map(r=>r.json()));
  return NextResponse.json(normalizeStorm(raw,fixes));
 } catch {
  return NextResponse.json({error:'Storm updates are unavailable. Check MMS or the MSRO source; the map is not showing a new storm report.'},{status:502});
 }
}
