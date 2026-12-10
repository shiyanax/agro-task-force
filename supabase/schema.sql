-- Fresh project setup. Public monitoring; approved email/password staff only for private records.
create extension if not exists btree_gist;
-- Email/password staff access with mandatory first-login password change.
create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
revoke all on schema private from public,anon,authenticated;
create table if not exists public.staff_members(
 id uuid primary key default gen_random_uuid(),user_id uuid unique references auth.users(id),name text not null,
 email text unique check(email=lower(btrim(email))),role text not null default 'staff' check(role in ('staff','admin')),
 active boolean not null default false,must_change_password boolean not null default true,updated_at timestamptz not null default now()
);
alter table public.staff_members add column if not exists email text unique;
alter table public.staff_members add column if not exists user_id uuid unique references auth.users(id);
alter table public.staff_members add column if not exists must_change_password boolean not null default true;
create table if not exists private.initial_staff_passwords(user_id uuid primary key references auth.users(id),password_hash text not null);
alter table private.initial_staff_passwords enable row level security;
revoke all on private.initial_staff_passwords from public,anon,authenticated;
alter table public.staff_members enable row level security;
create or replace function public.current_staff_role() returns text language sql stable security definer set search_path='' as $$
 select s.role from public.staff_members s where s.active and not s.must_change_password and s.user_id=auth.uid()
 and s.email=lower(auth.jwt()->>'email') and (auth.jwt()->'app_metadata'->>'provider')='email';
$$;
create or replace function public.is_app_user() returns boolean language sql stable set search_path='' as $$select coalesce(public.current_staff_role() in ('staff','admin'),false);$$;
drop function if exists public.my_staff_access();
create function public.my_staff_access() returns table(name text,role text,must_change_password boolean) language sql stable security definer set search_path='' as $$
 select s.name,s.role,s.must_change_password from public.staff_members s where s.active and s.user_id=auth.uid() and s.email=lower(auth.jwt()->>'email') and (auth.jwt()->'app_metadata'->>'provider')='email';
$$;
create or replace function private.capture_initial_staff_password() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.user_id is not null and new.must_change_password and (tg_op='INSERT' or old.user_id is distinct from new.user_id or not old.must_change_password) then
 insert into private.initial_staff_passwords(user_id,password_hash) select id,encrypted_password from auth.users where id=new.user_id and coalesce(encrypted_password,'')<>'' on conflict(user_id) do update set password_hash=excluded.password_hash;
 end if;return new;
end;$$;
drop trigger if exists capture_initial_staff_password on public.staff_members;
create trigger capture_initial_staff_password after insert or update on public.staff_members for each row execute function private.capture_initial_staff_password();
create or replace function public.complete_password_change(p_password text) returns void language plpgsql security definer set search_path='' as $$
declare current_hash text; initial_hash text;
begin
 if not exists(select 1 from public.staff_members where user_id=auth.uid() and active and email=lower(auth.jwt()->>'email')) or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'email' then raise exception 'Approved staff account required';end if;
 if length(p_password)<12 or length(p_password)>128 then raise exception 'Choose a new password with 12 to 128 characters';end if;
 select encrypted_password into current_hash from auth.users where id=auth.uid();
 select password_hash into initial_hash from private.initial_staff_passwords where user_id=auth.uid();
 if initial_hash is null then raise exception 'Initial password verification is not configured. Contact the administrator';end if;
 if extensions.crypt(p_password,current_hash) is distinct from current_hash then raise exception 'Save your new password before continuing';end if;
 if extensions.crypt(p_password,initial_hash)=initial_hash then raise exception 'Choose a password different from the temporary password';end if;
 update public.staff_members set must_change_password=false,updated_at=now() where user_id=auth.uid() and active;
