export type FieldGrid={nx:number;ny:number;lon0:number;lat0:number;spacing:number;bytes:{wind:Uint8Array;rain:Uint8Array;u:Uint8Array;v:Uint8Array}};
export function sampleField(data:FieldGrid,step:number,lat:number,lon:number,lane:'wind'|'rain'|'u'|'v'):number|null {
 const gx=(lon-data.lon0)/data.spacing,gy=(lat-data.lat0)/data.spacing;if(gx<0||gy<0||gx>data.nx-1||gy>data.ny-1)return null;
 const x=Math.min(data.nx-2,Math.floor(gx)),y=Math.min(data.ny-2,Math.floor(gy)),tx=gx-x,ty=gy-y,base=step*data.nx*data.ny;
 const points=[[x,y,(1-tx)*(1-ty)],[x+1,y,tx*(1-ty)],[x,y+1,(1-tx)*ty],[x+1,y+1,tx*ty]];let total=0;
 for(const [px,py,weight] of points){if(weight<=1e-8)continue;const value=data.bytes[lane][base+py*data.nx+px];if(value===undefined||value===255)return null;total+=(lane==='rain'?value/2:lane==='u'||lane==='v'?value-128:value)*weight}return total;
}
const windStops:[number,number,number,number][]=[[0,241,250,252],[12,163,235,237],[25,43,221,166],[40,91,226,54],[55,230,230,48],[70,255,164,39],[88,244,69,53],[110,231,48,120],[135,189,42,209],[165,99,42,196],[200,62,69,173]];
const rainStops:[number,number,number,number][]=[[0,235,245,248],[1,145,220,239],[5,55,163,226],[15,60,105,221],[30,133,64,210],[60,215,53,155],[100,249,107,154]];
export function fieldColor(value:number,layer:'wind'|'rain'):[number,number,number] {
 const stops=layer==='wind'?windStops:rainStops;if(value<=stops[0][0])return stops[0].slice(1) as [number,number,number];
 for(let i=1;i<stops.length;i++)if(value<=stops[i][0]){const a=stops[i-1],b=stops[i],t=(value-a[0])/(b[0]-a[0]);return [1,2,3].map(j=>Math.round(a[j]+(b[j]-a[j])*t)) as [number,number,number]}
 return stops.at(-1)!.slice(1) as [number,number,number];
}
