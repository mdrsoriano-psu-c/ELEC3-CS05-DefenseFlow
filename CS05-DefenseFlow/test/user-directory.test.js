import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,run} from '../src/db/database.js';
import {bootstrapVerifier} from '../src/services/accounts.js';
import {hashPassword} from '../src/utils/auth.js';
import {nativeServer} from '../src/app.js';
import {readFileSync} from 'node:fs';
const password='TestPassword!123';
for(const demo of [false,true])test(`profile directory protects ${demo?'demo':'real'} scope and private fields`,async()=>{
 Object.assign(process.env,{DEMO_MODE:String(demo),NODE_ENV:'test',MANUAL_APPROVAL_ONLY:'true',VERIFIER_EMAIL:'admin@example.org',VERIFIER_PASSWORD:password});
 const db=openDatabase(':memory:');const hash=hashPassword(password);const suffix=demo?'example.test':'example.org',other=demo?'example.org':'example.test';
 const insert=(name,email,role,status='approved',verifier=0,photo='')=>Number(run(db,'INSERT INTO users(name,email,password,role,status,verifier,school_id,department,photo) VALUES(?,?,?,?,?,?,?,?,?)',name,email,hash,role,status,verifier,'ID-01','BSIT',photo).lastInsertRowid);
 if(demo){insert('Coordinator','coordinator01@example.test','coordinator');bootstrapVerifier(db);}else bootstrapVerifier(db);
 const student=insert('Student','student@'+suffix,'student');const panel=insert('Panel','panel@'+suffix,'panel','pending',0,'data:image/png;base64,AAAA');const outside=insert('Outside','outside@'+other,'student');const coord=insert('Other coordinator','other@'+suffix,'coordinator');
 const server=nativeServer(db,{get:async()=>[],check:async()=>{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api`;
 const call=async(path,cookie='',body)=>{const r=await fetch(base+path,{method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 try{const admin=await call('/auth/login','',{email:demo?'coordinator01@example.test':'admin@example.org',password});assert.equal(admin.status,200);const list=await call('/account-verifications',admin.cookie);assert.equal(list.status,200);assert.deepEqual(new Set(list.data.map(r=>r.id)),new Set([student,panel]));const profile=await call('/user-profiles/'+panel,admin.cookie);assert.equal(profile.status,200);assert.equal(profile.data.department,'BSIT');assert.equal(profile.data.school_id,'ID-01');assert.equal(profile.data.status,'pending');assert.equal(profile.data.photo,'data:image/png;base64,AAAA');assert.equal('password' in profile.data,false);assert.equal('verifier' in profile.data,false);assert.equal((await call('/user-profiles/'+outside,admin.cookie)).status,404);assert.equal((await call('/user-profiles/'+coord,admin.cookie)).status,404);assert.equal((await call('/user-profiles/'+student)).status,401);const login=await call('/auth/login','',{email:'student@'+suffix,password});assert.equal(login.status,200);assert.equal((await call('/user-profiles/'+student,login.cookie)).status,403);if(demo){const nonVerifier=await call('/auth/login','',{email:'other@'+suffix,password});assert.equal(nonVerifier.status,200);assert.equal((await call('/user-profiles/'+student,nonVerifier.cookie)).status,403);}}
 finally{await new Promise(r=>server.close(r));db.close();}
});
test('directory UI exposes role filters and a read-only profile panel',()=>{const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');assert.match(html,/data-view="user-directory" hidden/);for(const role of ['all','student','panel'])assert.ok(html.includes(`data-directory-role="${role}"`));assert.match(html,/id="directory-profile"/);});
