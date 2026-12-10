import {test} from 'node:test';
import assert from 'node:assert/strict';
import {area} from '@turf/area';
import {windFrame,windSideAt,prepareWindIslands,windSideForPoint} from '../lib/wind-facing.ts';
import {windFacingZones} from '../lib/wind-exposure.ts';
const island={type:'Feature',properties:{name:'Test island',lon:73.015,lat:4.015},geometry:{type:'Polygon',coordinates:[[[73,4],[73.03,4],[73.03,4.03],[73,4.03],[73,4]]]}};
test('incoming direction and wind-facing side reverse with the wind',()=>{
 const east=windFrame(island,20,0),west=windFrame(island,-20,0),north=windFrame(island,0,20);
 assert.equal(east.fromDegrees,270);assert.equal(north.fromDegrees,180);
 assert.equal(windSideAt(east,73.002,4.015),'windward');assert.equal(windSideAt(east,73.028,4.015),'leeward');
 assert.equal(windSideAt(west,73.002,4.015),'leeward');assert.equal(windSideAt(north,73.015,4.002),'windward');
});
test('clipped thirds conserve island area including holes and concave shores',()=>{
 const shapes=[island,{...island,geometry:{type:'Polygon',coordinates:[[[73,4],[73.03,4],[73.03,4.01],[73.01,4.01],[73.01,4.03],[73,4.03],[73,4]]] }},{...island,geometry:{...island.geometry,coordinates:[...island.geometry.coordinates,[[73.012,4.012],[73.012,4.018],[73.018,4.018],[73.018,4.012],[73.012,4.012]]]}}];
 for(const shape of shapes)for(const [u,v] of [[20,0],[-20,0],[0,20],[20,-15]]){
 const zones=windFacingZones(shape,u,v);assert.equal(zones.length,3);assert.ok(Math.abs(zones.reduce((n,z)=>n+area(z),0)/area(shape)-1)<1e-6);
 assert.deepEqual(zones.map(z=>z.properties.side),['windward','middle','leeward']);
 }
});
test('calm or missing wind never invents a direction',()=>{for(const [u,v] of [[null,1],[1,0],[NaN,5]]){assert.equal(windFrame(island,u,v),null);assert.equal(windFacingZones(island,u,v)[0].properties.side,'unknown');}});
test('building positions require actual land, excluding holes and water',()=>{
 const grid={nx:2,ny:2,lon0:73,lat0:4,spacing:1,bytes:{u:new Uint8Array(4).fill(148),v:new Uint8Array(4).fill(128),wind:new Uint8Array(4).fill(20),rain:new Uint8Array(4)}};
 const prepared=prepareWindIslands([island],grid,0);
 assert.equal(windSideForPoint(prepared,73.002,4.015).side,'windward');assert.equal(windSideForPoint(prepared,73.028,4.015).side,'leeward');assert.equal(windSideForPoint(prepared,73.1,4.015).side,'unknown');
 assert.equal(grid.bytes.wind[0],20);
});
