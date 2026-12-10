export const photoBucket='call-photos';
export const maxPhotoSize=50*1024*1024;
const extensions:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif'};
export function photoFileInfo(file:{name:string;type:string;size:number}){
 const fallback:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',heic:'image/heic',heif:'image/heif'};
 const type=file.type||fallback[file.name.split('.').at(-1)?.toLowerCase()||''];if(!extensions[type])throw new Error(`${file.name}: choose a JPEG, PNG, WebP, GIF or HEIC/HEIF photo.`);if(file.size<=0)throw new Error(`${file.name} is empty.`);if(file.size>maxPhotoSize)throw new Error(`${file.name} exceeds the storage bucket's 50 MB per-photo limit.`);return {type,extension:extensions[type]};
}
