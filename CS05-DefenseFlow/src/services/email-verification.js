import {randomInt} from 'node:crypto';
import {one,run} from '../db/database.js';
import {hashPassword,verifyPassword} from '../utils/auth.js';
import {HttpError} from './validation.js';
export function mailConfigured(){return Boolean(process.env.BREVO_API_KEY?.trim()&&process.env.MAIL_FROM_EMAIL?.trim());}
export function createMailer(fetcher=fetch){return async(email,code)=>{
 if(!mailConfigured())throw new HttpError(503,'Email service is not configured. Contact the coordinator.');
 try{const r=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({sender:{name:'DefenseFlow',email:process.env.MAIL_FROM_EMAIL},to:[{email}],subject:'DefenseFlow email verification',textContent:`Your DefenseFlow verification code is ${code}. It expires in 10 minutes. Enter it only in the DefenseFlow registration verification form. If you did not register, ignore this email.`}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Mail provider rejected request');}catch{throw new HttpError(503,'Unable to send verification email right now. Try resending later.');}
 };}
export async function issueCode(db,u,sendMail,now=Date.now()){
 const previous=one(db,'SELECT * FROM email_challenges WHERE user_id=?',u.id);
 if(previous&&now-previous.sent_at<60000)throw new HttpError(429,'Please wait 60 seconds before requesting another code.');
 const code=String(randomInt(10000000,100000000));const digest=hashPassword(code);
 run(db,'INSERT INTO email_challenges(user_id,digest,expires_at,sent_at,attempts) VALUES(?,?,?,?,0) ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,sent_at=excluded.sent_at,attempts=0',u.id,digest,now+600000,now);
 try{await sendMail(u.email,code);}catch(e){run(db,'DELETE FROM email_challenges WHERE user_id=? AND digest=?',u.id,digest);throw new HttpError(503,'Unable to send verification email. Please use Resend code later.');}
}
export function confirmCode(db,u,code,now=Date.now()){
 if(typeof code!=='string'||!/^\d{8}$/.test(code))throw new HttpError(400,'Enter the 8-digit verification code.');
 const c=one(db,'SELECT * FROM email_challenges WHERE user_id=?',u.id);
 if(!c||c.expires_at<=now||c.attempts>=5)throw new HttpError(400,'Code expired or attempts exhausted. Request a new code.');
 if(!verifyPassword(code,c.digest)){run(db,'UPDATE email_challenges SET attempts=attempts+1 WHERE user_id=?',u.id);throw new HttpError(400,'Incorrect verification code.');}
 db.exec('BEGIN IMMEDIATE');try{run(db,'UPDATE users SET email_verified_at=CURRENT_TIMESTAMP WHERE id=?',u.id);run(db,'DELETE FROM email_challenges WHERE user_id=?',u.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
}
