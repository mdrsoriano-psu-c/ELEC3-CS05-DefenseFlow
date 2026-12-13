import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verificationURL} from '../src/services/email-verification.js';
test('production verification URLs use configured HTTPS origin only',()=>{
 const saved={origin:process.env.APP_ORIGIN,env:process.env.NODE_ENV};try{
 process.env.NODE_ENV='production';process.env.APP_ORIGIN='https://defenseflow.example.org';assert.equal(verificationURL('a'.repeat(64)),'https://defenseflow.example.org/verify-email#token='+'a'.repeat(64));
 for(const origin of ['', 'http://example.org','https://example.org/path','https://user:pass@example.org']){process.env.APP_ORIGIN=origin;assert.throws(()=>verificationURL('a'.repeat(64)),{status:503});}
 }finally{for(const [k,v] of [['APP_ORIGIN',saved.origin],['NODE_ENV',saved.env]]){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
test('verification landing page uses an explicit confirmation action and no code entry',()=>{
 const html=readFileSync(new URL('../public/verify-email.html',import.meta.url),'utf8'),js=readFileSync(new URL('../public/verify-email.js',import.meta.url),'utf8');assert.match(html,/id="verify-link"/);assert.match(js,/addEventListener\('click'/);assert.match(js,/history.replaceState/);assert.doesNotMatch(html,/name="code"/);
});
