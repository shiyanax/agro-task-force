-- Align first-login password validation with the eight-character Auth minimum.
create or replace function public.complete_password_change(p_password text) returns void language plpgsql security definer set search_path='' as $$
declare current_hash text; initial_hash text;
begin
 if not exists(select 1 from public.staff_members where user_id=auth.uid() and active and email=lower(auth.jwt()->>'email')) or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'email' then raise exception 'Approved staff account required';end if;
 if length(p_password)<8 or length(p_password)>128 then raise exception 'Choose a new password with 8 to 128 characters';end if;
 select encrypted_password into current_hash from auth.users where id=auth.uid();
 select password_hash into initial_hash from private.initial_staff_passwords where user_id=auth.uid();
 if initial_hash is null then raise exception 'Initial password verification is not configured. Contact the administrator';end if;
 if extensions.crypt(p_password,current_hash) is distinct from current_hash then raise exception 'Save your new password before continuing';end if;
 if extensions.crypt(p_password,initial_hash)=initial_hash then raise exception 'Choose a password different from the temporary password';end if;
 update public.staff_members set must_change_password=false,updated_at=now() where user_id=auth.uid() and active;
end;$$;
