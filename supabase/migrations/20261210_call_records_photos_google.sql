-- Existing project upgrade: self-contained call records, photos and Google-only access.
-- Existing calls are preserved. Legacy profiles are retained but are no longer used by the app.
begin;
alter table public.calls add column if not exists caller_name text;
alter table public.calls add column if not exists atoll text;
alter table public.calls add column if not exists island text;
alter table public.calls add column if not exists mobile text;
alter table public.calls add column if not exists land_size numeric;
alter table public.calls add column if not exists land_unit text not null default 'm²';
alter table public.calls add column if not exists crops jsonb not null default '[]';
alter table public.calls add column if not exists assistance_types text[] not null default '{}';
alter table public.calls add column if not exists assistance_details text;
alter table public.calls add column if not exists priority text not null default 'Normal';
alter table public.calls add column if not exists source text not null default '3CX';
alter table public.calls add column if not exists call_reference text not null default '';
alter table public.calls add column if not exists agent_extension text not null default '';
alter table public.calls add column if not exists updated_at timestamptz not null default now();
alter table public.calls add column if not exists legacy_imported boolean not null default false;
alter table public.calls add column if not exists photos jsonb not null default '[]';
alter table public.calls add column if not exists created_by uuid default auth.uid() references auth.users(id);

do $$ begin
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='calls' and column_name='farmer_id') then
  alter table public.calls alter column farmer_id drop not null;
  if to_regclass('public.farmers') is not null then
   execute $sql$update public.calls c set caller_name=coalesce(nullif(trim(f.first_name||' '||f.last_name),''),'Not recorded'),atoll=f.atoll,island=f.island,mobile=f.mobile,land_size=f.land_size,crops=jsonb_build_array(jsonb_build_object('name',f.crop,'stage',f.stage,'condition','Not yet assessed')),assistance_types=array['Other'],assistance_details=coalesce(nullif(c.notes,''),'Legacy call: confirm assistance details.'),legacy_imported=true from public.farmers f where c.farmer_id=f.id and c.caller_name is null$sql$;
  end if;
 end if;
end $$;
update public.calls set caller_name=coalesce(caller_name,'Not recorded'),atoll=coalesce(atoll,'Not recorded'),island=coalesce(island,'Not recorded'),mobile=coalesce(mobile,'Not recorded'),assistance_details=coalesce(assistance_details,nullif(notes,''),'Legacy call: confirm caller and assistance details.'),assistance_types=case when cardinality(assistance_types)=0 then array['Other'] else assistance_types end,legacy_imported=true where caller_name is null or assistance_details is null;
alter table public.calls alter column caller_name set not null;
alter table public.calls alter column atoll set not null;
alter table public.calls alter column island set not null;
alter table public.calls alter column mobile set not null;
alter table public.calls alter column assistance_details set not null;
create or replace function public.is_app_user() returns boolean language sql stable set search_path=public as $$
 select auth.uid() is not null and ((auth.jwt()->'app_metadata'->>'provider')='google' or coalesce((auth.jwt()->'app_metadata'->'providers') ? 'google',false));
