import type {Shift} from './data';
export const rosterDate='2026-12-10';
export const rosterEndDate='2026-12-13';
export const rosterDates=['2026-12-10','2026-12-11','2026-12-12','2026-12-13'];
export const hotlineStaff=['Linaf','Ibrahim Shiyam','Najah','Najib','Nadheem','Ali Waheed','Saeed','Yoosuf','Shan','Faroug','Lishan','Aijaz'];
export const suppliedRoster:Shift[]=rosterDates.flatMap(date=>hotlineStaff.map((staff,index)=>({id:`${date.replaceAll('-','')}-0000-4000-8000-${String(index+1).padStart(12,'0')}`,staff,date,start:`${String(index*2).padStart(2,'0')}:00`,end:`${String(index*2+2).padStart(2,'0')}:00`})));
export function timeMinutes(time:string){const parts=time.split(':').map(Number);return parts[0]*60+parts[1]+(parts[2]||0)/60}
export function displayShiftTime(time:string){return time.slice(0,5)}
export function backupForShift(shifts:Shift[],shift:Shift):string|null{
 const day=shifts.filter(s=>s.date===shift.date).sort((a,b)=>timeMinutes(a.start)-timeMinutes(b.start)||a.id.localeCompare(b.id));
 const index=day.findIndex(s=>s.id===shift.id);if(index<0)return null;
 for(let offset=1;offset<day.length;offset++){const candidate=day[(index+offset)%day.length];if(candidate.staff!==shift.staff)return candidate.staff;}
 return null;
}
export function overlaps(a:Shift,b:Shift){return a.date===b.date&&timeMinutes(a.start)<timeMinutes(b.end)&&timeMinutes(a.end)>timeMinutes(b.start)}
export function mergeSuppliedRoster(existing:Shift[]){const added:Shift[]=[],conflicts:Shift[]=[];for(const shift of suppliedRoster){const same=existing.some(s=>s.date===shift.date&&s.staff===shift.staff&&timeMinutes(s.start)===timeMinutes(shift.start)&&timeMinutes(s.end)===timeMinutes(shift.end));if(same)continue;if(existing.some(s=>overlaps(s,shift)))conflicts.push(shift);else added.push(shift)}return {shifts:[...existing,...added],added,conflicts}}
export function shiftInstant(shift:Shift,part:'start'|'end'){return Date.parse(shift.date+'T00:00:00+05:00')+timeMinutes(shift[part])*60000}
export function dutyAt(shifts:Shift[],now:number){const sorted=[...shifts].sort((a,b)=>shiftInstant(a,'start')-shiftInstant(b,'start'));return {current:sorted.find(s=>shiftInstant(s,'start')<=now&&now<shiftInstant(s,'end'))||null,next:sorted.find(s=>shiftInstant(s,'start')>now)||null}}
