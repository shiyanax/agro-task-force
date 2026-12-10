-- Replace with confirmed account details privately. Never put passwords in this file.
-- The auth account must exist first; new staff cannot access records until changing their password.
insert into public.staff_members(name,email,role,user_id,active,must_change_password)
select 'Example administrator',lower(email),'admin',id,true,true
from auth.users where lower(email)='admin@example.com'
on conflict(email) do nothing;
