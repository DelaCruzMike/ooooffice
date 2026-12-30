import {DAY,dayAfter,dayOf,midnight,MINUTE} from './office-time.js';
import {scheduled,workOn,type Schedule,type Work} from './schedule.js';
export * from './office-time.js';
export * from './schedule.js';
/**
 * Shifts, who works them, and the tasks that come back every shift. Two shifts of twelve hours; who works them follows
 * from the schedules, somebody else can cover a shift, and the recurring tasks of a shift are dealt out in turn among
 * whoever works it.
 */
export type ShiftName='Morning'|'Night';
export const SHIFT_NAMES:readonly ShiftName[]=['Morning','Night'];
const MORNING=9*60,NIGHT=21*60;
/** `date` is the day the shift started on: a night shift keeps it after midnight. */
export type Shift={name:ShiftName;date:string;start:number;end:number};
export function shiftOn(date:string,name:ShiftName):Shift{const start=midnight(date)+(name==='Morning'?MORNING:NIGHT)*MINUTE;return {name,date,start,end:start+DAY/2};}
export function shiftAt(now:number):Shift{const m=shiftOn(dayOf(now),'Morning');return now<m.start?shiftOn(dayOf(now-DAY),'Night'):now<m.end?m:shiftOn(m.date,'Night');}
export const shiftAfter=(s:Shift)=>shiftAt(s.end);
export const sameShift=(a:Shift,b:Shift)=>a.start===b.start;
/** Hours need not be those of a shift: somebody belongs to the one they spend most of their time in. */
export function shiftOf(w:Pick<Work,'start'|'end'>):Shift{let best=shiftAt(w.start),most=0;for(let s=best;s.start<w.end;s=shiftAfter(s)){const n=Math.min(s.end,w.end)-Math.max(s.start,w.start);if(n>most){most=n;best=s;}}return best;}

/** Somebody works a shift in somebody else's place. */
export type Cover={id:number;date:string;shift:ShiftName;original:string;covering:string;reason:string;active:boolean};
export type Routine={code:string;title:string;details:string;frequency:'Daily'|'Monthly';shift:ShiftName;priority:string;/** Minutes after midnight, office time. */due:number;/** Only for monthly ones. */day:number|null;active:boolean;notes:string;/** Who gets it: a role, or empty for anyone on the shift. */role:string;/** The first day it comes. */startsOn:string|null};
/** A department's schedules and recurring tasks. */
export type Plan={department:string;schedules:Schedule[];routines:Routine[];covers:Cover[]};
type Who=Pick<Plan,'schedules'>;
const around=(date:string)=>[dayAfter(date,-1),date,dayAfter(date)];
/** Who is scheduled for a shift, without anyone covering. */
export const planned=(p:Who,s:Shift)=>scheduled(p).filter(person=>around(s.date).some(date=>{const w=workOn(p.schedules,person,date);return w!==null&&sameShift(shiftOf(w),s);}));
/** Who really works it. Whoever covers takes the other one's place, so nobody else's share of the tasks changes. */
export function onShift(p:Who&Pick<Plan,'covers'>,s:Shift){let on=planned(p,s);for(const c of p.covers)if(c.active&&c.date===s.date&&c.shift===s.name)on=on.includes(c.covering)?on.filter(x=>x!==c.original):on.includes(c.original)?on.map(x=>x===c.original?c.covering:x):[...on,c.covering];return on;}
/** The next shift somebody works, and who. */
export function nextUp(p:Who&Pick<Plan,'covers'>,now:number):{shift:Shift;people:string[]}|null{let s=shiftAfter(shiftAt(now));for(let i=0;i<14;i++,s=shiftAfter(s)){const people=onShift(p,s);if(people.length)return {shift:s,people};}return null;}
/** Everyone's work from the day before to the day after, with whoever covers in the place of the other. */
export function worksAround(p:Who&Pick<Plan,'covers'>,date:string):Work[]{
 let all=scheduled(p).flatMap(person=>around(date).flatMap(d=>workOn(p.schedules,person,d)??[]));
 for(const c of p.covers)if(c.active&&around(date).includes(c.date)){const s=shiftOn(c.date,c.shift),its=(w:Work,who:string)=>w.person===who&&sameShift(shiftOf(w),s),there=all.some(w=>its(w,c.covering));all=all.flatMap(w=>its(w,c.original)?there?[]:[{...w,person:c.covering,instead:c.original}]:[w]);}
 return all;
}
/** The recurring tasks of a shift, in their own order. */
export const routinesOf=(p:Pick<Plan,'routines'>,s:Shift)=>p.routines.filter(r=>r.active&&r.shift===s.name&&(r.startsOn===null||r.startsOn<=s.date)&&(r.frequency==='Daily'||r.day===Number(s.date.slice(8)))).sort((a,b)=>a.code<b.code?-1:1);
/** Times after midnight belong to the second half of a night shift. */
export const dueIn=(r:Pick<Routine,'due'|'shift'>,s:Shift)=>midnight(s.date)+(r.due+(r.shift==='Night'&&r.due<MORNING?1440:0))*MINUTE;
/** One occurrence of a recurring task. There is never more than one of each. */
export const occurrence=(r:Pick<Routine,'code'>,s:Shift)=>`${r.code}-${s.date.replaceAll('-','')}`;
/** Dealt out in turn: each to whoever has the fewest so far, and works at that time if anybody does. */
export function dealOut<T>(list:readonly T[],people:readonly string[],there:(item:T,person:string)=>boolean=()=>true){
 const has=new Map<string,number>(people.map(p=>[p,0]));
 return list.map(item=>{const at=people.filter(p=>there(item,p)),from=at.length?at:people,person=from.reduce((a,b)=>has.get(b)!<has.get(a)!?b:a);has.set(person,has.get(person)!+1);return {item,person};});
}
/** The next free code in a series: DAILY-M-027. */
export function newCode(routines:readonly Routine[],r:Pick<Routine,'frequency'|'shift'>){const series=`${r.frequency.toUpperCase()}-${r.shift[0]}-`,n=routines.filter(x=>x.code.startsWith(series)).map(x=>Number(x.code.slice(series.length))||0);return series+String(Math.max(0,...n)+1).padStart(3,'0');}
