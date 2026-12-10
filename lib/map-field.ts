export type FieldGrid={nx:number;ny:number;lon0:number;lat0:number;spacing:number;bytes:{gust?:Uint8Array;wind:Uint8Array;rain:Uint8Array;u:Uint8Array;v:Uint8Array}};
export function sampleField(data:FieldGrid,step:number,lat:number,lon:number,lane:'wind'|'gust'|'rain'|'u'|'v'):number|null {
 const gx=(lon-data.lon0)/data.spacing,gy=(lat-data.lat0)/data.spacing;if(gx<0||gy<0||gx>data.nx-1||gy>data.ny-1)return null;
 const x=Math.min(data.nx-2,Math.floor(gx)),y=Math.min(data.ny-2,Math.floor(gy)),tx=gx-x,ty=gy-y,base=step*data.nx*data.ny;
 const points=[[x,y,(1-tx)*(1-ty)],[x+1,y,tx*(1-ty)],[x,y+1,(1-tx)*ty],[x+1,y+1,tx*ty]];let total=0;
 for(const [px,py,weight] of points){if(weight<=1e-8)continue;const value=data.bytes[lane]?.[base+py*data.nx+px];if(value===undefined||value===255)return null;total+=(lane==='rain'?value/2:lane==='u'||lane==='v'?value-128:value)*weight}return total;
}
const windStops:[number,number,number,number][]=[[0,65,225,255],[20,0,200,150],[40,255,225,25],[62,255,107,0],[88,242,30,45],[110,218,0,180],[135,125,25,225],[165,77,12,160],[200,52,0,105]];
const rainStops:[number,number,number,number][]=[[0,120,230,255],[5,0,155,255],[15,45,65,230],[30,140,20,230],[60,235,0,140],[100,160,0,75]];
export function fieldColor(value:number,layer:'wind'|'rain'):[number,number,number] {
 const stops=layer==='wind'?windStops:rainStops;if(value<=stops[0][0])return stops[0].slice(1) as [number,number,number];
 for(let i=1;i<stops.length;i++)if(value<=stops[i][0]){const a=stops[i-1],b=stops[i],t=(value-a[0])/(b[0]-a[0]);return [1,2,3].map(j=>Math.round(a[j]+(b[j]-a[j])*t)) as [number,number,number]}
 return stops.at(-1)!.slice(1) as [number,number,number];
}
