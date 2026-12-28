/**
 * Shifts, who works them, and the tasks that come back every shift. The rules are those of the team's own task sheet:
 * two shifts of twelve hours, a fixed week per person, somebody else can cover a shift, and the recurring tasks of a
 * shift are dealt out in turn among whoever works it.
 */
export type ShiftName='Morning'|'Night';
export const SHIFT_NAMES:readonly ShiftName[]=['Morning','Night'];
/** The office's own time. It has no summer time, so a fixed distance is exact. */
export const TIME_ZONE='Asia/Manila',OFFSET=8*3600000;
const MINUTE=60000,DAY=86400000,MORNING=9*60,NIGHT=21*60;
/** `date` is the day the shift started on: a night shift keeps it after midnight. */
export type Shift={name:ShiftName;date:string;start:number;end:number};
export const dayOf=(ms:number)=>new Date(ms+OFFSET).toISOString().slice(0,10);
const midnight=(date:string)=>Date.parse(`${date}T00:00:00Z`)-OFFSET;
export const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&dayOf(midnight(v))===v;
export function shiftOn(date:string,name:ShiftName):Shift{const start=midnight(date)+(name==='Morning'?MORNING:NIGHT)*MINUTE;return {name,date,start,end:start+DAY/2};}
export function shiftAt(now:number):Shift{const m=shiftOn(dayOf(now),'Morning');return now<m.start?shiftOn(dayOf(now-DAY),'Night'):now<m.end?m:shiftOn(m.date,'Night');}
export const shiftAfter=(s:Shift)=>shiftAt(s.end);
export const sameShift=(a:Shift,b:Shift)=>a.start===b.start;
/** 0 is Sunday. */
export const weekday=(date:string)=>new Date(`${date}T00:00:00Z`).getUTCDay();

/** One person's week, Sunday first: M morning, N night, - off. The order of the list is the order tasks are dealt out in. */
export type RotaLine={person:string;week:string};
/** Somebody works a shift in somebody else's place. */
export type Cover={id:number;date:string;shift:ShiftName;original:string;covering:string;reason:string;active:boolean};
export type Routine={code:string;title:string;details:string;frequency:'Daily'|'Monthly';shift:ShiftName;priority:string;/** Minutes after midnight, office time. */due:number;/** Only for monthly ones. */day:number|null;active:boolean;notes:string};
/** A department's shifts and recurring tasks. */
export type Plan={department:string;rota:RotaLine[];routines:Routine[];covers:Cover[]};
export const validWeek=(v:unknown):v is string=>typeof v==='string'&&/^[MN-]{7}$/.test(v);
/** Who has this shift in their week, without anyone covering. */
export const planned=(p:Pick<Plan,'rota'>,s:Shift)=>p.rota.filter(r=>r.week[weekday(s.date)]===s.name[0]).map(r=>r.person);
/** Who really works it. Whoever covers takes the other one's place, so nobody else's share of the tasks changes. */
export function onShift(p:Pick<Plan,'rota'|'covers'>,s:Shift){let on=planned(p,s);for(const c of p.covers)if(c.active&&c.date===s.date&&c.shift===s.name)on=on.includes(c.covering)?on.filter(x=>x!==c.original):on.includes(c.original)?on.map(x=>x===c.original?c.covering:x):[...on,c.covering];return on;}
/** The next shift somebody works, and who. */
export function nextUp(p:Pick<Plan,'rota'|'covers'>,now:number):{shift:Shift;people:string[]}|null{let s=shiftAfter(shiftAt(now));for(let i=0;i<14;i++,s=shiftAfter(s)){const people=onShift(p,s);if(people.length)return {shift:s,people};}return null;}
/** The recurring tasks of a shift, in their own order. */
export const routinesOf=(p:Pick<Plan,'routines'>,s:Shift)=>p.routines.filter(r=>r.active&&r.shift===s.name&&(r.frequency==='Daily'||r.day===Number(s.date.slice(8)))).sort((a,b)=>a.code<b.code?-1:1);
/** Times after midnight belong to the second half of a night shift. */
export const dueIn=(r:Pick<Routine,'due'|'shift'>,s:Shift)=>midnight(s.date)+(r.due+(r.shift==='Night'&&r.due<MORNING?1440:0))*MINUTE;
/** One occurrence of a recurring task. There is never more than one of each. */
export const occurrence=(r:Pick<Routine,'code'>,s:Shift)=>`${r.code}-${s.date.replaceAll('-','')}`;
/** Dealt out in turn: the first to the first person, the second to the second, and so on. */
export const dealOut=<T,>(list:readonly T[],people:readonly string[])=>list.map((item,i)=>({item,person:people[i%people.length]}));
/** "9:15 PM" to minutes and back. */
export function minutesOf(text:unknown):number|null{const m=typeof text==='string'&&/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$/i.exec(text);if(!m)return null;let h=Number(m[1]);const min=Number(m[2]);if(min>59||(m[3]?h<1||h>12:h>23))return null;if(m[3]){h%=12;if(m[3].toUpperCase()==='PM')h+=12;}return h*60+min;}
export const clock=(minutes:number)=>`${Math.floor(minutes/60)%12||12}:${String(minutes%60).padStart(2,'0')} ${minutes%1440<720?'AM':'PM'}`;
/** The next free code in a series: DAILY-M-027. */
export function newCode(routines:readonly Routine[],r:Pick<Routine,'frequency'|'shift'>){const series=`${r.frequency.toUpperCase()}-${r.shift[0]}-`,n=routines.filter(x=>x.code.startsWith(series)).map(x=>Number(x.code.slice(series.length))||0);return series+String(Math.max(0,...n)+1).padStart(3,'0');}
