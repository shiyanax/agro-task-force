import {difference} from '@turf/difference';
import {featureCollection,polygon} from '@turf/helpers';
import type {Feature,Polygon,MultiPolygon} from 'geojson';
import type {IslandShape} from './island-geometry';
import {windFrame,type WindSide} from './wind-facing';
export type WindFacingZone=Feature<Polygon|MultiPolygon,{island:string;side:WindSide;from_degrees:number|null}>;
// Split actual land along the forecast flow axis. This classifies position only;
// it does not calculate a wind shadow, reduce forecast speeds, or predict damage.
export function windFacingZones(island:IslandShape,u:number|null,v:number|null):WindFacingZone[]{
 const frame=windFrame(island,u,v);if(!frame)return [{...island,properties:{island:island.properties.name,side:'unknown',from_degrees:null}}];
 const {min,max,crossMin,crossMax,dx,dy,lon,lat,cos}=frame,span=max-min,margin=Math.max(span,crossMax-crossMin,.001)*2;
 const rectangle=(left:number,right:number)=>{const pts=[[left,crossMin-margin],[right,crossMin-margin],[right,crossMax+margin],[left,crossMax+margin],[left,crossMin-margin]].map(([along,cross])=>[lon+(along*dx-cross*dy)/cos,lat+along*dy+cross*dx]);return polygon([pts]);};
 const one=min+span/3,two=min+span*2/3;
 const parts:[WindSide,number,number][]=[['windward',min,one],['middle',one,two],['leeward',two,max]];
 return parts.flatMap(([side,low,high])=>{const cuts=[];if(low>min)cuts.push(rectangle(min-margin,low));if(high<max)cuts.push(rectangle(high,max+margin));const clipped=difference(featureCollection([island,...cuts]));return clipped?[{...clipped,properties:{island:island.properties.name,side,from_degrees:frame.fromDegrees}} as WindFacingZone]:[];});
}
