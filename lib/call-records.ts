import {atolls,stages,type Call,type CropRecord} from './data';
export const assistanceTypes=['Storm damage assessment','Flooding / drainage support','Seeds / seedlings','Fertilizer / farm inputs','Crop growing advice','Pest / disease support','Farm recovery','Other'];
export const cropStages=[...stages,'Not yet confirmed'];
export const cropConditions=['Healthy','Affected by storm','Damaged','Crop lost','Not yet assessed'];
export const landUnits=['m²','sq ft','acres','hectares'];
export const callStatuses=['Open','Follow-up required','Resolved'];
export const callPriorities=['Normal','Urgent'];
export type CallInput=Omit<Call,'id'|'created_at'|'updated_at'|'legacy_imported'|'photos'>;
export function parseCallForm(data:FormData):CallInput{
 const text=(name:string)=>String(data.get(name)||'').trim();
 const required=(name:string,label:string)=>{const value=text(name);if(!value)throw new Error(label+' is required.');return value};
 const caller_name=required('caller_name','Caller name'),atoll=required('atoll','Atoll'),island=required('island','Island'),mobile=required('mobile','Mobile number'),staff=required('staff','Staff member');
 if(!atolls.includes(atoll))throw new Error('Choose a valid atoll.');
 if(!/^\+?[\d\s()-]+$/.test(mobile)||mobile.replace(/\D/g,'').length<7||mobile.replace(/\D/g,'').length>15)throw new Error('Enter a valid mobile number (7–15 digits).');
 const unknown=data.get('land_unknown')==='yes';const size=text('land_size'),land_size=unknown?null:Number(size);if(!unknown&&(!size||!Number.isFinite(land_size)||land_size<0))throw new Error('Enter the farm size, or mark it not yet confirmed.');
 const land_unit=required('land_unit','Farm-size unit');if(!landUnits.includes(land_unit))throw new Error('Choose a valid farm-size unit.');
 const count=Number(text('crop_count'));if(!Number.isInteger(count)||count<1||count>20)throw new Error('Add at least one crop (maximum 20).');
 const crops:CropRecord[]=Array.from({length:count},(_,i)=>{const name=required(`crop_name_${i}`,'Crop name'),stage=required(`crop_stage_${i}`,'Crop stage'),condition=required(`crop_condition_${i}`,'Crop condition');if(!cropStages.includes(stage)||!cropConditions.includes(condition))throw new Error('Choose a valid crop stage and condition.');return {name,stage,condition}});
 const types=[...new Set(data.getAll('assistance_types').map(String))];if(!types.length||types.some(t=>!assistanceTypes.includes(t)))throw new Error('Select at least one assistance type.');
 const status=required('status','Call status'),priority=required('priority','Priority');if(!callStatuses.includes(status)||!callPriorities.includes(priority))throw new Error('Choose a valid call status and priority.');
 return {caller_name,atoll,island,mobile,land_size,land_unit,crops,assistance_types:types,assistance_details:required('assistance_details','Assistance details'),staff,status,priority,notes:text('notes'),source:'3CX',call_reference:text('call_reference'),agent_extension:text('agent_extension')};
}
export function migrateLegacyCalls(calls:any[],legacyPeople:any[]=[]):Call[]{return calls.map(c=>{if(c.caller_name&&Array.isArray(c.crops))return {...c,photos:c.photos||[]} as Call;const p=legacyPeople.find(f=>f.id===c.farmer_id)||{};const name=[p.first_name,p.last_name].filter(Boolean).join(' ');return {id:c.id,caller_name:name||'Not recorded',atoll:p.atoll||'Not recorded',island:p.island||'Not recorded',mobile:p.mobile||'Not recorded',land_size:typeof p.land_size==='number'?p.land_size:null,land_unit:'m²',crops:[{name:p.crop||'Not recorded',stage:cropStages.includes(p.stage)?p.stage:'Not yet confirmed',condition:'Not yet assessed'}],assistance_types:['Other'],assistance_details:c.notes||'Legacy call: assistance details need review.',staff:c.staff||'Not recorded',status:callStatuses.includes(c.status)?c.status:'Open',priority:'Normal',notes:c.notes||'',source:'3CX',call_reference:'',agent_extension:'',created_at:c.created_at,updated_at:c.created_at,legacy_imported:true,photos:[]}})}
export function callMatches(call:Call,query:string){return [call.caller_name,call.mobile,call.atoll,call.island,call.staff,call.status,call.priority,call.call_reference,call.assistance_details,call.notes,...call.assistance_types,...call.crops.flatMap(c=>[c.name,c.stage,c.condition])].join(' ').toLowerCase().includes(query.trim().toLowerCase())}
