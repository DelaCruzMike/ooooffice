/** Dates and times as the office has them. It has no summer time, so a fixed distance is exact. */
export const TIME_ZONE='Asia/Manila',OFFSET=8*3600000,MINUTE=60000,DAY=86400000;
export const dayOf=(ms:number)=>new Date(ms+OFFSET).toISOString().slice(0,10);
/** The moment a day starts. */
export const midnight=(date:string)=>Date.parse(`${date}T00:00:00Z`)-OFFSET;
export const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&dayOf(midnight(v))===v;
/** 0 is Sunday. */
export const weekday=(date:string)=>new Date(`${date}T00:00:00Z`).getUTCDay();
export const dayAfter=(date:string,days=1)=>dayOf(midnight(date)+days*DAY);
/** "9:15 PM" to minutes and back. */
export function minutesOf(text:unknown):number|null{const m=typeof text==='string'&&/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$/i.exec(text);if(!m)return null;let h=Number(m[1]);const min=Number(m[2]);if(min>59||(m[3]?h<1||h>12:h>23))return null;if(m[3]){h%=12;if(m[3].toUpperCase()==='PM')h+=12;}return h*60+min;}
export const clock=(minutes:number)=>`${Math.floor(minutes/60)%12||12}:${String(minutes%60).padStart(2,'0')} ${minutes%1440<720?'AM':'PM'}`;
