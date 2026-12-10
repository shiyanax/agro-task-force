'use client';
import {useEffect,useState} from 'react';
import {ImagePlus,X} from 'lucide-react';
import {photoFileInfo} from '../lib/call-photos';
export default function PhotoPicker({files,onChange,disabled}:{files:File[];onChange:(files:File[])=>void;disabled:boolean}){
 const [previews,setPreviews]=useState<string[]>([]),[error,setError]=useState('');
 useEffect(()=>{const urls=files.map(f=>URL.createObjectURL(f));setPreviews(urls);return()=>urls.forEach(url=>URL.revokeObjectURL(url))},[files]);
 function select(list:FileList|null){if(!list)return;setError('');const accepted:File[]=[];const messages:string[]=[];for(const file of Array.from(list)){try{photoFileInfo(file);if(!files.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))accepted.push(file)}catch(e){messages.push((e as Error).message)}}onChange([...files,...accepted]);setError(messages.join(' '))}
 return <div className="photo-picker"><label className="pick-photo-button"><ImagePlus size={20}/><span>Add farm photos<small>Choose images sent by the caller, or take a photo on a supported device.</small></span><input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif" disabled={disabled} onChange={e=>{select(e.target.files);e.target.value=''}}/></label>{error&&<p className="photo-load-error" role="alert">{error}</p>}{files.length>0&&<div className="pending-photos">{files.map((file,i)=><div key={file.name+file.lastModified+i}>{previews[i]&&!/\.hei[cf]$/i.test(file.name)?<img src={previews[i]} alt={file.name}/>:<ImagePlus size={25}/>}<span>{file.name}</span><button type="button" disabled={disabled} aria-label={`Remove selected photo ${file.name}`} onClick={()=>onChange(files.filter((_f,j)=>j!==i))}><X size={15}/></button></div>)}</div>}<small>New photos are uploaded when the call record is saved.</small></div>
}
