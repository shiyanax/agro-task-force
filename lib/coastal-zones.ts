import {buffer} from '@turf/buffer';
import {difference} from '@turf/difference';
import {featureCollection} from '@turf/helpers';
import type {Feature,Polygon,MultiPolygon} from 'geojson';
import type {IslandShape} from './island-geometry';
export type CoastalZone=Feature<Polygon|MultiPolygon,{island:string;band:'shoreline'|'coastal'|'interior';distance_min:number;distance_max:number|null;method:string}>;
export function coastalZones(island:IslandShape,near=50,outer=150):CoastalZone[]{
 if(!Number.isFinite(near)||!Number.isFinite(outer)||near<=0||outer<=near||outer>1000)throw new Error('Invalid coast-distance bands');
 const innerNear=buffer(island,-near,{units:'meters',steps:6});const innerFar=buffer(island,-outer,{units:'meters',steps:6});
 const annotate=(f:Feature<Polygon|MultiPolygon>|undefined|null,band:'shoreline'|'coastal'|'interior',min:number,max:number|null)=>f?{...f,properties:{island:island.properties.name,band,distance_min:min,distance_max:max,method:'Geometric distance to mapped coastline; screening scenario, not a flood model'}} as CoastalZone:null;
 const shore=innerNear?difference(featureCollection([island,innerNear])):island;
 const middle=innerNear?(innerFar?difference(featureCollection([innerNear,innerFar])):innerNear):null;
 return [annotate(shore,'shoreline',0,near),annotate(middle,'coastal',near,outer),annotate(innerFar,'interior',outer,null)].filter(Boolean) as CoastalZone[];
}
