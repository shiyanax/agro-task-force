export type IslandShape={type:'Feature';properties:{name:string;lat:number;lon:number};geometry:{type:'Polygon';coordinates:number[][][]}};
export function decodeIslands(bytes:Uint8Array):IslandShape[]{
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(bytes.length<4)throw new Error('Missing island geometry');const n=view.getUint32(0,true);if(n<1||n>10000||bytes.length<4+n*12)throw new Error('Invalid island geometry');
 const counts=Array.from({length:n},(_,i)=>view.getUint32(4+i*4,true));let offset=4+n*12;
 const shapes: IslandShape[]=[];
 for(let i=0;i<n;i++){
  const count=counts[i];if(count<3||count>100000||offset+(count-1)*4>bytes.length)throw new Error('Invalid island ring');
  let x=view.getInt32(4+n*4+i*8,true),y=view.getInt32(8+n*4+i*8,true);const ring=[[x/1e5,y/1e5]];
  for(let j=1;j<count;j++){x+=view.getInt16(offset,true);y+=view.getInt16(offset+2,true);offset+=4;ring.push([x/1e5,y/1e5])}
  if(ring.some(([lon,lat])=>lon<70||lon>75||lat< -2||lat>9))throw new Error('Island ring outside Maldives');
  if(ring.at(-1)![0]!==ring[0][0]||ring.at(-1)![1]!==ring[0][1])ring.push([...ring[0]]);
  // Use an on-land boundary sample rather than inventing sub-island forecast precision.
  shapes.push({type:'Feature',properties:{name:'Island',lon:ring[0][0],lat:ring[0][1]},geometry:{type:'Polygon',coordinates:[ring]}});
 }
 if(offset!==bytes.length)throw new Error('Unexpected island geometry format');return shapes;
}
export function nameIslands(shapes:IslandShape[],catalogue:any[]) {
 const points=catalogue.filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&Number.isFinite(p[4])&&Number.isFinite(p[5]));
 for(const shape of shapes){const ring=shape.geometry.coordinates[0],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
  for(const p of points){const x=p[5],y=p[4];if(x<left||x>right||y<bottom||y>top)continue;let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}if(inside){shape.properties={name:p[0],lat:y,lon:x};break}}
 }return shapes;
}
