export const atolls = ['Haa Alif','Haa Dhaalu','Shaviyani','Noonu','Raa','Baa','Lhaviyani','Kaafu','Alif Alif','Alif Dhaalu','Vaavu','Meemu','Faafu','Dhaalu','Thaa','Laamu','Gaafu Alif','Gaafu Dhaalu','Gnaviyani','Addu'];
export const stages = ['Seed and germination','Seedling','Vegetative growth','Budding','Flowering and pollination','Fruiting and ripening','Harvesting'];
export type CropRecord={name:string;stage:string;condition:string};
export type CallPhoto={id:string;path:string;name:string;content_type:string;created_at:string};
export type Call = {id:string;caller_name:string;atoll:string;island:string;mobile:string;land_size:number|null;land_unit:string;crops:CropRecord[];assistance_types:string[];assistance_details:string;staff:string;status:string;priority:string;notes:string;source:'3CX';call_reference:string;agent_extension:string;created_at:string;updated_at:string;legacy_imported:boolean;photos:CallPhoto[]};
export type Shift = {id:string;staff:string;date:string;start:string;end:string};
export const locations = atolls.map((name,i)=>({name,latitude:[6.85,6.62,6.15,5.85,5.65,5.12,5.37,4.42,4.08,3.55,3.47,2.92,3.2,2.68,2.2,1.92,.73,.43,-.29,-.63][i],longitude:[73.15,73.05,73.1,73.3,72.95,72.97,73.5,73.5,72.85,72.85,73.5,73.5,72.92,72.92,73.12,73.4,73.4,73.05,73.42,73.15][i]}));
