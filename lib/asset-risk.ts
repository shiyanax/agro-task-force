import {area} from '@turf/area';
import {length} from '@turf/length';
import {centroid} from '@turf/centroid';
import {sampleField,type FieldGrid} from './map-field';
import {exposure} from './weather-grid';
import type {Feature,Geometry} from 'geojson';
export type Asset=Feature<Geometry,{name:string;kind:string;building?:string;building_levels?:string;building_materials?:string;roof_material?:string;highway?:string;surface?:string;bridge?:string;amenity?:string;healthcare?:string}>;
export type RiskSettings={windFactor:number;halfDamageWind:number};
export const defaultRiskSettings:RiskSettings={windFactor:1,halfDamageWind:74.7};
// Independent implementation of Emanuel (2011)'s published cubic vulnerability equation.
// This is the generic uncalibrated reference parameterisation, not a Maldives damage model.
export function windDamageScenario(windKmh:number|null,halfDamageWind=74.7):number|null {
 if(windKmh===null||!Number.isFinite(windKmh)||windKmh<0)return null;
 if(!Number.isFinite(halfDamageWind)||halfDamageWind<=25.7)throw new Error('Half-damage wind must exceed 25.7 m/s');
 const relative=Math.max(0,windKmh/3.6-25.7)/(halfDamageWind-25.7);const cube=relative**3;
 return cube/(1+cube);
}
export function evaluateAsset(asset:Asset,grid:FieldGrid,step:number,settings=defaultRiskSettings){
 const [lon,lat]=centroid(asset).geometry.coordinates;const modelWind=sampleField(grid,step,lat,lon,'wind');const wind=modelWind===null?null:modelWind*settings.windFactor;const rain=sampleField(grid,step,lat,lon,'rain');
 const polygon=asset.geometry.type==='Polygon'||asset.geometry.type==='MultiPolygon';
 const isBuilding=polygon&&(!!asset.properties.building||['building','health','education'].includes(asset.properties.kind));
 const isRoad=asset.properties.kind==='road'&&(asset.geometry.type==='LineString'||asset.geometry.type==='MultiLineString');
 return {asset,longitude:lon,latitude:lat,wind,rain,level:exposure(wind,rain),footprint:isBuilding?area(asset):0,roadKm:isRoad?length(asset,{units:'kilometers'}):0,isBuilding,isRoad,isFacility:['health','education'].includes(asset.properties.kind),damageRatio:isBuilding?windDamageScenario(wind,settings.halfDamageWind):null};
}
export function summarizeAssets(rows:ReturnType<typeof evaluateAsset>[]){
 const high=(level:string)=>level==='high'||level==='severe';const buildings=rows.filter(r=>r.isBuilding);const withDamage=buildings.filter(r=>r.damageRatio!==null);const modelledArea=withDamage.reduce((n,r)=>n+r.footprint,0);
 return {buildings:buildings.length,exposedBuildings:buildings.filter(r=>high(r.level)).length,exposedFootprint:buildings.filter(r=>high(r.level)).reduce((n,r)=>n+r.footprint,0),roadsKm:rows.reduce((n,r)=>n+r.roadKm,0),exposedRoadsKm:rows.filter(r=>high(r.level)).reduce((n,r)=>n+r.roadKm,0),facilities:rows.filter(r=>r.isFacility).length,unknown:rows.filter(r=>r.wind===null||r.rain===null).length,knownConstruction:buildings.filter(r=>r.asset.properties.building_materials||r.asset.properties.roof_material).length,areaWeightedDamage:modelledArea>0?withDamage.reduce((n,r)=>n+r.damageRatio!*r.footprint,0)/modelledArea:null};
}
