import {NextRequest,NextResponse} from 'next/server';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {bboxClip} from '@turf/bbox-clip';
export const runtime='nodejs';
let snapshot:Promise<any>|null=null;
function load(){if(!snapshot)snapshot=readFile(process.cwd()+'/data/infrastructure.geojson.gz').then(bytes=>JSON.parse(gunzipSync(bytes).toString())).catch(e=>{snapshot=null;throw e});return snapshot}
export async function GET(request:NextRequest){
 const p=request.nextUrl.searchParams.get('bbox');const bounds=p?.split(',').map(Number);
 if(!bounds||bounds.length!==4||bounds.some(x=>!Number.isFinite(x))||bounds[0]<70||bounds[2]>76||bounds[1]< -2||bounds[3]>9||bounds[0]>=bounds[2]||bounds[1]>=bounds[3]||bounds[2]-bounds[0]>.15||bounds[3]-bounds[1]>.15)return NextResponse.json({error:'Zoom into an island before loading buildings and infrastructure.'},{status:400});
 try{const data=await load();const [w,s,e,n]=bounds;const matching=data.features.filter((f:any)=>f.bbox[0]<=e&&f.bbox[2]>=w&&f.bbox[1]<=n&&f.bbox[3]>=s);const features=[];
  for(const f of matching.slice(0,10000)){try{const clipped=f.geometry.type==='Point'?f:bboxClip(f,bounds as [number,number,number,number]);if(!clipped.geometry.coordinates?.length)continue;features.push({...clipped,id:f.id,properties:f.properties})}catch{}}
  return NextResponse.json({type:'FeatureCollection',features,bbox:bounds,snapshots:data.snapshots,source:data.source,license:data.license,catalog_url:data.catalog_url,prepared_at:data.prepared_at,truncated:matching.length>10000,matched:matching.length});
 }catch{return NextResponse.json({error:'The infrastructure snapshot is unavailable. Run the documented data refresh script.'},{status:503})}
}
