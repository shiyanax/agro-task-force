begin;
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

commit;
