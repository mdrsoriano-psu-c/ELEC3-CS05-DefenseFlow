import {createEvent} from 'ics';
import {recordScheduleNotice,recipients,nextDefenseId} from './notifications.js';
import { all,one,run } from '../db/database.js';
import {validateRoom,checkTeaching,ROOMS} from './planner.js';
import { HttpError,validateWindow,required,idValue,overlap } from './validation.js';
export function groupInput(body){return {title:required(body.title,'Project title',180),members:required(body.members,'Members',500)};}
export function getDefense(db,id){return one(db,`SELECT d.*,g.title,g.owner_id,u.name AS panel_name FROM active_defenses d JOIN groups g ON g.id=d.group_id JOIN scoped_users u ON u.id=d.panel_id WHERE d.id=?`,id);}
export function ensureAccess(user,record){if(!record)throw new HttpError(404,'Record not found.');if(user.role==='coordinator'||(user.role==='student'&&record.owner_id===user.id)||(user.role==='panel'&&record.panel_id===user.id))return;throw new HttpError(403,'You cannot access this record.');}
export async function saveDefense(db,holiday,user,body,existing=null){
 if(!['student','coordinator'].includes(user.role))throw new HttpError(403,'Only students and coordinators can schedule.');if(existing){ensureAccess(user,existing);if(user.role==='student'&&existing.status!=='pending')throw new HttpError(409,'Only pending requests can be edited.');}
 const groupId=idValue(body.group_id,'Group'), panelId=idValue(body.panel_id,'Panel');const window=validateWindow(body);const room=validateRoom(body.room);const notes=typeof body.notes==='string'?body.notes.trim().slice(0,500):'';
 await holiday.check(window.day); // external I/O before short synchronous transaction
 db.exec('BEGIN IMMEDIATE');try{const group=one(db,'SELECT * FROM active_groups WHERE id=?',groupId);if(!group)throw new HttpError(404,'Group not found.');if(user.role==='student'&&group.owner_id!==user.id)throw new HttpError(403,'Select your own group.');if(!one(db,"SELECT id FROM active_users WHERE id=? AND role='panel'",panelId))throw new HttpError(404,'Panel member not found.');if(!one(db,'SELECT id FROM availability WHERE panel_id=? AND day=? AND start<=? AND end>=?',panelId,window.day,window.start,window.end))throw new HttpError(409,'Panel member is not available during this time.');checkTeaching(db,panelId,window);const active=all(db,"SELECT * FROM active_defenses WHERE day=? AND status IN ('pending','approved','completed')",window.day);if(active.some(d=>d.id!==existing?.id&&overlap(d,window)&&(d.group_id===groupId||d.panel_id===panelId||!ROOMS.includes(d.room)||d.room===room)))throw new HttpError(409,'Schedule conflict: group, panel or room is already booked.');const duplicate=one(db,"SELECT id FROM defenses WHERE group_id=? AND status IN ('pending','approved') AND id<>?",groupId,existing?.id||0);if(duplicate)throw new HttpError(409,'This group already has an active defense request.');let id;if(existing){run(db,'UPDATE defenses SET group_id=?,panel_id=?,day=?,start=?,end=?,room=?,notes=?,status=? WHERE id=?',groupId,panelId,window.day,window.start,window.end,room,notes,existing.status==='declined'?'pending':existing.status,existing.id);id=existing.id;}else{id=Number(run(db,'INSERT INTO defenses(id,group_id,panel_id,day,start,end,room,status,notes) VALUES(?,?,?,?,?,?,?,?,?)',nextDefenseId(db),groupId,panelId,window.day,window.start,window.end,room,'pending',notes).lastInsertRowid);}const result=getDefense(db,id);if(existing?.status==='approved'&&['group_id','panel_id','day','start','end','room'].some(k=>existing[k]!==result[k])){const previous=recipients(db,existing),next=recipients(db,result);recordScheduleNotice(db,existing,'cancelled',previous.filter(x=>!next.some(y=>y.id===x.id)));recordScheduleNotice(db,result,'updated',next);}db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}
}
export function transition(current,next){const allowed={pending:['approved','declined'],approved:['completed','declined'],declined:[],completed:[]};if(!allowed[current]?.includes(next))throw new HttpError(409,'Invalid status transition.');return next;}
// Calendar events use UTC instants converted from Philippine time (UTC+08:00).
// The npm ics package handles iCalendar serialization, escaping and line folding.
export function calendarFile(d){
 const instant=t=>Date.parse(`${d.day}T${t}:00+08:00`);
 const start=instant(d.start),end=instant(d.end);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new HttpError(400,'Invalid calendar event time.');
 const clean=s=>String(s??'').replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
 const {error,value}=createEvent({uid:`defense-${d.id}@defenseflow.local`,title:clean(d.title),location:clean(d.room),description:clean(`Capstone defense (PHT)${d.panel_name?'\nPanel: '+d.panel_name:''}`),start,end,startInputType:'utc',endInputType:'utc',startOutputType:'utc',endOutputType:'utc',status:'CONFIRMED',productId:'-//DefenseFlow//EN'});
 if(error||typeof value!=='string')throw new HttpError(500,'Calendar generation failed.');
 return value;
}