$$;
create or replace function public.validate_call_record() returns trigger language plpgsql set search_path=public as $$
begin
 if jsonb_typeof(new.photos) <> 'array' then raise exception 'Photos must be an array'; end if;
 if exists(select 1 from jsonb_array_elements(new.photos) p where coalesce(p->>'path','') not like new.id::text || '/%' or coalesce(p->>'name','')='' or coalesce(p->>'id','')='') then raise exception 'Invalid call photo metadata'; end if;
 if tg_op='INSERT' and new.legacy_imported then raise exception 'New calls must include all caller details'; end if;
 if tg_op='UPDATE' and new.legacy_imported and not old.legacy_imported then raise exception 'A current call cannot be changed to a legacy record'; end if;
 if new.legacy_imported then return new; end if;
 if new.land_size<0 or new.land_unit not in ('m²','sq ft','acres','hectares') then raise exception 'Invalid farm size'; end if;
 if new.status not in ('Open','Follow-up required','Resolved') or new.priority not in ('Normal','Urgent') or new.source<>'3CX' then raise exception 'Invalid call handling details'; end if;
 if btrim(new.caller_name)='' or btrim(new.island)='' or btrim(new.atoll)='' or btrim(new.staff)='' or btrim(new.assistance_details)='' then raise exception 'Caller, location, staff and assistance details are required'; end if;
 if length(regexp_replace(new.mobile,'[^0-9]','','g')) not between 7 and 15 then raise exception 'A valid mobile number is required'; end if;
 if jsonb_typeof(new.crops)<>'array' or jsonb_array_length(new.crops) not between 1 and 20 then raise exception 'Add 1 to 20 crop entries'; end if;
 if exists(select 1 from jsonb_array_elements(new.crops) c where btrim(coalesce(c->>'name',''))='' or c->>'stage' is null or c->>'condition' is null or c->>'stage' not in ('Seed and germination','Seedling','Vegetative growth','Budding','Flowering and pollination','Fruiting and ripening','Harvesting','Not yet confirmed') or c->>'condition' not in ('Healthy','Affected by storm','Damaged','Crop lost','Not yet assessed')) then raise exception 'Invalid crop details'; end if;
 if cardinality(new.assistance_types)<1 or not new.assistance_types <@ array['Storm damage assessment','Flooding / drainage support','Seeds / seedlings','Fertilizer / farm inputs','Crop growing advice','Pest / disease support','Farm recovery','Other']::text[] then raise exception 'Choose an assistance type'; end if;
 return new;
end; $$;
drop trigger if exists validate_call_record on public.calls;
create trigger validate_call_record before insert or update on public.calls for each row execute function public.validate_call_record();
drop policy if exists "Staff read calls" on public.calls;
drop policy if exists "Staff add calls" on public.calls;
drop policy if exists "Staff update calls" on public.calls;
drop policy if exists "Google users read calls" on public.calls;
drop policy if exists "Google users add calls" on public.calls;
drop policy if exists "Google users update calls" on public.calls;
drop policy if exists "Staff read shifts" on public.shifts;
drop policy if exists "Staff add shifts" on public.shifts;
drop policy if exists "Google users read shifts" on public.shifts;
drop policy if exists "Google users add shifts" on public.shifts;
drop policy if exists "Google users read call photos" on storage.objects;
drop policy if exists "Google users upload call photos" on storage.objects;
drop policy if exists "Google users remove call photos" on storage.objects;
alter table public.calls enable row level security;
alter table public.shifts enable row level security;
create policy "Google users read calls" on public.calls for select to authenticated using(public.is_app_user());
create policy "Google users add calls" on public.calls for insert to authenticated with check(public.is_app_user());
create policy "Google users update calls" on public.calls for update to authenticated using(public.is_app_user()) with check(public.is_app_user());
create policy "Google users read shifts" on public.shifts for select to authenticated using(public.is_app_user());
create policy "Google users add shifts" on public.shifts for insert to authenticated with check(public.is_app_user());
-- Photos remain private. Any Google-signed-in app user can view/upload call photos.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('call-photos','call-photos',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "Google users read call photos" on storage.objects for select to authenticated
 using(bucket_id='call-photos' and public.is_app_user() and exists(select 1 from public.calls c where c.id::text=(storage.foldername(name))[1]));
create policy "Google users upload call photos" on storage.objects for insert to authenticated
 with check(bucket_id='call-photos' and public.is_app_user() and exists(select 1 from public.calls c where c.id::text=(storage.foldername(name))[1]));
-- Allows cleanup of a newly uploaded object when its call metadata update fails.
create policy "Google users remove call photos" on storage.objects for delete to authenticated
 using(bucket_id='call-photos' and public.is_app_user());
-- Append photo metadata atomically so concurrent uploads cannot overwrite one another.
create or replace function public.append_call_photos(p_call_id uuid,p_photos jsonb) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare result jsonb;
begin
 if not public.is_app_user() then raise exception 'Google sign-in required'; end if;
 if jsonb_typeof(p_photos)<>'array' then raise exception 'Photo metadata must be an array'; end if;
 update public.calls set photos=photos||p_photos,updated_at=now() where id=p_call_id returning photos into result;
 if not found then raise exception 'Call not found or access denied'; end if;
 return result;
end; $$;
revoke all on function public.append_call_photos(uuid,jsonb) from public;
grant execute on function public.append_call_photos(uuid,jsonb) to authenticated;

commit;
