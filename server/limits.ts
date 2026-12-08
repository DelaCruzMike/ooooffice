import type {IncomingHttpHeaders} from 'node:http';
// A small per-address limit for the HTTP side (sign-in checks, admission, admin calls), so nobody can hammer the
// server or make it hammer Supabase. Generous for people (a whole team may share one office network), tight enough to stop floods.
const windows=new Map<string,{at:number;count:number}>();
/** The visitor's address: Render puts it first in X-Forwarded-For. */
export function clientAddress(headers:IncomingHttpHeaders,fallback?:string){return String(headers['x-forwarded-for']||'').split(',')[0].trim()||fallback||'unknown';}
export function allow(key:string,limit:number,windowMs=10000){
 const now=Date.now();if(windows.size>10000)for(const [k,w] of windows)if(now-w.at>windowMs)windows.delete(k);
 let w=windows.get(key);if(!w||now-w.at>windowMs){w={at:now,count:0};windows.set(key,w);}
 return ++w.count<=limit;
}
