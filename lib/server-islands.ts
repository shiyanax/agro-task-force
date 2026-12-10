import {inflateSync} from 'node:zlib';
import {decodeIslands,nameIslands} from './island-geometry';
export async function loadIslandShapes(){
 const r=await fetch('https://storm.msro.mv/islands.txt',{next:{revalidate:86400},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('Island outlines unavailable');
 const shapes=decodeIslands(inflateSync(Buffer.from((await r.text()).trim(),'base64'),{maxOutputLength:10000000}));
 try{const c=await fetch('https://storm.msro.mv/is_isl.txt',{next:{revalidate:86400},signal:AbortSignal.timeout(10000)});if(c.ok){const b=inflateSync(Buffer.from((await c.text()).trim(),'base64'),{maxOutputLength:10000000});const n=b.readUInt32LE(0);if(n>b.length-4)throw new Error();const h=JSON.parse(b.subarray(4,4+n).toString('utf8'));if(Array.isArray(h.islands))nameIslands(shapes,h.islands)}}catch{}
 return shapes;
}
