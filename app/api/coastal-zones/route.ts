import {NextRequest,NextResponse} from 'next/server';
import {loadIslandShapes} from '../../../lib/server-islands';
import {coastalZones,type CoastalZone} from '../../../lib/coastal-zones';
export const runtime='nodejs';
const cache=new Map<string,CoastalZone[]>();
export async function GET(req:NextRequest){
 const box=req.nextUrl.searchParams.get('bbox')?.split(',').map(Number),near=Number(req.nextUrl.searchParams.get('near')||50),outer=Number(req.nextUrl.searchParams.get('outer')||150);
 if(!box||box.length!==4||box.some(x=>!Number.isFinite(x))||box[0]<70||box[2]>76||box[1]< -2||box[3]>9||box[0]>=box[2]||box[1]>=box[3]||box[2]-box[0]>2||box[3]-box[1]>2||![25,50,100].includes(near)||![100,150,250,500].includes(outer)||outer<=near)return NextResponse.json({error:'Zoom into an atoll or island to view coastal exposure bands.'},{status:400});
 try{const shapes=await loadIslandShapes();const matching=shapes.map((s,i)=>({s,i})).filter(({s})=>{const ring=s.geometry.coordinates[0],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);return Math.min(...xs)<=box[2]&&Math.max(...xs)>=box[0]&&Math.min(...ys)<=box[3]&&Math.max(...ys)>=box[1]});const features:CoastalZone[]=[];let failed=0;
 for(const {s,i} of matching.slice(0,100)){const key=`${i}:${near}:${outer}`;try{let zones=cache.get(key);if(!zones){zones=coastalZones(s,near,outer);cache.set(key,zones);if(cache.size>1500)cache.delete(cache.keys().next().value!)}features.push(...zones)}catch{failed++}}
 return NextResponse.json({type:'FeatureCollection',features,near,outer,islands:Math.min(100,matching.length),failed,truncated:matching.length>100,method:'Inland coast-distance bands clipped to island footprints. Nearer the shoreline is treated as higher coastal susceptibility, not a prediction of flooding.',source:'OpenStreetMap coastlines via MSRO · Turf.js distance buffers'});
 }catch{return NextResponse.json({error:'Coastal bands could not be calculated. Island weather exposure remains available.'},{status:502})}
}
