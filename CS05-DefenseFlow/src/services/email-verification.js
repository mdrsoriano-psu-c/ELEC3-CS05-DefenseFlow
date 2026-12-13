import {randomBytes,createHash} from 'node:crypto';
import {one,run} from '../db/database.js';
import {HttpError} from './validation.js';
export function mailConfigured(){return Boolean(process.env.BREVO_API_KEY?.trim()&&process.env.MAIL_FROM_EMAIL?.trim());}
const digestToken=token=>'link:'+createHash('sha256').update(token).digest('hex');
export function verificationURL(token){
 const configured=process.env.APP_ORIGIN?.trim()||(process.env.NODE_ENV==='production'?'':`http://localhost:${process.env.PORT||3000}`);
 let origin;try{origin=new URL(configured);if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||!['https:','http:'].includes(origin.protocol)||(process.env.NODE_ENV==='production'&&origin.protocol!=='https:'))throw Error();}catch{throw new HttpError(503,'Verification link origin is not configured. Contact the coordinator.');}
 return origin.origin+'/verify-email#token='+token;
}
export function createMailer(fetcher=fetch){return async(email,link)=>{
 if(!mailConfigured())throw new HttpError(503,'Email service is not configured. Contact the coordinator.');
 try{
  const r=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY.trim(),'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({sender:{name:'DefenseFlow',email:process.env.MAIL_FROM_EMAIL.trim()},to:[{email}],subject:'Verify your DefenseFlow email',textContent:`Welcome to DefenseFlow. Open this one-time link to verify your email: ${link}\nThe link expires in 30 minutes. After verification, wait for coordinator approval and then sign in with your password. If you did not register, ignore this message.`}),signal:AbortSignal.timeout(8000)});
  if(!r.ok){if(process.env.NODE_ENV!=='test')console.warn('Verification email provider rejected request; HTTP status:',Number(r.status)||'unknown');throw Error('Mail provider rejected request');}
 }catch{throw new HttpError(503,'Unable to send verification link. Try resending later.');}
 };}
export async function issueLink(db,u,sendMail,now=Date.now()){
 const previous=one(db,'SELECT * FROM email_challenges WHERE user_id=?',u.id);
 if(previous&&now-previous.sent_at<60000)throw new HttpError(429,'Please wait 60 seconds before requesting another link.');
 const token=randomBytes(32).toString('hex'),digest=digestToken(token),link=verificationURL(token);
 run(db,'INSERT INTO email_challenges(user_id,digest,expires_at,sent_at,attempts) VALUES(?,?,?,?,0) ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,sent_at=excluded.sent_at,attempts=0',u.id,digest,now+1800000,now);
 try{await sendMail(u.email,link);}catch{run(db,'DELETE FROM email_challenges WHERE user_id=? AND digest=?',u.id,digest);throw new HttpError(503,'Unable to send verification link. Please use Resend link later.');}
}
export function confirmLink(db,token,now=Date.now()){
 const invalid=()=>new HttpError(400,'This verification link is invalid, expired or already used. Request a new link.');
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw invalid();
 db.exec('BEGIN IMMEDIATE');try{
  const c=one(db,`SELECT c.user_id,u.status FROM email_challenges c JOIN users u ON u.id=c.user_id WHERE c.digest=? AND c.expires_at>? AND u.email_verified_at IS NULL AND u.email NOT LIKE '%@example.test' AND u.role IN ('student','panel')`,digestToken(token),now);
  if(!c)throw invalid();
  run(db,'UPDATE users SET email_verified_at=CURRENT_TIMESTAMP WHERE id=?',c.user_id);
  run(db,'DELETE FROM email_challenges WHERE user_id=?',c.user_id);
  db.exec('COMMIT');return {email_verified:true,status:c.status};
 }catch(e){db.exec('ROLLBACK');throw e;}
}
