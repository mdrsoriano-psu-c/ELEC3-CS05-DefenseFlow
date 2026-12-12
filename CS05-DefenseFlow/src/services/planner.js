import {nextDefenseId} from './notifications.js';
import {createHash} from 'node:crypto';
import {all,one,run} from '../db/database.js';
import {HttpError,validDay,today,overlap} from './validation.js';
export const ROOMS=Object.freeze(['Room 1','Room 2','Room 3']);
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const time=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
export function validateRoom(room){if(!ROOMS.includes(room))throw new HttpError(400,'Select one of the three capstone defense rooms.');return room;}
// CSV template intentionally accepts only three unquoted date/time columns.
export function parseTeachingCSV(csv,now=today()){
 if(typeof csv!=='string'||csv.length>40000)throw new HttpError(400,'Upload a CSV up to 40 KB.');
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(x=>x.trim());
 if(lines.shift()?.trim().toLowerCase()!=='date,start,end')throw new HttpError(400,'CSV header must be date,start,end.');
 if(!lines.length||lines.length>500)throw new HttpError(400,'Include 1–500 schedule rows.');
 const byDay=new Map();
 for(const [i,line] of lines.entries()){
  const parts=line.split(',').map(x=>x.trim());const [day,start,end]=parts;
  if(parts.length!==3)throw new HttpError(400,`Row ${i+2}: use date,start,end.`);
  const date=validDay(day);if(day<now||[0,6].includes(date.getUTCDay()))throw new HttpError(400,`Row ${i+2}: select a current or future weekday.`);
  if(!byDay.has(day))byDay.set(day,[]);const rows=byDay.get(day);
  if(!start&&!end) {if(rows.length)throw new HttpError(400,`Row ${i+2}: blank times must be the only row for that date.`);rows.push(null);continue;}
  if(!clock.test(start)||!clock.test(end)||start>=end||rows.includes(null))throw new HttpError(400,`Row ${i+2}: invalid teaching time or conflicting blank row.`);
  rows.push({day,start,end});
 }
 return [...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([day,rows])=>({day,busy:rows.filter(Boolean).sort((a,b)=>a.start.localeCompare(b.start))}));
}
export function freeWindows(day,busy){let cursor=480;const out=[];for(const row of [...busy].sort((a,b)=>a.start.localeCompare(b.start))){const start=Math.max(480,Math.min(1020,mins(row.start))),end=Math.max(480,Math.min(1020,mins(row.end)));if(start-cursor>=30)out.push({day,start:time(cursor),end:time(start)});cursor=Math.max(cursor,end);}if(1020-cursor>=30)out.push({day,start:time(cursor),end:'17:00'});return out;}
export function importTeaching(db,panelId,csv){const days=parseTeachingCSV(csv).map(x=>({...x,free:freeWindows(x.day,x.busy)}));db.exec('BEGIN IMMEDIATE');try{
 for(const d of days){const linked=all(db,"SELECT * FROM defenses WHERE panel_id=? AND day=? AND status IN ('pending','approved','completed')",panelId,d.day);if(linked.some(x=>!d.free.some(w=>w.start<=x.start&&w.end>=x.end)))throw new HttpError(409,`Import would conflict with a defense on ${d.day}. No schedules were changed.`);}
 for(const d of days){run(db,'DELETE FROM availability WHERE panel_id=? AND day=?',panelId,d.day);for(const w of d.free)run(db,'INSERT INTO availability(panel_id,day,start,end) VALUES(?,?,?,?)',panelId,d.day,w.start,w.end);run(db,'INSERT INTO teaching_imports(panel_id,day,busy_json) VALUES(?,?,?) ON CONFLICT(panel_id,day) DO UPDATE SET busy_json=excluded.busy_json',panelId,d.day,JSON.stringify(d.busy));}
 db.exec('COMMIT');return {days:days.length,windows:days.reduce((n,d)=>n+d.free.length,0),records:days};
 }catch(e){db.exec('ROLLBACK');throw e;}}
