import type {FieldGrid} from './map-field';
export const relativeWindColors=['#2374e1','#00b8b0','#63c83b','#ffe119','#ff8800','#ed2525'];
export type WindScale={min:number;max:number};
// Fixed Maldives extent: panning/zooming never rescales the legend.
export function relativeWindScale(grid:FieldGrid,step:number,lane:'wind'|'gust'):WindScale|null{
 const bytes=grid.bytes[lane];if(!bytes)return null;let min=Infinity,max=-Infinity;
 for(let y=0;y<grid.ny;y++)for(let x=0;x<grid.nx;x++){const lat=grid.lat0+y*grid.spacing,lon=grid.lon0+x*grid.spacing;if(lat< -1||lat>7.5||lon<70||lon>75.5)continue;const v=bytes[step*grid.nx*grid.ny+y*grid.nx+x];if(v===undefined||v===255)continue;min=Math.min(min,v);max=Math.max(max,v);}
 return Number.isFinite(min)?{min,max}:null;
}
export function relativeWindColor(value:number|null,scale:WindScale|null){if(value===null||!Number.isFinite(value)||!scale)return '#64748b';if(scale.max===scale.min)return relativeWindColors[2];const i=Math.max(0,Math.min(5,Math.floor((value-scale.min)/(scale.max-scale.min)*6)));return relativeWindColors[i];}
export function relativeWindBands(scale:WindScale|null){if(!scale)return [];if(scale.min===scale.max)return [{color:relativeWindColors[2],min:scale.min,max:scale.max}];return relativeWindColors.map((color,i)=>({color,min:scale.min+(scale.max-scale.min)*i/6,max:scale.min+(scale.max-scale.min)*(i+1)/6}));}
