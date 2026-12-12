import { HttpError } from './validation.js';
// Cache by year; injected fetch keeps unit tests independent of the internet.
export function createHolidayService(fetcher=globalThis.fetch, ttl=86400000){
 const cache=new Map(); const pending=new Map();
 async function get(year){if(!Number.isInteger(year)||year<2000||year>2100)throw new HttpError(400,'Invalid holiday year.'); const hit=cache.get(year);if(hit&&Date.now()-hit.at<ttl)return hit.data; if(pending.has(year))return pending.get(year);
 const job=Promise.resolve().then(()=>fetcher(`https://nagerholidays.com/api/v4/Holidays/PH/${year}`,{signal:AbortSignal.timeout(5000)})).then(async res=>{if(!res.ok)throw Error(`HTTP ${res.status}`);const raw=await res.json();if(!Array.isArray(raw)||raw.some(x=>typeof x.date!=='string'||typeof (x.localName||x.name)!=='string'))throw Error('Invalid holiday data');const data=raw.filter(x=>x.nationalHoliday!==false&&(!x.holidayTypes||x.holidayTypes.includes("Public"))).map(x=>({date:x.date,name:x.localName||x.name}));cache.set(year,{at:Date.now(),data});return data;}).catch(()=>{if(hit)return hit.data;throw new HttpError(503,'Holiday service is temporarily unavailable. Please retry before scheduling.');}).finally(()=>pending.delete(year));pending.set(year,job);return job;
 }
 return {get,async check(day){const list=await get(Number(day.slice(0,4)));const holiday=list.find(h=>h.date===day);if(holiday)throw new HttpError(400,`No defense on ${holiday.name}.`);}};
}
