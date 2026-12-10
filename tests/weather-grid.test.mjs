import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exposure,extractLanes,validateGrid} from '../lib/weather-grid.ts';
test('impact screening uses displayed wind and 3-hour rainfall thresholds',()=>{
 assert.equal(exposure(88,0),'severe');assert.equal(exposure(0,60),'severe');assert.equal(exposure(62,0),'high');assert.equal(exposure(0,30),'high');assert.equal(exposure(40,0),'elevated');assert.equal(exposure(0,15),'elevated');assert.equal(exposure(10,0),'lower');assert.equal(exposure(null,0),'unknown');assert.equal(exposure(null,31),'high');
});
test('extracts correct time and speed/vector lanes without reversing north/south',()=>{
 const m={nx:2,ny:2,T:3,lat0:-1,lon0:72,d:.25,base:'2026121000'};
 const wind=Uint8Array.from({length:48},(_,i)=>i),rain=Uint8Array.from({length:24},(_,i)=>i);
 const d=extractLanes(m,wind,rain,Date.parse('2026-12-10T03:00Z'));
 assert.deepEqual(d.times,['2026-12-10T03:00:00.000Z','2026-12-10T06:00:00.000Z']);assert.deepEqual([...d.wind],[24,25,26,27,40,41,42,43]);assert.deepEqual([...d.rain],[8,9,10,11,16,17,18,19]);assert.deepEqual([...d.u].slice(0,4),[16,17,18,19]);assert.deepEqual([...d.v].slice(0,4),[20,21,22,23]);
 assert.throws(()=>extractLanes(m,new Uint8Array(2),rain,Date.now()));
});
test('rejects unexpected grid dimensions and metadata',()=>{assert.throws(()=>validateGrid({nx:2,ny:2,T:3,d:0,lat0:0,lon0:73,base:'2026121000'}));assert.throws(()=>validateGrid({nx:10000,ny:10000,T:3,d:.25,lat0:0,lon0:73,base:'2026121000'}))});
