import {nextDefenseId} from '../services/notifications.js';
import { openDatabase, one, run } from './database.js';
import { hashPassword } from '../utils/auth.js';
import { today } from '../services/validation.js';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
export const DEMO_PASSWORD='DefenseDemo!26';
export function demoGroupTitle(i){
 const section='ABCD'[Math.floor((i-1)/5)];
 return `IV-BSIT ${section} - Group ${String((i-1)%5+1).padStart(2,'0')}`;
}
// Display labels only: all demo panelists retain the same panel role and credentials.
export function demoPanelName(i){
 return `Panel ${(i-1)%5===0?'Chair':'Member'} ${String(i).padStart(2,'0')}`;
}
function renameLegacyPanels(db){
 let changed=0;
 for(let i=1;i<=20;i++){
  const num=String(i).padStart(2,'0'),oldName=`Panel Demo ${num}`,name=demoPanelName(i);
  const u=one(db,"SELECT id FROM users WHERE email=? AND role='panel' AND name=?",`panel${num}@example.test`,oldName);
  if(!u)continue;
  run(db,'UPDATE users SET name=? WHERE id=?',name,u.id);
  const oldLine=`Panel: ${oldName}`,newLine=`Panel: ${name}`;
  run(db,`UPDATE notifications SET message=substr(message,1,length(message)-length(?)) || ?
   WHERE email_state='demo' AND defense_id IN (SELECT id FROM defenses WHERE panel_id=? AND notes='Synthetic demonstration record')
   AND substr(message,-length(?)-1)=char(10) || ?`,oldLine,newLine,u.id,oldLine,oldLine);
  changed++;
 }
 return changed;
}
export function migrateDemoPanelNames(db){
 db.exec('BEGIN IMMEDIATE');
 try{const changed=renameLegacyPanels(db);db.exec('COMMIT');return changed;}
 catch(e){db.exec('ROLLBACK');throw e;}
}
// Rename only original synthetic groups; preserve IDs, schedules and membership.
function renameLegacyGroups(db){
 let changed=0;
 for(let i=1;i<=20;i++){
  const num=String(i).padStart(2,'0'),oldTitle=`Sample Capstone ${num}`,title=demoGroupTitle(i);
  const g=one(db,`SELECT g.id,g.owner_id FROM groups g JOIN users u ON u.id=g.owner_id
   WHERE u.email=? AND u.role='student' AND g.title=? AND EXISTS
   (SELECT 1 FROM defenses d WHERE d.group_id=g.id AND d.notes='Synthetic demonstration record')`, `student${num}@example.test`,oldTitle);
  if(!g||one(db,'SELECT id FROM groups WHERE owner_id=? AND title=?',g.owner_id,title))continue;
  run(db,'UPDATE groups SET title=? WHERE id=?',title,g.id);
  run(db,`UPDATE notifications SET message=? || substr(message,length(?)+1)
   WHERE email_state='demo' AND defense_id IN (SELECT id FROM defenses WHERE group_id=?)
   AND substr(message,1,length(?)+1)=? || char(10)`,title,oldTitle,g.id,oldTitle,oldTitle);
  changed++;
 }
 return changed;
}
export function migrateDemoGroupTitles(db){
 db.exec('BEGIN IMMEDIATE');
 try{const changed=renameLegacyGroups(db);db.exec('COMMIT');return changed;}
 catch(e){db.exec('ROLLBACK');throw e;}
}
export function seed(db){const pw=hashPassword(DEMO_PASSWORD); db.exec('BEGIN');try{
 renameLegacyGroups(db);
 renameLegacyPanels(db);
 for(const role of ['student','panel','coordinator'])for(let i=1;i<=20;i++){const num=String(i).padStart(2,'0');run(db,'INSERT OR IGNORE INTO users(name,email,password,role) VALUES(?,?,?,?)',role==='panel'?demoPanelName(i):`${role[0].toUpperCase()+role.slice(1)} Demo ${num}`,`${role}${num}@example.test`,pw,role);}
 const base=new Date(`${today()}T00:00:00Z`);let offset=1;const days=[];while(days.length<20){const d=new Date(+base+offset++*86400000);if(![0,6].includes(d.getUTCDay())&&!['12-24','12-25','12-30','12-31','01-01'].includes(d.toISOString().slice(5,10)))days.push(d.toISOString().slice(0,10));}
 for(let i=1;i<=20;i++){const num=String(i).padStart(2,'0');const student=one(db,'SELECT id FROM users WHERE email=?',`student${num}@example.test`).id,panel=one(db,'SELECT id FROM users WHERE email=?',`panel${num}@example.test`).id;const title=demoGroupTitle(i);run(db,'INSERT OR IGNORE INTO groups(title,members,owner_id) VALUES(?,?,?)',title,`Student Demo ${num}, Student Demo ${String(i%20+1).padStart(2,'0')}`,student);const group=one(db,'SELECT id FROM groups WHERE owner_id=? AND title=?',student,title).id;const day=days[i-1];if(!one(db,'SELECT 1 FROM teaching_imports WHERE panel_id=? AND day=?',panel,day)){if(!one(db,'SELECT 1 FROM availability WHERE panel_id=? AND day=?',panel,day))run(db,'INSERT OR IGNORE INTO availability(panel_id,day,start,end) VALUES(?,?,?,?)',panel,day,'08:00','17:00');run(db,'INSERT OR IGNORE INTO teaching_imports(panel_id,day,busy_json) VALUES(?,?,?)',panel,day,'[]');}if(!one(db,'SELECT id FROM defenses WHERE group_id=?',group))run(db,'INSERT INTO defenses(id,group_id,panel_id,day,start,end,room,status,notes) VALUES(?,?,?,?,?,?,?,?,?)',nextDefenseId(db),group,panel,day,'09:00','10:00',`Room ${1+i%3}`,i%3===0?'pending':'approved','Synthetic demonstration record');}
 // Seed synthetic linked members and notification examples without sending any mail.
 for(let i=1;i<=20;i++){const num=String(i).padStart(2,'0'),next=String(i%20+1).padStart(2,'0');const g=one(db,"SELECT g.id,g.owner_id FROM groups g JOIN users u ON u.id=g.owner_id WHERE g.title=? AND u.email=?",demoGroupTitle(i),`student${num}@example.test`);const member=one(db,'SELECT id FROM users WHERE email=?',`student${next}@example.test`);if(!g||!member)continue;run(db,'INSERT OR IGNORE INTO group_students(group_id,user_id) VALUES(?,?)',g.id,member.id);const d=one(db,"SELECT d.*,g.title,u.name panel_name FROM defenses d JOIN groups g ON g.id=d.group_id JOIN users u ON u.id=d.panel_id WHERE d.group_id=? AND d.status='approved' AND d.notes='Synthetic demonstration record'",g.id);if(!d)continue;for(const uid of new Set([g.owner_id,member.id,d.panel_id])){if(!one(db,'SELECT id FROM notifications WHERE user_id=? AND defense_id=? AND kind=?',uid,d.id,'confirmed'))run(db,'INSERT INTO notifications(user_id,defense_id,kind,title,message,email_state) VALUES(?,?,?,?,?,?)',uid,d.id,'confirmed','Defense schedule confirmed',`${d.title}\n${d.day} · ${d.start}–${d.end} (PHT) · ${d.room}\nPanel: ${d.panel_name}`,'demo');}}
 run(db,"UPDATE users SET verifier=1 WHERE email='coordinator01@example.test' AND role='coordinator'");
 db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(existsSync('.env'))process.loadEnvFile('.env');const db=openDatabase();seed(db);for(const table of ['users','groups','defenses','availability','teaching_imports'])console.log(table,one(db,`SELECT COUNT(*) AS count FROM ${table}`).count);db.close();}
