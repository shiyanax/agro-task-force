import {createClient} from '@supabase/supabase-js';
import {normalizeStaffEmail} from '../../../lib/staff-auth';
export async function POST(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return Response.json({error:'Authentication is not configured.'},{status:503});
 const authorization=request.headers.get('authorization')||'';if(!authorization.startsWith('Bearer '))return Response.json({error:'Administrator sign-in required.'},{status:401});
 const client=createClient(url,key,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:user,error:authError}=await client.auth.getUser(authorization.slice(7));if(authError||!user.user)return Response.json({error:'Administrator sign-in required.'},{status:401});
 const {data:role,error:roleError}=await client.rpc('current_staff_role');if(roleError||role!=='admin')return Response.json({error:'Administrator access required.'},{status:403});
 try{
 const body=await request.json();if(typeof body.name!=='string'||!body.name.trim()||body.name.length>120)return Response.json({error:'Enter a staff name.'},{status:400});
 const email=normalizeStaffEmail(body.email);let created=false;
 if(body.createAccount){
  if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)return Response.json({error:'Use a password with 8 to 128 characters.'},{status:400});
  const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;if(!secret)return Response.json({error:'Account creation needs the server-only Supabase secret key. Ask the project owner to finish setup.'},{status:503});
  // Never return or log credentials; only the server holds the project secret.
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error}=await admin.auth.admin.createUser({email,password:body.password,email_confirm:true});if(error)return Response.json({error:'Could not create the account. If this email already has an account, choose “Approve an existing account”. Otherwise check the authentication settings.'},{status:400});created=true;
 }
 const {error}=await client.rpc('grant_staff_access',{p_name:body.name,p_email:email});if(error)return Response.json({error:created?'The account was created but approval failed. Retry with “Approve an existing account”.':error.message},{status:400});
 return Response.json({ok:true});
 }catch{return Response.json({error:'Enter valid staff account details.'},{status:400})}
}
