import type {IslandShape} from './island-geometry';
import {sampleField,type FieldGrid} from './map-field';
export type WindSide='windward'|'middle'|'leeward'|'unknown';
export const windFacingColors:Record<WindSide,string>={windward:'#f97316',middle:'#facc15',leeward:'#38bdf8',unknown:'#64748b'};
export const windFacingLabels:Record<WindSide,string>={windward:'Wind-facing side · direct exposure estimate',middle:'Middle of island',leeward:'Downwind side · relative exposure estimate',unknown:'Wind direction unavailable'};
export type WindFrame={lon:number;lat:number;cos:number;dx:number;dy:number;min:number;max:number;crossMin:number;crossMax:number;fromDegrees:number;bounds:[number,number,number,number]};
export function windFrame(island:IslandShape,u:number|null,v:number|null):WindFrame|null{
 if(typeof u!=='number'||typeof v!=='number'||!Number.isFinite(u)||!Number.isFinite(v)||Math.hypot(u,v)<2)return null;
 const ring=island.geometry.coordinates[0];if(ring.length<4)return null;
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;for(const [x,y] of ring){west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}
 const lon=(west+east)/2,lat=(south+north)/2,cos=Math.cos(lat*Math.PI/180),speed=Math.hypot(u,v),dx=u/speed,dy=v/speed;
 let min=Infinity,max=-Infinity,crossMin=Infinity,crossMax=-Infinity;for(const [x,y] of ring){const a=(x-lon)*cos,b=y-lat,along=a*dx+b*dy,cross=-a*dy+b*dx;min=Math.min(min,along);max=Math.max(max,along);crossMin=Math.min(crossMin,cross);crossMax=Math.max(crossMax,cross);}
 if(max-min<1e-10)return null;
 return {lon,lat,cos,dx,dy,min,max,crossMin,crossMax,fromDegrees:(Math.atan2(-u,-v)*180/Math.PI+360)%360,bounds:[west,south,east,north]};
}
export function windSideAt(frame:WindFrame,lon:number,lat:number):WindSide{const along=(lon-frame.lon)*frame.cos*frame.dx+(lat-frame.lat)*frame.dy,fraction=(along-frame.min)/(frame.max-frame.min);return fraction<1/3?'windward':fraction<2/3?'middle':'leeward';}
function inRing(lon:number,lat:number,ring:number[][]){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>lat)!==(b[1]>lat)&&lon<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export function prepareWindIslands(islands:IslandShape[],grid:FieldGrid,step:number){return islands.map(island=>({island,frame:windFrame(island,sampleField(grid,step,island.properties.lat,island.properties.lon,'u'),sampleField(grid,step,island.properties.lat,island.properties.lon,'v'))})).filter((row):row is {island:IslandShape;frame:WindFrame}=>row.frame!==null);}
export function windSideForPoint(prepared:ReturnType<typeof prepareWindIslands>,lon:number,lat:number):{side:WindSide;fromDegrees:number|null}{for(const {island,frame} of prepared){const [w,s,e,n]=frame.bounds;if(lon<w||lon>e||lat<s||lat>n)continue;const rings=island.geometry.coordinates;if(inRing(lon,lat,rings[0])&&!rings.slice(1).some(ring=>inRing(lon,lat,ring)))return {side:windSideAt(frame,lon,lat),fromDegrees:frame.fromDegrees};}return {side:'unknown',fromDegrees:null};}
