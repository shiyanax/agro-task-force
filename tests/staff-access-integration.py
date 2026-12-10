# Run with python3 tests/staff-access-integration.py; requires local PostgreSQL binaries.
import subprocess,tempfile,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='agronat-access-') as tmp:
 d=pathlib.Path(tmp);db=d/'db'
 def run(args,**kw):return subprocess.run(args,check=True,text=True,capture_output=True,**kw)
 run(['initdb','-D',str(db),'-A','trust','--no-locale'])
 run(['pg_ctl','-D',str(db),'-l',str(d/'log'),'-o',f'-k {tmp} -p 55439 -h 127.0.0.1','start'])
 def sql(s):
  try:return run(['psql','-h',tmp,'-p','55439','-d','postgres','-v','ON_ERROR_STOP=1','-q'],input=s)
  except subprocess.CalledProcessError as e:raise RuntimeError(e.stderr) from e
 def denied(query):
  try:sql(query)
  except RuntimeError:return
  raise AssertionError('Access unexpectedly allowed')
 def claims(email,uid='00000000-0000-0000-0000-000000000001'):
  return "select set_config('request.jwt.claims','{\"sub\":\""+uid+"\",\"email\":\""+email+"\",\"app_metadata\":{\"provider\":\"email\"}}',false);set role authenticated;"
 try:
  sql("""create role anon;create role authenticated;create schema auth;create schema storage;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,encrypted_password text);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema public,auth,storage to anon,authenticated;grant select,insert,update,delete on all tables in schema storage to authenticated;""")
  sql((root/'supabase/schema.sql').read_text());sql((root/'supabase/seed-roster.sql').read_text())
  sql("""insert into auth.users values ('00000000-0000-0000-0000-000000000001','admin@example.com',now(),extensions.crypt('temporary-test-password',extensions.gen_salt('bf'))),('00000000-0000-0000-0000-000000000002','staff@example.com',now(),extensions.crypt('temporary-test-password',extensions.gen_salt('bf')));
insert into public.staff_members(user_id,name,email,role,active) values('00000000-0000-0000-0000-000000000001','Administrator','admin@example.com','admin',true);""")
  sql(claims('admin@example.com')+"do $$begin if public.is_app_user() then raise exception 'Temporary password bypass';end if;end$$;")
  denied(claims('admin@example.com')+"select public.complete_password_change('short7!')")
  denied(claims('admin@example.com')+"select public.complete_password_change('different-but-unsaved-password')")
  denied(claims('admin@example.com')+"select public.complete_password_change('temporary-test-password')")
  sql("update auth.users set encrypted_password=extensions.crypt('MyNew!89',extensions.gen_salt('bf')) where email='admin@example.com';")
  sql(claims('admin@example.com')+"select public.complete_password_change('MyNew!89');select public.grant_staff_access('Linaf','staff@example.com');")
  staff=claims('staff@example.com','00000000-0000-0000-0000-000000000002')
  denied(staff+"insert into public.shifts(staff,date,start,\"end\") values('Linaf','2026-12-14','00:00','02:00');")
  # A direct auth password change back to the same temporary text still cannot unlock records.
  sql("update auth.users set encrypted_password=extensions.crypt('temporary-test-password',extensions.gen_salt('bf')) where email='staff@example.com';")
  denied(staff+"select public.complete_password_change('temporary-test-password')")
  sql("update auth.users set encrypted_password=extensions.crypt('New!6789',extensions.gen_salt('bf')) where email='staff@example.com';")
  sql(staff+"select public.complete_password_change('New!6789');")
  sql(staff+"""do $$begin if not public.is_app_user() then raise exception 'Approved staff denied';end if;if (select count(*) from public.staff_members)<>0 then raise exception 'Staff can read admin list';end if;end$$;
insert into public.calls(caller_name,atoll,island,mobile,land_size,crops,assistance_types,assistance_details,staff) values('Test caller','Male','Male','7777777',10,'[{"name":"Chilli","stage":"Seedling","condition":"Healthy"}]',array['Other'],'Test assistance','Linaf');""")
  sql(staff+"begin;insert into public.calls(caller_name,atoll,island,mobile,staff,assistance_details) values('Minimal caller','Kaafu','Kaashidhoo','7771234','','');rollback;")
  denied(staff+"insert into public.calls(caller_name,atoll,island,mobile,staff,assistance_details) values('','Kaafu','Kaashidhoo','7771234','','');")
  denied(staff+"select public.grant_staff_access('Faroug','faroug@example.com')")
  denied(staff+"update public.staff_members set role='admin' where name='Linaf'")
  denied(staff+"select * from private.initial_staff_passwords")
  sql(claims('admin@example.com')+"select public.revoke_staff_access((select id from public.staff_members where name='Linaf'));")
  sql(staff+"do $$begin if public.is_app_user() then raise exception 'Revoked staff authorized';end if;if (select count(*) from public.calls)<>0 then raise exception 'Revoked staff read';end if;end$$;")
  denied(staff+"insert into public.shifts(staff,date,start,\"end\") values('Linaf','2026-12-14','00:00','02:00');")
  denied("set role anon;select * from public.calls;")
  denied(claims('admin@example.com')+"select public.revoke_staff_access((select id from public.staff_members where email='admin@example.com'))")
  sql("do $$begin if (select count(*) from public.calls)<>1 then raise exception 'History lost';end if;end$$;")
  print('PASS: required password change (including same-password bypass), staff writes, private hashes, revocation, admin protection and preserved history')
 finally:run(['pg_ctl','-D',str(db),'stop','-m','fast'])
