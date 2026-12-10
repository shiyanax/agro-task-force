import {NextRequest,NextResponse} from 'next/server';
import {distanceKm,normalizeObservation} from '../../../lib/observations';
export const runtime='nodejs';
const root='https://interlink.meteorology.gov.mv/api/';
async function read(path:string,seconds=600){const r=await fetch(root+path,{next:{revalidate:seconds},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('MMS observations unavailable');return r.json();}
const headers={'Cache-Control':'public, max-age=120, s-maxage=600, stale-while-revalidate=300'};
export async function GET(request:NextRequest){
 const p=request.nextUrl.searchParams;
 try{
  if(!p.has('lat')&&!p.has('lon')){const rows=await read('aws',86400);if(!Array.isArray(rows))throw Error();return NextResponse.json({stations:rows.filter(s=>typeof s.name==='string'&&Number.isFinite(s.latitude)&&Number.isFinite(s.longitude)).map(({id,name,latitude,longitude})=>({id,name,latitude,longitude})),source:'Maldives Meteorological Service',source_url:'https://v2.meteorology.gov.mv/'},{headers});}
  const lat=Number(p.get('lat')),lon=Number(p.get('lon'));if(!p.get('lat')||!p.get('lon')||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-2||lat>9||lon<70||lon>76)return NextResponse.json({error:'Choose a location in the Maldives.'},{status:400});
  const islands=await read('islands',86400);if(!Array.isArray(islands))throw Error();const nearby=islands.filter(i=>typeof i.id==='string'&&Number.isFinite(i.latitude)&&Number.isFinite(i.longitude)).sort((a,b)=>distanceKm(lat,lon,a.latitude,a.longitude)-distanceKm(lat,lon,b.latitude,b.longitude))[0];if(!nearby)throw Error();
  const raw=await read('dashboard?island='+encodeURIComponent(nearby.id));const observation=normalizeObservation(raw,lat,lon);
  return NextResponse.json({observation,requested:{lat,lon,island:nearby.name},source:'Maldives Meteorological Service',source_url:'https://v2.meteorology.gov.mv/',fetched_at:new Date().toISOString(),message:observation?null:'MMS did not provide a confirmed station observation here. Forecast values are not shown as observations.'},{headers});
 }catch{return NextResponse.json({error:'MMS station observations are temporarily unavailable. Forecast layers remain separate.'},{status:502})}
}
