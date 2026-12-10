import {NextRequest,NextResponse} from 'next/server';
import {localGridBounds,packLocalForecast} from '../../../lib/high-resolution-weather';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:NextRequest){
 let shape;try{shape=localGridBounds(request.nextUrl.searchParams.get('bbox')||'')}catch(error){return NextResponse.json({error:(error as Error).message},{status:400})}
 try{const latitudes:string[]=[],longitudes:string[]=[];for(let y=0;y<shape.ny;y++)for(let x=0;x<shape.nx;x++){latitudes.push((shape.lat0+y*.1).toFixed(1));longitudes.push((shape.lon0+x*.1).toFixed(1));}
  const key=process.env.OPEN_METEO_API_KEY;const url=new URL(`https://${key?'customer-api':'api'}.open-meteo.com/v1/forecast`);
  url.search=new URLSearchParams({latitude:latitudes.join(','),longitude:longitudes.join(','),hourly:'wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation',models:'ecmwf_ifs',forecast_hours:'78',past_hours:'3',timeformat:'unixtime',timezone:'GMT',wind_speed_unit:'kmh',cell_selection:'nearest',elevation:latitudes.map(()=>'nan').join(','),...(key?{apikey:key}:{})}).toString();
  const response=await fetch(url,{next:{revalidate:1800},signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('Detailed forecast provider unavailable');const payload=await response.json();const grid=packLocalForecast(Array.isArray(payload)?payload:[payload],shape,Date.now());
  return NextResponse.json(grid,{headers:{'Cache-Control':'public, max-age=300, s-maxage=1800, stale-while-revalidate=600'}});
 }catch{return NextResponse.json({error:'The 9 km forecast is temporarily unavailable. The regional overview remains available.'},{status:502})}
}
