'use client';
import {useEffect} from 'react';
import type * as Leaflet from 'leaflet';
import {sampleField,type FieldGrid} from '../lib/map-field';
export default function WindFlow({map,data,step,enabled}:{map:Leaflet.Map;data:FieldGrid;step:number;enabled:boolean}) {
 useEffect(()=>{
  if(!enabled||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const canvas=document.createElement('canvas');canvas.className='wind-flow-canvas';const pane=map.getPane('windFlow')||map.createPane('windFlow');pane.style.zIndex='320';pane.style.pointerEvents='none';pane.append(canvas);const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return}
  const mobile=window.matchMedia('(pointer:coarse)').matches;
  let width=0,height=0,id=0,previous=0,paused=false;
  type Particle={x:number;y:number;age:number;life:number};let particles:Particle[]=[];
  const spawn=():Particle=>({x:Math.random()*width,y:Math.random()*height,age:0,life:50+Math.random()*90});
  const reset=()=>{const size=map.getSize(),origin=map.containerPointToLayerPoint([0,0]);canvas.style.left=origin.x+'px';canvas.style.top=origin.y+'px';width=size.x;height=size.y;const ratio=Math.min(window.devicePixelRatio||1,mobile?1:2);canvas.width=width*ratio;canvas.height=height*ratio;canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(ratio,0,0,ratio,0,0);particles=Array.from({length:Math.min(mobile?450:1800,Math.max(120,Math.floor(width*height/(mobile?1800:850))))},spawn)};
  const startMove=()=>{paused=true;ctx.clearRect(0,0,width,height)};const endMove=()=>{reset();paused=false};reset();map.on('movestart zoomstart',startMove);map.on('moveend zoomend resize',endMove);
  const tick=(now:number)=>{id=requestAnimationFrame(tick);if(document.hidden||paused){previous=now;return}if(previous&&now-previous<(mobile?33:16))return;const dt=previous?Math.min(2,(now-previous)/16.67):1;previous=now;
   ctx.globalCompositeOperation='destination-in';ctx.fillStyle='rgba(0,0,0,0.91)';ctx.fillRect(0,0,width,height);ctx.globalCompositeOperation='source-over';ctx.strokeStyle='rgba(19,45,63,0.55)';ctx.lineWidth=.85;ctx.beginPath();
   for(let i=0;i<particles.length;i++){const p=particles[i];if(p.age>p.life||p.x<0||p.y<0||p.x>width||p.y>height){particles[i]=spawn();continue}const latlon=map.containerPointToLatLng([p.x,p.y]);const u=sampleField(data,step,latlon.lat,latlon.lng,'u'),v=sampleField(data,step,latlon.lat,latlon.lng,'v');if(u===null||v===null||Math.hypot(u,v)<.5){particles[i]=spawn();continue}const magnitude=Math.hypot(u,v);const speed=(.5+Math.min(2.5,magnitude/14))*dt;const nextX=p.x+u/magnitude*speed,nextY=p.y-v/magnitude*speed;ctx.moveTo(p.x,p.y);ctx.lineTo(nextX,nextY);p.x=nextX;p.y=nextY;p.age+=dt}ctx.stroke();
  };id=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(id);map.off('movestart zoomstart',startMove);map.off('moveend zoomend resize',endMove);canvas.remove()};
 },[map,data,step,enabled]);return null;
}
