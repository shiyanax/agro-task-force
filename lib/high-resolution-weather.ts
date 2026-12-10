import type {WeatherGrid} from './weather-grid';
export function localGridBounds(raw:string){
 const b=raw.split(',').map(Number);if(b.length!==4||b.some(x=>!Number.isFinite(x))||b[0]<70||b[2]>76||b[1]<-2||b[3]>9||b[0]>=b[2]||b[1]>=b[3])throw Error('Choose a Maldivian island.');
 const west=Math.floor(b[0]*10),south=Math.floor(b[1]*10),east=Math.ceil(b[2]*10),north=Math.ceil(b[3]*10),nx=east-west+1,ny=north-south+1;
 if(nx<2||ny<2||nx*ny>100)throw Error('Zoom closer to load the 9 km forecast.');
 return {lon0:west/10,lat0:south/10,nx,ny,spacing:.1};
}
export function packLocalForecast(points:any[],shape:ReturnType<typeof localGridBounds>,now:number):WeatherGrid{
 const count=shape.nx*shape.ny;if(points.length!==count)throw Error('Incomplete detailed forecast.');
 const first=Math.round(now/10800000)*10800,times=Array.from({length:25},(_,i)=>new Date((first+i*10800)*1000).toISOString());
 const wind=new Uint8Array(count*25).fill(255),gust=new Uint8Array(count*25).fill(255),rain=new Uint8Array(count*25).fill(255),u=new Uint8Array(count*25).fill(255),v=new Uint8Array(count*25).fill(255);
 const byte=(value:number)=>Number.isFinite(value)&&value>=0&&value<=254?Math.round(value):255;
 points.forEach((p,index)=>{if(p.hourly_units?.wind_speed_10m!=='km/h'||p.hourly_units?.wind_gusts_10m!=='km/h'||p.hourly_units?.precipitation!=='mm'||p.hourly_units?.wind_direction_10m!=='°'||!Array.isArray(p.hourly?.time))throw Error('Unexpected detailed forecast units.');
  const h=p.hourly,lookup=new Map<number,number>(h.time.map((t:number,i:number)=>[t,i]));
  times.forEach((time,step)=>{const stamp=Date.parse(time)/1000,i=lookup.get(stamp),at=step*count+index;if(i===undefined)return;
   const speed=h.wind_speed_10m?.[i],g=h.wind_gusts_10m?.[i],direction=h.wind_direction_10m?.[i];
   if(typeof speed==='number'&&speed>=0){wind[at]=byte(speed);if(typeof direction==='number'&&direction>=0&&direction<=360){const radians=direction*Math.PI/180;u[at]=byte(-speed*Math.sin(radians)+128);v[at]=byte(-speed*Math.cos(radians)+128);}}
   if(typeof g==='number'&&g>=0)gust[at]=byte(g);
   const hours=[stamp-7200,stamp-3600,stamp].map(t=>{const j=lookup.get(t);return j===undefined?null:h.precipitation?.[j]});if(hours.every(x=>typeof x==='number'&&x>=0))rain[at]=byte(hours.reduce((a,b)=>a+b,0)*2);
  });
 });
 if(wind.every(value=>value===255))throw Error('No valid detailed wind forecast.');
 const encoded=(bytes:Uint8Array)=>Buffer.from(bytes).toString('base64');
 return {...shape,times,wind:encoded(wind),gust:encoded(gust),rain:encoded(rain),u:encoded(u),v:encoded(v),model_run:'',updated_at:new Date(now).toISOString(),fetched_at:new Date(now).toISOString(),timestamp_kind:'retrieved',resolution_km:9,source:'ECMWF IFS HRES ~9 km via Open-Meteo · sampled on a 0.1° display grid (CC BY 4.0)'};
}
