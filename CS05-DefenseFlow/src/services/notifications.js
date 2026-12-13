import {all,one,run} from '../db/database.js';
import {HttpError} from './validation.js';
import {demoMode,canVerify} from './accounts.js';
import {mailConfigured} from './email-verification.js';
export function nextDefenseId(db){return one(db,'SELECT max(COALESCE((SELECT max(id) FROM defenses),0),COALESCE((SELECT max(defense_id) FROM notifications),0))+1 AS id').id;}
export function recipients(db,d){return all(db,`SELECT DISTINCT u.id,u.email,u.email_verified_at FROM active_users u WHERE (u.role='student' AND (u.id=? OR u.id IN (SELECT user_id FROM group_students WHERE group_id=?))) OR (u.role='panel' AND u.id=?)`,d.owner_id,d.group_id,d.panel_id).filter(u=>demoMode()||u.email_verified_at!==null);}
// Call within the same transaction as the schedule change. No network I/O here.
export function recordScheduleNotice(db,d,kind,targets=recipients(db,d)){
 const titles={confirmed:'Defense schedule confirmed',updated:'Defense schedule changed',cancelled:'Defense schedule cancelled'};
 if(!titles[kind])throw new Error('Unknown schedule event');
 const message=`${d.title}\n${d.day} · ${d.start}–${d.end} (PHT) · ${d.room}\nPanel: ${d.panel_name}`;
 for(const u of targets){run(db,"UPDATE notifications SET email_state='superseded' WHERE user_id=? AND defense_id=? AND email_state='queued'",u.id,d.id);run(db,'INSERT INTO notifications(user_id,defense_id,kind,title,message,email_state) VALUES(?,?,?,?,?,?)',u.id,d.id,kind,titles[kind],message,demoMode()?'demo':'queued');}
}
// Only the private designated coordinator receives real approval alerts.
// Called inside the same transaction as the defense write.
export function recordCoordinatorDefenseNotice(db,d,event){
 if(demoMode())return false;
 const verifier=one(db,"SELECT * FROM users WHERE verifier=1 AND email NOT LIKE '%@example.test'");
 if(!canVerify(verifier))return false;
 const titles={requested:'New defense request awaiting approval',changed:'Defense schedule or request changed',cancelled:'Defense request or schedule cancelled'};
 if(!titles[event])throw Error('Unknown coordinator defense event');
 const message=`Defense request #${d.id} · ${d.day} · ${d.start}–${d.end} (PHT) · ${d.room}\nSign in as Coordinator to review the current record.`;
 run(db,'INSERT INTO notifications(user_id,defense_id,kind,title,message,email_state) VALUES(?,?,?,?,?,?)',verifier.id,d.id,'coordinator_'+event,titles[event],message,'queued');
 return true;
}
export function linkedStudents(db,groupId){return all(db,`SELECT u.id,u.name,u.email FROM group_students m JOIN active_users u ON u.id=m.user_id WHERE m.group_id=? ORDER BY u.name`,groupId);}
export function linkStudent(db,g,email){if(typeof email!=='string'||email.length>150)throw new HttpError(400,'Enter a student email.');const u=one(db,"SELECT * FROM active_users WHERE email=? AND role='student'",email.trim().toLowerCase());if(!u||(!demoMode()&&!u.email_verified_at))throw new HttpError(404,'Approved student account not found.');if(u.id===g.owner_id)throw new HttpError(409,'The group owner already receives notifications.');db.exec('BEGIN IMMEDIATE');try{if(!run(db,'INSERT OR IGNORE INTO group_students(group_id,user_id) VALUES(?,?)',g.id,u.id).changes)throw new HttpError(409,'Student already linked.');for(const d of all(db,`SELECT d.*,g.title,g.owner_id,u.name panel_name FROM active_defenses d JOIN groups g ON g.id=d.group_id JOIN scoped_users u ON u.id=d.panel_id WHERE d.group_id=? AND d.status='approved'`,g.id))recordScheduleNotice(db,d,'confirmed',[u]);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return linkedStudents(db,g.id);}
export function unlinkStudent(db,g,id){db.exec('BEGIN IMMEDIATE');try{if(!run(db,'DELETE FROM group_students WHERE group_id=? AND user_id=?',g.id,id).changes)throw new HttpError(404,'Linked student not found.');run(db,"UPDATE notifications SET email_state='superseded' WHERE user_id=? AND defense_id IN (SELECT id FROM defenses WHERE group_id=?) AND email_state='queued'",id,g.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
export function listNotifications(db,userId){return {unread:one(db,'SELECT count(*) n FROM notifications WHERE user_id=? AND read_at IS NULL',userId).n,items:all(db,'SELECT id,defense_id,kind,title,message,created_at,read_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100',userId)};}
export function markNotification(db,userId,id){if(!run(db,'UPDATE notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE id=? AND user_id=?',id,userId).changes)throw new HttpError(404,'Notification not found.');}
export function markAll(db,userId){run(db,'UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND read_at IS NULL',userId);}
export function createScheduleMailer(fetcher=fetch){return async(email,n)=>{if(!mailConfigured())throw Error('Mail not configured');const response=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({sender:{name:'DefenseFlow',email:process.env.MAIL_FROM_EMAIL},to:[{email}],subject:`DefenseFlow — ${n.title}`,textContent:`${n.title}\n\n${n.message}\n\nSign in to DefenseFlow to see your current schedule.\n${process.env.APP_ORIGIN||''}`}),signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('Email provider rejected request');};}
export async function deliverQueued(db,send=createScheduleMailer(),now=Date.now()){
 if(demoMode())return 0;
 const rows=all(db,`SELECT n.*,u.email,u.status,u.email_verified_at,u.role,u.verifier FROM notifications n JOIN scoped_users u ON u.id=n.user_id WHERE n.email_state='queued' AND n.next_attempt<=? ORDER BY n.id LIMIT 10`,now);
 for(const n of rows){if(!one(db,"SELECT id FROM notifications WHERE id=? AND email_state='queued'",n.id))continue;if(n.status!=='approved'||(!n.email_verified_at&&!(n.kind.startsWith('coordinator_')&&n.role==='coordinator'&&n.verifier===1&&n.email===process.env.VERIFIER_EMAIL?.trim().toLowerCase()))){run(db,"UPDATE notifications SET email_state='skipped' WHERE id=?",n.id);continue;}try{await send(n.email,n);run(db,"UPDATE notifications SET email_state='sent',attempts=attempts+1 WHERE id=? AND email_state='queued'",n.id);}catch{run(db,"UPDATE notifications SET attempts=attempts+1,email_state=CASE WHEN attempts+1>=3 THEN 'failed' ELSE 'queued' END,next_attempt=? WHERE id=? AND email_state='queued'",now+60000*(n.attempts+1),n.id);}}
 return rows.length;
}
