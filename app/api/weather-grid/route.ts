import {NextResponse} from 'next/server';
import {inflateSync} from 'node:zlib';
import {extractLanes,validateGrid} from '../../../lib/weather-grid';
export const runtime='nodejs';
const root='https://storm.msro.mv/';
async function read(file:string){
 if(!/^[a-zA-Z0-9_-]+\.(json|txt)$/.test(file))throw new Error('Invalid feed path');
 const r=await fetch(root+file,{next:{revalidate:300},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error('Weather feed unavailable');return r;
}
export async function GET(){
 try {
  const raw=await (await read('data.json')).json();
  if(typeof raw.flow!=='string'||!/^[a-zA-Z0-9_-]+$/.test(raw.flow))throw new Error('Missing grid');
  const metadata=await read(raw.flow+'.json');
  const meta=await metadata.json();const {run}=validateGrid(meta);
  // The index base describes storm tracks; weather grids have an independent run.
  // Use the grid's own metadata and timestamp, never the track index's update time.
  const modified=metadata.headers.get('last-modified');
  const updatedAt=modified&&Number.isFinite(Date.parse(modified))?new Date(modified).toISOString():run;
  const packed=await Promise.all([meta.files.ew,meta.files.er].map(async file=>{
   const text=await (await read(file)).text();
   if(text.length>20000000)throw new Error('Weather feed too large');
   return inflateSync(Buffer.from(text.trim(),'base64'),{maxOutputLength:40000000});
  }));
  const now=Date.now();const grid=extractLanes(meta,packed[0],packed[1],now);
  return NextResponse.json({nx:meta.nx,ny:meta.ny,lon0:meta.lon0,lat0:meta.lat0,spacing:meta.d,...grid,wind:Buffer.from(grid.wind).toString('base64'),rain:Buffer.from(grid.rain).toString('base64'),u:Buffer.from(grid.u).toString('base64'),v:Buffer.from(grid.v).toString('base64'),updated_at:updatedAt,fetched_at:new Date(now).toISOString(),source:meta.src.ecmwf+' · processed by MSRO (CC BY 4.0)'},{headers:{'Cache-Control':'public, max-age=60, s-maxage=300, stale-while-revalidate=600'}});
 }catch(error){console.error('Weather grid load failed:',error instanceof Error?error.message:'Unknown feed error');return NextResponse.json({error:'Wind and rainfall layers are unavailable. No substitute impact areas have been drawn. Retry or consult MMS.'},{status:502})}
}
