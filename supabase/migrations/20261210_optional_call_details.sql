-- Only caller name, mobile, atoll and island are mandatory for call intake.
create or replace function public.validate_call_record() returns trigger language plpgsql set search_path=public as $$
begin
 if jsonb_typeof(new.photos) <> 'array' then raise exception 'Photos must be an array'; end if;
 if exists(select 1 from jsonb_array_elements(new.photos) p where coalesce(p->>'path','') not like new.id::text || '/%' or coalesce(p->>'name','')='' or coalesce(p->>'id','')='') then raise exception 'Invalid call photo metadata'; end if;
 if tg_op='INSERT' and new.legacy_imported then raise exception 'New calls must include all caller details'; end if;
 if tg_op='UPDATE' and new.legacy_imported and not old.legacy_imported then raise exception 'A current call cannot be changed to a legacy record'; end if;
 if new.legacy_imported then return new; end if;
 if new.land_size<0 or new.land_unit not in ('m²','sq ft','acres','hectares') then raise exception 'Invalid farm size'; end if;
 if new.status not in ('Open','Follow-up required','Resolved') or new.priority not in ('Normal','Urgent') or new.source<>'3CX' then raise exception 'Invalid call handling details'; end if;
 if btrim(new.caller_name)='' or btrim(new.island)='' or btrim(new.atoll)='' then raise exception 'Caller name, atoll and island are required'; end if;
 if length(regexp_replace(new.mobile,'[^0-9]','','g')) not between 7 and 15 then raise exception 'A valid mobile number is required'; end if;
 if jsonb_typeof(new.crops)<>'array' or jsonb_array_length(new.crops) not between 0 and 20 then raise exception 'Add no more than 20 crop entries'; end if;
 if exists(select 1 from jsonb_array_elements(new.crops) c where btrim(coalesce(c->>'name',''))='' or c->>'stage' is null or c->>'condition' is null or c->>'stage' not in ('Seed and germination','Seedling','Vegetative growth','Budding','Flowering and pollination','Fruiting and ripening','Harvesting','Not yet confirmed') or c->>'condition' not in ('Healthy','Affected by storm','Damaged','Crop lost','Not yet assessed')) then raise exception 'Invalid crop details'; end if;
 if not new.assistance_types <@ array['Storm damage assessment','Flooding / drainage support','Seeds / seedlings','Fertilizer / farm inputs','Crop growing advice','Pest / disease support','Farm recovery','Other']::text[] then raise exception 'Choose an assistance type'; end if;
 return new;
end; $$;
