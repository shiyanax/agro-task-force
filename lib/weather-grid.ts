export type WeatherGrid = {
 nx:number;ny:number;lon0:number;lat0:number;spacing:number;times:string[];
 gust?:string;resolution_km?:number;timestamp_kind?:'retrieved';wind:string;rain:string;u:string;v:string;updated_at:string;fetched_at:string;model_run:string;source:string;
};
export type Exposure = 'severe'|'high'|'elevated'|'lower'|'unknown';
// Operational screening thresholds, not MMS warning categories or confirmed damage.
export function exposure(wind:number|null,rain:number|null):Exposure {
 if(wind!==null&&wind>=88||rain!==null&&rain>=60)return 'severe';
 if(wind!==null&&wind>=62||rain!==null&&rain>=30)return 'high';
 if(wind!==null&&wind>=40||rain!==null&&rain>=15)return 'elevated';
 return wind===null||rain===null?'unknown':'lower';
}
export function validateGrid(meta:any) {
 if(!Number.isInteger(meta.nx)||!Number.isInteger(meta.ny)||!Number.isInteger(meta.T)||meta.nx<2||meta.ny<2||meta.T<1||meta.T>200||meta.nx*meta.ny>50000||!Number.isFinite(meta.d)||meta.d<=0||meta.d>5||!Number.isFinite(meta.lat0)||!Number.isFinite(meta.lon0)||Math.abs(meta.lat0)>90||Math.abs(meta.lon0)>180||!/^\d{10}$/.test(meta.base))throw new Error('Unsupported weather grid');
 const run=`${meta.base.slice(0,4)}-${meta.base.slice(4,6)}-${meta.base.slice(6,8)}T${meta.base.slice(8,10)}:00:00Z`;
 if(!Number.isFinite(Date.parse(run)))throw new Error('Invalid model run');
 return {nx:meta.nx as number,ny:meta.ny as number,steps:meta.T as number,run};
}
export function extractLanes(meta:any,wind:Uint8Array,rain:Uint8Array,now:number) {
 const {nx,ny,steps,run}=validateGrid(meta);const count=nx*ny;
 if(wind.length!==steps*4*count||rain.length!==steps*2*count)throw new Error('Weather grid length mismatch');
 const reference=Date.parse(run);const first=Math.max(0,Math.min(steps-1,Math.round((now-reference)/10800000)));
 const end=Math.min(steps,first+25),times=Array.from({length:end-first},(_,i)=>new Date(reference+(first+i)*10800000).toISOString());
 const lane=(bytes:Uint8Array,channels:number,index:number)=>{
  const out=new Uint8Array(times.length*count);
  for(let i=first;i<end;i++)out.set(bytes.subarray((i*channels+index)*count,(i*channels+index+1)*count),(i-first)*count);
  return out;
 };
 return {times,model_run:run,wind:lane(wind,4,2),rain:lane(rain,2,0),u:lane(wind,4,0),v:lane(wind,4,1)};
}
