import { openDatabase, one, run } from './database.js';
import { hashPassword } from '../utils/auth.js';
import { today } from '../services/validation.js';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
export const DEMO_PASSWORD='DefenseDemo!26';
export function seed(db){const pw=hashPassword(DEMO_PASSWORD); db.exec('BEGIN');try{
 for(const role of ['student','panel','coordinator'])for(let i=1;i<=20;i++){const num=String(i).padStart(2,'0');run(db,'INSERT OR IGNORE INTO users(name,email,password,role) VALUES(?,?,?,?)',`${role[0].toUpperCase()+role.slice(1)} Demo ${num}`,`${role}${num}@example.test`,pw,role);}
 const base=new Date(`${today()}T00:00:00Z`);let offset=1;const days=[];while(days.length<20){const d=new Date(+base+offset++*86400000);if(![0,6].includes(d.getUTCDay())&&!['12-24','12-25','12-30','12-31','01-01'].includes(d.toISOString().slice(5,10)))days.push(d.toISOString().slice(0,10));}
 for(let i=1;i<=20;i++){const num=String(i).padStart(2,'0');const student=one(db,'SELECT id FROM users WHERE email=?',`student${num}@example.test`).id,panel=one(db,'SELECT id FROM users WHERE email=?',`panel${num}@example.test`).id;const title=`Sample Capstone ${num}`;run(db,'INSERT OR IGNORE INTO groups(title,members,owner_id) VALUES(?,?,?)',title,`Demo Member ${num} A, Demo Member ${num} B`,student);const group=one(db,'SELECT id FROM groups WHERE owner_id=? AND title=?',student,title).id;const day=days[i-1];if(!one(db,'SELECT 1 FROM teaching_imports WHERE panel_id=? AND day=?',panel,day)){if(!one(db,'SELECT 1 FROM availability WHERE panel_id=? AND day=?',panel,day))run(db,'INSERT OR IGNORE INTO availability(panel_id,day,start,end) VALUES(?,?,?,?)',panel,day,'08:00','17:00');run(db,'INSERT OR IGNORE INTO teaching_imports(panel_id,day,busy_json) VALUES(?,?,?)',panel,day,'[]');}if(!one(db,'SELECT id FROM defenses WHERE group_id=?',group))run(db,'INSERT INTO defenses(group_id,panel_id,day,start,end,room,status,notes) VALUES(?,?,?,?,?,?,?,?)',group,panel,day,'09:00','10:00',`Room ${1+i%3}`,i%3===0?'pending':'approved','Synthetic demonstration record');}
 db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(existsSync('.env'))process.loadEnvFile('.env');const db=openDatabase();seed(db);for(const table of ['users','groups','defenses','availability','teaching_imports'])console.log(table,one(db,`SELECT COUNT(*) AS count FROM ${table}`).count);db.close();}
