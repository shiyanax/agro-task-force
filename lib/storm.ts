export type StormPoint = {lat:number;lon:number;time:string;wind:number|null;source:string};
export type StormData = {
 name:string;updated_at:string;fetched_at:string;observations:StormPoint[];forecast:StormPoint[];
 wind_averaging:'1-minute'|null;forecast_reference:string;forecast_source:string;motion:{degrees:number;kmh:number}|null;
 source_url:string;
};
function timestamp(value:unknown):string {
 if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw new Error('Missing or invalid storm timestamp');
 return new Date(value).toISOString();
}
function coordinate(value:unknown,limit:number):number {
 if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>limit)throw new Error('Invalid storm coordinates');
 return value;
}
function runTime(run:unknown):number {
 if(typeof run!=='string'||!/^\d{10}$/.test(run))throw new Error('Invalid forecast reference');
 const iso=`${run.slice(0,4)}-${run.slice(4,6)}-${run.slice(6,8)}T${run.slice(8,10)}:00:00Z`;
 const time=Date.parse(iso);if(!Number.isFinite(time))throw new Error('Invalid forecast reference');return time;
}
// JTWC winds are knots in observations and already converted to km/h in MSRO forecast rows.
export function normalizeStorm(raw:any,fixes:any,now=new Date()):StormData {
 const rows=raw?.fc?.jtwcf;
 if(!Array.isArray(fixes?.fixes)||!fixes.fixes.length||fixes.fixes.length>1000||!Array.isArray(rows?.members?.[0])||!rows.members[0].length||rows.members[0].length>300)throw new Error('Storm feed format has changed');
 const reference=runTime(rows.run);
 const observations:StormPoint[]=fixes.fixes.map((p:any)=>({lat:coordinate(p.lat,90),lon:coordinate(p.lon,180),time:timestamp(p.t),wind:/^\d+(\.\d+)?$/.test(String(p.kt))?Math.round(Number(p.kt)*1.852):null,source:String(p.src||'JTWC via MSRO')})).sort((a:StormPoint,b:StormPoint)=>Date.parse(a.time)-Date.parse(b.time));
 const forecast:StormPoint[]=rows.members[0].map((p:any)=>{
 if(!Array.isArray(p)||!Number.isFinite(p[0])||p[0]<0||p[0]>500)throw new Error('Invalid forecast step');
 return {lat:coordinate(p[1],90),lon:coordinate(p[2],180),time:new Date(reference+p[0]*3600000).toISOString(),wind:typeof p[3]==='number'&&Number.isFinite(p[3])&&p[3]>=0?p[3]:null,source:'JTWC forecast via MSRO'};
 }).sort((a:StormPoint,b:StormPoint)=>Date.parse(a.time)-Date.parse(b.time));
 const motion=rows.motion;
 return {wind_averaging:rows.wind==='1min'?'1-minute':null,name:String(fixes.name||'Cyclone'),updated_at:timestamp(raw.updated),fetched_at:now.toISOString(),observations,forecast,forecast_reference:new Date(reference).toISOString(),forecast_source:String(rows.src||'JTWC forecast via MSRO'),motion:motion&&Number.isFinite(motion.deg)&&motion.deg>=0&&motion.deg<=360&&Number.isFinite(motion.kmh)&&motion.kmh>=0?{degrees:motion.deg,kmh:motion.kmh}:null,source_url:'https://storm.msro.mv/'};
}
export function stormAge(data:StormData,now=Date.now()) {
 return {observationStale:now-Date.parse(data.observations.at(-1)!.time)>9*3600000,forecastStale:now-Date.parse(data.forecast_reference)>18*3600000||now>Date.parse(data.forecast.at(-1)!.time),feedStale:now-Date.parse(data.updated_at)>6*3600000};
}
