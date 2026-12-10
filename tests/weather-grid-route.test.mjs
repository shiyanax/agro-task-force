import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {GET} from '../app/api/weather-grid/route.ts';
const meta={nx:2,ny:2,T:3,lat0:-1,lon0:72,d:.25,base:'2026120912',files:{ew:'fl_ew.txt',er:'fl_er.txt'},src:{ecmwf:'ECMWF 20261209 12Z'}};
function mockFeed(t,{corrupt=false,lastModified=null}={}){
 t.mock.method(globalThis,'fetch',async url=>{
  const name=new URL(url).pathname.split('/').at(-1);
  if(name==='data.json')return Response.json({flow:'fl',base:'2026121000',updated:'2026-12-10T14:27Z'});
  if(name==='fl.json')return Response.json(meta,{headers:lastModified?{'Last-Modified':lastModified}:{}});
  const size=name==='fl_ew.txt'?(corrupt?2:48):24;
  return new Response(deflateSync(Buffer.alloc(size,20)).toString('base64'));
 });
}
test('weather remains available when storm tracks advance to a different model run',async t=>{
 mockFeed(t);const response=await GET();assert.equal(response.status,200);const grid=await response.json();
 assert.equal(grid.model_run,'2026-12-09T12:00:00Z');assert.equal(grid.updated_at,grid.model_run);
 assert.equal(grid.source,'ECMWF 20261209 12Z · processed by MSRO (CC BY 4.0)');assert.ok(grid.times.every(time=>Date.parse(time)>=Date.parse(grid.model_run)));assert.equal(Buffer.from(grid.wind,'base64').length,grid.times.length*4);
});
test('source timestamp comes from the weather metadata, not the storm index',async t=>{
 mockFeed(t,{lastModified:'Thu, 10 Dec 2026 10:00:00 GMT'});const grid=await(await GET()).json();assert.equal(grid.updated_at,'2026-12-10T10:00:00.000Z');
});
test('incompatible weather binary is still rejected rather than drawn',async t=>{
 mockFeed(t,{corrupt:true});t.mock.method(console,'error',()=>{});const response=await GET();assert.equal(response.status,502);const grid=await response.json();assert.ok(grid.error);assert.equal(grid.wind,undefined);
});
