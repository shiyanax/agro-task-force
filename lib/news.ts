export function isKaaniRelated(title:string,url:string,description='') {
 // Require the cyclone name; generic weather and politics articles are excluded.
 const text=(title+' '+url+' '+description).normalize('NFKC');
 return /(?:^|[^a-z])kaani(?:[^a-z]|$)/i.test(text)||/ކާނި|ކާނީ/.test(text);
}
export function plainText(value:unknown):string{return String(value??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()}