export function checkTeaching(db,panelId,w){const row=one(db,'SELECT busy_json FROM teaching_imports WHERE panel_id=? AND day=?',panelId,w.day);if(row&&JSON.parse(row.busy_json).some(b=>overlap(b,w)))throw new HttpError(409,'Availability overlaps an imported teaching schedule.');}
export function validatePlan(body,now=today()){if(!body||typeof body!=='object'||Array.isArray(body))throw new HttpError(400,'Invalid schedule settings.');const {from,to}=body;const a=validDay(from),b=validDay(to);const duration=Number(body.duration);if(from<now||to<from||(+b-+a)/86400000>30)throw new HttpError(400,'Choose a current or future date range of at most 31 days.');if(![30,45,60,90,120].includes(duration))throw new HttpError(400,'Choose a valid defense duration.');return {from,to,duration};}
export function buildPlan(db,settings,holidays,currentDay=today(),currentTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())){
 const {from,to,duration}=settings;const groups=all(db,"SELECT g.id,g.title FROM active_groups g WHERE NOT EXISTS (SELECT 1 FROM defenses d WHERE d.group_id=g.id AND d.status IN ('pending','approved','completed')) ORDER BY g.id");
 const windows=all(db,'SELECT a.*,u.name AS panel_name FROM active_availability a JOIN active_users u ON u.id=a.panel_id WHERE day BETWEEN ? AND ? ORDER BY day,start,panel_id',from,to);
 const active=all(db,"SELECT * FROM active_defenses WHERE day BETWEEN ? AND ? AND status IN ('pending','approved','completed')",from,to);const proposed=[],unscheduled=[];const booked=[...active];
 const days=[...new Set(windows.map(w=>w.day))].filter(d=>!holidays.has(d)&&![0,6].includes(validDay(d).getUTCDay()));
 for(const g of groups){let found;outer:for(const day of days){for(let n=480;n+duration<=1020;n+=15){const start=time(n),end=time(n+duration);if(day===currentDay&&start<currentTime)continue;if(start<'13:00'&&end>'12:00')continue;const slot={day,start,end};if(booked.some(d=>!ROOMS.includes(d.room)&&overlap(d,slot)))continue;const eligible=windows.filter(w=>w.day===day&&w.start<=start&&w.end>=end);for(const w of eligible){if(booked.some(d=>d.panel_id===w.panel_id&&overlap(d,slot)))continue;for(const room of ROOMS){if(booked.some(d=>d.room===room&&overlap(d,slot)))continue;found={group_id:g.id,title:g.title,panel_id:w.panel_id,panel_name:w.panel_name,room,...slot};break outer;}}}}
 if(found){proposed.push(found);booked.push(found);}else unscheduled.push({group_id:g.id,title:g.title,reason:'No conflict-free panel and room slot in selected dates.'});}
 return {proposed,unscheduled};
}
export async function generatePlan(db,holiday,body,commit=false){const settings=validatePlan(body);const years=[...new Set([Number(settings.from.slice(0,4)),Number(settings.to.slice(0,4))])];const holidays=new Set((await Promise.all(years.map(y=>holiday.get(y)))).flat().map(h=>h.date));const fingerprint=plan=>createHash('sha256').update(JSON.stringify({settings,plan})).digest('hex');if(!commit){const plan=buildPlan(db,settings,holidays);return {...plan,preview:fingerprint(plan)};}db.exec('BEGIN IMMEDIATE');try{const plan=buildPlan(db,settings,holidays);if(typeof body.preview!=='string'||body.preview!==fingerprint(plan))throw new HttpError(409,'Schedule availability changed. Preview the plan again.');for(const p of plan.proposed)run(db,'INSERT INTO defenses(id,group_id,panel_id,day,start,end,room,status,notes) VALUES(?,?,?,?,?,?,?,?,?)',nextDefenseId(db),p.group_id,p.panel_id,p.day,p.start,p.end,p.room,'pending','Generated from panel availability');db.exec('COMMIT');return plan;}catch(e){db.exec('ROLLBACK');throw e;}}
