import {one} from '../db/database.js';
import {demoMode,canVerify} from './accounts.js';
import {mailConfigured} from './email-verification.js';

// Fixed recipient: the provisioned private verifier, never a public input.
export async function notifyCoordinator(db,id,role,fetcher=fetch){
 if(demoMode())return false;
 const verifier=one(db,"SELECT * FROM users WHERE verifier=1 AND email NOT LIKE '%@example.test'");
 if(!canVerify(verifier)||!mailConfigured())throw Error('Coordinator alert not configured');
 const u=new URL(process.env.APP_ORIGIN||'http://localhost:3000');
 if(u.username||u.password||u.pathname!=='/'||u.search||u.hash||!['https:','http:'].includes(u.protocol)||(process.env.NODE_ENV==='production'&&u.protocol!=='https:'))throw Error('Invalid coordinator alert origin');
 const label=role==='panel'?'Instructor':'Student';
 const response=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY.trim(),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({sender:{name:'DefenseFlow',email:process.env.MAIL_FROM_EMAIL.trim()},to:[{email:verifier.email}],subject:'DefenseFlow - New account awaiting approval',textContent:`A new ${label} registration (request #${id}) is waiting for your review.\n\nSign in to your private Coordinator account and open Account verification: ${u.origin}/\nReview the identity against school records before approving or rejecting. No approval takes place by opening this link.`}),signal:AbortSignal.timeout(8000)});
 if(!response.ok){if(process.env.NODE_ENV!=='test')console.warn('Coordinator alert provider rejected request; HTTP status:',Number(response.status)||'unknown');throw Error('Coordinator alert rejected');}
 return true;
}
