import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,one} from '../src/db/database.js';
import {bootstrapVerifier} from '../src/services/accounts.js';
import {notifyCoordinator} from '../src/services/registration-alerts.js';
import {nativeServer} from '../src/app.js';
const env={DEMO_MODE:'false',MANUAL_APPROVAL_ONLY:'true',VERIFIER_EMAIL:'private-verifier@example.org',VERIFIER_PASSWORD:'TestVerifier!123',NODE_ENV:'test',APP_ORIGIN:'http://localhost:3000'};
test('manual registration survives alert failure, is visible only to private coordinator, and can be approved without marking email verified',async()=>{
 Object.assign(process.env,env);delete process.env.BREVO_API_KEY;delete process.env.MAIL_FROM_EMAIL;
 const db=openDatabase(':memory:');bootstrapVerifier(db);const server=nativeServer(db,{get:async()=>[],check:async()=>{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base=`http://127.0.0.1:${server.address().port}/api`;
 const call=async(path,method='GET',data,cookie='')=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',cookie},body:data===undefined?undefined:JSON.stringify(data)});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 try{const reg={name:'New Student',email:'student@example.org',password:'TestStudent!123',role:'student',school_id:'TEST-01',department:'BSIT'};assert.equal((await call('/auth/config')).body.email_verification,false);const r=await call('/auth/register','POST',reg);assert.equal(r.status,201);assert.equal(r.body.email_required,false);assert.equal((await call('/auth/login','POST',reg)).status,403);const a=await call('/auth/login','POST',{email:env.VERIFIER_EMAIL,password:env.VERIFIER_PASSWORD});assert.equal(a.status,200);const list=await call('/account-verifications','GET',undefined,a.cookie);assert.equal(list.body[0].id,r.body.id);assert.equal((await call('/account-verifications/'+r.body.id,'PATCH',{status:'approved'},a.cookie)).status,200);const login=await call('/auth/login','POST',reg);assert.equal(login.status,200);assert.equal(login.body.email_verified,false);assert.equal((await call('/account-verifications','GET',undefined,login.cookie)).status,403);assert.equal(one(db,'SELECT email_verified_at FROM users WHERE id=?',r.body.id).email_verified_at,null);}
 finally{await new Promise(r=>server.close(r));db.close();}
});
test('approval email uses configured verifier, omits applicant PII, and skips demo',async()=>{
 Object.assign(process.env,env,{BREVO_API_KEY:'mock-only',MAIL_FROM_EMAIL:'sender@example.org'});const db=openDatabase(':memory:');bootstrapVerifier(db);let request;try{assert.equal(await notifyCoordinator(db,123,'panel',async(url,options)=>{request={url,body:JSON.parse(options.body)};return {ok:true};}),true);assert.equal(request.body.to[0].email,env.VERIFIER_EMAIL);assert.match(request.body.textContent,/request #123/);assert.match(request.body.textContent,/http:\/\/localhost:3000/);await assert.rejects(notifyCoordinator(db,123,'panel',async()=>({ok:false,status:403})));process.env.DEMO_MODE='true';assert.equal(await notifyCoordinator(db,123,'panel',async()=>{throw Error('Should not send');}),false);}finally{db.close();}
});