end;$$;
drop policy if exists "Administrators read staff" on public.staff_members;
create policy "Administrators read staff" on public.staff_members for select to authenticated using(public.current_staff_role()='admin');
drop function if exists public.grant_staff_access(text,text);
create function public.grant_staff_access(p_name text,p_email text) returns void language plpgsql security definer set search_path='' as $$
declare target_id uuid;
begin
 lock table public.staff_members in share row exclusive mode;
 if public.current_staff_role() is distinct from 'admin' then raise exception 'Administrator access required';end if;
 if p_name is null or btrim(p_name)='' or length(p_name)>120 then raise exception 'Enter a staff name';end if;
 if p_email is null or lower(btrim(p_email)) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid staff email';end if;
 if exists(select 1 from public.staff_members where email=lower(btrim(p_email)) and role='admin') then raise exception 'Administrator identity must be managed in the database';end if;
 select id into target_id from auth.users where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null;
 if target_id is null then raise exception 'Create the confirmed email account first';end if;
 insert into public.staff_members(name,email,user_id,role,active,must_change_password) values(btrim(p_name),lower(btrim(p_email)),target_id,'staff',true,true)
 on conflict(email) do update set name=excluded.name,user_id=excluded.user_id,active=true,updated_at=now();
end;$$;
create or replace function public.revoke_staff_access(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 lock table public.staff_members in share row exclusive mode;
 if public.current_staff_role() is distinct from 'admin' then raise exception 'Administrator access required';end if;
 if exists(select 1 from public.staff_members where id=p_id and user_id=auth.uid()) then raise exception 'You cannot remove your own administrator access';end if;
 update public.staff_members set active=false,updated_at=now() where id=p_id;
 if not found then raise exception 'Staff member not found';end if;
end;$$;
revoke all on function public.current_staff_role(),public.my_staff_access(),public.complete_password_change(text),public.grant_staff_access(text,text),public.revoke_staff_access(uuid) from public;
grant execute on function public.current_staff_role(),public.my_staff_access(),public.complete_password_change(text),public.grant_staff_access(text,text),public.revoke_staff_access(uuid) to authenticated;
grant select on public.staff_members to authenticated;
revoke insert,update,delete on public.staff_members from anon,authenticated;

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
create table public.calls(
 id uuid primary key default gen_random_uuid(),
 caller_name text not null, atoll text not null, island text not null, mobile text not null,
 land_size numeric check(land_size>=0), land_unit text not null default 'm²' check(land_unit in ('m²','sq ft','acres','hectares')),
 crops jsonb not null default '[]', assistance_types text[] not null default '{}', assistance_details text not null,
 staff text not null, status text not null default 'Open' check(status in ('Open','Follow-up required','Resolved')),
 priority text not null default 'Normal' check(priority in ('Normal','Urgent')),notes text not null default '',
 source text not null default '3CX' check(source='3CX'), call_reference text not null default '',agent_extension text not null default '',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 legacy_imported boolean not null default false,photos jsonb not null default '[]',created_by uuid default auth.uid() references auth.users(id)
);
create trigger validate_call_record before insert or update on public.calls for each row execute function public.validate_call_record();
create table public.shifts(id uuid primary key default gen_random_uuid(),staff text not null,date date not null,start time not null,"end" time not null,check(start<"end"),exclude using gist(tsrange(date+start,date+"end",'[)') with &&));
grant select,insert,update on public.calls to authenticated;
grant select,insert on public.shifts to authenticated;
revoke all on public.calls,public.shifts from anon;
alter table public.calls enable row level security;
alter table public.shifts enable row level security;
create policy "Google users read calls" on public.calls for select to authenticated using(public.is_app_user());
create policy "Google users add calls" on public.calls for insert to authenticated with check(public.is_app_user());
create policy "Google users update calls" on public.calls for update to authenticated using(public.is_app_user()) with check(public.is_app_user());
create policy "Google users read shifts" on public.shifts for select to authenticated using(public.is_app_user());
create policy "Google users add shifts" on public.shifts for insert to authenticated with check(public.is_app_user());
-- Photos remain private. Any approved staff user can view/upload call photos.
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
 if not public.is_app_user() then raise exception 'Approved staff sign-in required'; end if;
 if jsonb_typeof(p_photos)<>'array' then raise exception 'Photo metadata must be an array'; end if;
 update public.calls set photos=photos||p_photos,updated_at=now() where id=p_call_id returning photos into result;
 if not found then raise exception 'Call not found or access denied'; end if;
 return result;
end; $$;
revoke all on function public.append_call_photos(uuid,jsonb) from public;
grant execute on function public.append_call_photos(uuid,jsonb) to authenticated;
