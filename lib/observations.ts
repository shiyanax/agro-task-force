export type Station={id:string;name:string;latitude:number;longitude:number};
export type Observation=Station&{measured_at:string;wind:number|null;direction:number|null;rain_1h:number|null;distance_km:number;stale:boolean};
export function distanceKm(lat:number,lon:number,otherLat:number,otherLon:number){const radians=(d:number)=>d*Math.PI/180;const a=Math.sin(radians(otherLat-lat)/2)**2+Math.cos(radians(lat))*Math.cos(radians(otherLat))*Math.sin(radians(otherLon-lon)/2)**2;return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));}
export function normalizeObservation(raw:any,lat:number,lon:number,now=Date.now()):Observation|null{
 const station=raw?.station,current=raw?.current;if(current?.source!=='observation'||!station||current.station?.id!==station.id||!Number.isFinite(station.latitude)||!Number.isFinite(station.longitude)||typeof station.name!=='string'||!Number.isFinite(Date.parse(station.measured_at)))return null;
 const measured=Date.parse(station.measured_at);if(measured>now+10*60000)return null;
 const factors:Record<string,number>={'mph':1.609344,'km/h':1,'knots':1.852,'kt':1.852,'m/s':3.6};const factor=factors[current.units?.wind_speed];
 const wind=typeof station.wind_speed==='number'&&station.wind_speed>=0&&factor?station.wind_speed*factor:null;
 const rain=current.units?.rain_1h==='mm'&&typeof station.rain==='number'&&station.rain>=0?station.rain:null;
 return {id:String(station.id),name:station.name,latitude:station.latitude,longitude:station.longitude,measured_at:new Date(measured).toISOString(),wind,direction:typeof station.wind_direction==='number'&&station.wind_direction>=0&&station.wind_direction<=360?station.wind_direction:null,rain_1h:rain,distance_km:distanceKm(lat,lon,station.latitude,station.longitude),stale:now-measured>90*60000};
}
