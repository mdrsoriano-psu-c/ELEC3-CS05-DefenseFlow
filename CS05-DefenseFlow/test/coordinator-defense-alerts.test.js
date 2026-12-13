import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,one} from '../src/db/database.js';
import {bootstrapVerifier} from '../src/services/accounts.js';
import {recordCoordinatorDefenseNotice,deliverQueued,listNotifications} from '../src/services/notifications.js';
import {saveDefense} from '../src/services/scheduling.js';
import {run} from '../src/db/database.js';
const env={DEMO_MODE:'false',NODE_ENV:'test',VERIFIER_EMAIL:'private@example.org',VERIFIER_PASSWORD:'TestVerifier!123'};
test('private coordinator defense alerts queue, retry, deliver and skip demo',async()=>{
 Object.assign(process.env,env);const db=openDatabase(':memory:');bootstrapVerifier(db);
 try{const u=one(db,'SELECT * FROM users WHERE verifier=1');const d={id:12,day:'2027-01-18',start:'09:00',end:'10:00',room:'Room 1'};
 for(const kind of ['requested','changed','cancelled'])assert.equal(recordCoordinatorDefenseNotice(db,d,kind),true);
 assert.equal(listNotifications(db,u.id).unread,3);
 assert.equal(await deliverQueued(db,async()=>{throw Error('provider unavailable')},100),3);
 assert.equal(one(db,"SELECT count(*) n FROM notifications WHERE email_state='queued' AND attempts=1").n,3);
 let sent=0;await deliverQueued(db,async(email)=>{assert.equal(email,env.VERIFIER_EMAIL);sent++},61000);assert.equal(sent,3);
 assert.equal(one(db,"SELECT count(*) n FROM notifications WHERE email_state='sent'").n,3);
 process.env.DEMO_MODE='true';assert.equal(recordCoordinatorDefenseNotice(db,d,'requested'),false);
 }finally{db.close();}
});
test('student defense submission stores a private coordinator notice atomically',async()=>{
 Object.assign(process.env,env);const db=openDatabase(':memory:');bootstrapVerifier(db);
 try{const u=one(db,'SELECT * FROM users WHERE verifier=1');
 const student=Number(run(db,"INSERT INTO users(name,email,password,role,status) VALUES('Student','student@example.org','unused','student','approved')").lastInsertRowid);
 const panel=Number(run(db,"INSERT INTO users(name,email,password,role,status) VALUES('Panel','panel@example.org','unused','panel','approved')").lastInsertRowid);
 const group=Number(run(db,"INSERT INTO groups(title,members,owner_id) VALUES('Test group','Student',?)",student).lastInsertRowid);
 const day='2099-01-05';run(db,'INSERT INTO availability(panel_id,day,start,end) VALUES(?,?,?,?)',panel,day,'08:00','12:00');
 const body={group_id:group,panel_id:panel,day,start:'09:00',end:'10:00',room:'Room 1'};
 const actor=one(db,'SELECT * FROM users WHERE id=?',student);
 const result=await saveDefense(db,{check:async()=>{}},actor,body);
 assert.equal(result.status,'pending');assert.equal(listNotifications(db,u.id).unread,1);assert.equal(listNotifications(db,student).unread,0);
 await assert.rejects(saveDefense(db,{check:async()=>{}},actor,body));assert.equal(listNotifications(db,u.id).unread,1);
 }finally{db.close();}
});
