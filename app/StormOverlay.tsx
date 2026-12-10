'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type * as Leaflet from 'leaflet';
import {stormAge,type StormData,type StormPoint} from '../lib/storm';
import {formatSpeed,type WindUnit} from '../lib/map-units';
const format=(time:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Indian/Maldives'}).format(new Date(time))+' MVT';
const directions=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
export default function StormOverlay({map,lib,time,compact=false,windUnit='kmh'}:{map:Leaflet.Map;lib:typeof Leaflet;time?:string;compact?:boolean;windUnit?:WindUnit}) {
 const [data,setData]=useState<StormData|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[visible,setVisible]=useState(true),[step,setStep]=useState(0),[clock,setClock]=useState(Date.now());
 const group=useRef<Leaflet.LayerGroup|null>(null),busy=useRef(false),mounted=useRef(true);
 const refresh=useCallback(async()=>{
  if(busy.current)return;busy.current=true;setLoading(true);
  try {const r=await fetch('/api/storm',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error);if(!mounted.current)return;setData(d);setError('');setClock(Date.now());setStep(current=>Math.min(current,d.forecast.length-1))}
  catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Unable to load storm updates')}
  finally{busy.current=false;if(mounted.current)setLoading(false)}
 },[]);
 useEffect(()=>{mounted.current=true;refresh();const timer=setInterval(()=>{if(!document.hidden)refresh()},600000);const ageTimer=setInterval(()=>setClock(Date.now()),60000);const resume=()=>{if(!document.hidden)refresh()};document.addEventListener('visibilitychange',resume);return()=>{mounted.current=false;clearInterval(timer);clearInterval(ageTimer);document.removeEventListener('visibilitychange',resume)}},[refresh]);
 useEffect(()=>{if(!data||!time)return;const target=Date.parse(time);let nearest=0;for(let i=1;i<data.forecast.length;i++)if(Math.abs(Date.parse(data.forecast[i].time)-target)<Math.abs(Date.parse(data.forecast[nearest].time)-target))nearest=i;setStep(nearest)},[data,time]);
 useEffect(()=>{if(!map.getPane('storm')){map.createPane('storm');map.getPane('storm')!.style.zIndex='450'}const g=lib.layerGroup().addTo(map);group.current=g;return()=>{g.remove();group.current=null}},[map,lib]);
 useEffect(()=>{
  const g=group.current;if(!g)return;g.clearLayers();if(!data||!visible)return;
  const age=stormAge(data,clock),last=data.observations.at(-1)!;
  const text=(point:StormPoint,title:string)=>{const box=document.createElement('div');const strong=document.createElement('strong');strong.textContent=title;box.append(strong,document.createElement('br'),`${format(point.time)} · ${point.lat}°N, ${point.lon}°E`,document.createElement('br'),point.wind===null?'Wind unavailable':`Sustained wind ${formatSpeed(point.wind,windUnit)}`,document.createElement('br'),point.source);return box};
  const observed=lib.polyline(data.observations.map(p=>[p.lat,p.lon] as [number,number]),{color:age.observationStale?'#737b82':'#244a55',weight:3,pane:'storm'}).addTo(g);observed.bindTooltip('Observed path · JTWC via MSRO');
  lib.marker([last.lat,last.lon],{pane:'storm',icon:lib.divIcon({className:'cyclone-marker',html:'<span aria-hidden="true">🌀</span>',iconSize:[38,38],iconAnchor:[19,19]})}).addTo(g).bindPopup(text(last,`${data.name} · last reported position${age.observationStale?' (stale)':''}`)).bindTooltip(`Last reported: ${format(last.time)}`,{direction:'top',offset:[0,-18]});
  const color=age.forecastStale?'#82858a':'#a33a75';
  lib.polyline(data.forecast.map(p=>[p.lat,p.lon] as [number,number]),{color,weight:3,dashArray:'8 7',pane:'storm'}).addTo(g).bindTooltip('JTWC forecast path · not an impact boundary');
  data.forecast.forEach((p,i)=>{
   lib.circleMarker([p.lat,p.lon],{radius:4,color,fillColor:'#fff',fillOpacity:1,weight:2,pane:'storm'}).addTo(g).bindPopup(text(p,`Forecast +${Math.round((Date.parse(p.time)-Date.parse(data.forecast_reference))/3600000)}h${age.forecastStale?' (stale)':''}`));
   if(i>0){const prev=data.forecast[i-1];const mid:[number,number]=[(prev.lat+p.lat)/2,(prev.lon+p.lon)/2];const angle=Math.atan2((p.lon-prev.lon)*Math.cos(mid[0]*Math.PI/180),p.lat-prev.lat)*180/Math.PI;lib.marker(mid,{pane:'storm',interactive:false,icon:lib.divIcon({className:'track-direction',html:`<span style="color:${color};transform:rotate(${angle}deg)">▲</span>`,iconSize:[20,20],iconAnchor:[10,10]})}).addTo(g)}
  });
  const point=data.forecast[step];if(point)lib.circleMarker([point.lat,point.lon],{radius:10,color,fillColor:color,fillOpacity:.6,weight:3,pane:'storm'}).addTo(g).bindTooltip(`Forecast: ${format(point.time)}`,{permanent:true,direction:'bottom',offset:[0,13],className:'forecast-time-label'}).bindPopup(text(point,'Selected forecast position'));

 },[data,visible,step,clock,map,lib,windUnit]);
 const age=data?stormAge(data,clock):null,last=data?.observations.at(-1),point=data?.forecast[step];
 return <details className={compact?"storm-panel storm-card":"storm-panel"} open={compact?undefined:true}><summary className="storm-summary"><span className="storm-symbol">🌀</span><span><strong>{data?.name||'Storm updates'}</strong><small>{last?`Last observed ${format(last.time)}`:loading?'Loading storm reports…':'Updates unavailable'}</small></span><span className="storm-expand">{error?'Update failed':age&&(age.observationStale||age.forecastStale||age.feedStale)?'Older report':'Details'}</span></summary><div className="storm-card-body"><div className="storm-title"><div><span className="storm-kicker">STORM UPDATES</span><h3>{data?.name||'Kaani · loading storm reports'}</h3></div><div className="storm-buttons"><button onClick={()=>setVisible(v=>!v)} aria-pressed={visible}>{visible?'Hide track':'Show track'}</button><button onClick={refresh} disabled={loading}>{loading?'Updating…':'Refresh storm'}</button><button disabled={!last} onClick={()=>{if(last){setVisible(true);map.setView([last.lat,last.lon],7)}}}>Find storm</button></div></div>
 {error&&<p role="alert" className="storm-warning">{error}{data?' Previously loaded positions remain visible with their report times.':''}</p>}
 {age&&(age.observationStale||age.forecastStale||age.feedStale)&&<p role="status" className="storm-warning">Older reports: {age.observationStale?'last observation is over 9 hours old. ':''}{age.forecastStale?'Forecast is over 18 hours old or its time range has ended. ':''}{age.feedStale?'Source feed is over 6 hours old.':''} Check official MMS warnings.</p>}
 {data&&last&&<><div className="storm-facts"><span><strong>Last observed</strong>{format(last.time)}</span><span><strong>Sustained wind</strong>{last.wind===null?'Unavailable':formatSpeed(last.wind,windUnit)}</span><span><strong>Reported motion</strong>{data.motion?`${directions[Math.round(data.motion.degrees/22.5)%16]} · ${formatSpeed(data.motion.kmh,windUnit)}`:'Unavailable'}</span></div>{time?<p className="storm-source">Forecast point nearest map period: {point?format(point.time):'Unavailable'}. Move the map timeline to follow the track.</p>:<label className="forecast-slider">Forecast time · {point?format(point.time):'Unavailable'}<input aria-label="Forecast time" type="range" min="0" max={data.forecast.length-1} value={step} onChange={e=>setStep(Number(e.target.value))}/></label>}<div className="storm-legend"><span><i className="observed-line"/>Observed path</span><span><i className="forecast-line"/>Forecast movement</span><span>🌀 Last reported position</span><span>● Selected forecast time</span></div><p className="storm-source">JTWC via <a href={data.source_url} target="_blank" rel="noreferrer">MSRO Vona Storm</a> · Feed updated {format(data.updated_at)} · Checked {format(data.fetched_at)} · Checks every 10 minutes.</p><details><summary>Forecast source & limits</summary><p>{data.forecast_source}</p><p>Forecast reference: {format(data.forecast_reference)}. Forecast points show where the centre may move, not the full area affected. MSRO guidance is experimental. Follow <a href="https://v2.meteorology.gov.mv/alerts" target="_blank" rel="noreferrer">MMS official warnings</a>.</p></details></>}
 {!data&&!error&&<p>Fetching observed positions and forecast movement from MSRO…</p>}
 </div></details>
}
