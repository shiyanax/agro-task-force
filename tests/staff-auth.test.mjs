import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStaffEmail,isEmailUser} from '../lib/staff-auth.ts';
import {POST} from '../app/api/staff/route.ts';
test('staff emails normalize consistently',()=>{assert.equal(normalizeStaffEmail(' Example.Staff@example.com '),'example.staff@example.com');for(const value of ['','7771234','no-domain@'])assert.throws(()=>normalizeStaffEmail(value))});
test('only confirmed native email accounts qualify',()=>{assert.equal(isEmailUser(null),false);assert.equal(isEmailUser({email:'staff@example.com',app_metadata:{provider:'email'}}),false);assert.equal(isEmailUser({email:'staff@example.com',email_confirmed_at:'2026-12-10',app_metadata:{provider:'google'}}),false);assert.equal(isEmailUser({email:'staff@example.com',email_confirmed_at:'2026-12-10',app_metadata:{provider:'email'}}),true)});
test('account creation rejects anonymous requests before any admin operation',async()=>{process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';const response=await POST(new Request('http://localhost/api/staff',{method:'POST',body:JSON.stringify({name:'Linaf',phone:'7771234',password:'test-password-only'})}));assert.equal(response.status,401);assert.deepEqual(await response.json(),{error:'Administrator sign-in required.'})});
