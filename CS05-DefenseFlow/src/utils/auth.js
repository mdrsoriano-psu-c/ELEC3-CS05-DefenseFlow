import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export function hashPassword(password) { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password,salt,64).toString('hex')}`; }
export function verifyPassword(password, stored) { if(typeof password !== 'string' || !stored) return false; const [salt,key]=stored.split(':'); if(!salt || !key) return false; const digest=scryptSync(password,salt,64); const expected=Buffer.from(key,'hex'); return digest.length===expected.length && timingSafeEqual(digest,expected); }
export function newToken(){ return randomBytes(32).toString('hex'); }
