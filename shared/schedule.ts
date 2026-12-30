import {clock,DAY,midnight,MINUTE,minutesOf,validDate,weekday} from './office-time.js';
/**
 * Who is expected when. Somebody can have more than one schedule (two on different days, say), a temporary one goes
 * before all others for its dates, and without fixed days there are no hours to keep. All of it in office time.
 */
export type Schedule={
 id:number;/** By their account address, like in the tasks. */person:string;
 from:string;/** The last day, or no end. */until:string|null;
 /** Minutes after midnight. An end at or before the start is on the next day. */
 start:number;end:number;
 /** Seven times 1 or 0, Sunday first. Nothing but zeros: no fixed days. */
 days:string;temporary:boolean;paused:boolean;
};
export type NewSchedule=Omit<Schedule,'id'>;
export const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] as const,NO_DAYS='0000000',LONGEST_TEMPORARY=62;
export const validDays=(v:unknown):v is string=>typeof v==='string'&&/^[01]{7}$/.test(v);
export const hasDays=(s:Pick<Schedule,'days'>)=>s.days!==NO_DAYS;
export type ScheduleState='active'|'upcoming'|'paused'|'ended';
export const stateOf=(s:Pick<Schedule,'from'|'until'|'paused'>,today:string):ScheduleState=>s.until!==null&&s.until<today?'ended':s.paused?'paused':s.from>today?'upcoming':'active';
/** What counts for somebody on a day: their temporary schedule if there is one, otherwise the usual ones. */
export function countsOn(all:readonly Schedule[],person:string,date:string){const its=all.filter(s=>s.person===person&&!s.paused&&s.from<=date&&(s.until===null||date<=s.until)),temporary=its.filter(s=>s.temporary);return temporary.length?temporary:its;}
/** Somebody at work. `date` is the day it began on. */
export type Work={person:string;date:string;start:number;end:number;/** In whose place. */instead?:string};
export function workOn(all:readonly Schedule[],person:string,date:string):Work|null{
 const s=countsOn(all,person,date).find(s=>s.days[weekday(date)]==='1');if(!s)return null;
 const at=midnight(date);return {person,date,start:at+s.start*MINUTE,end:at+(s.end<=s.start?s.end+1440:s.end)*MINUTE};
}
/** Everyone with a schedule, in the order they got it: that is also the order tasks are dealt out in. */
export const scheduled=(p:{schedules:readonly Schedule[]})=>[...new Set(p.schedules.map(s=>s.person))];

/** "Mon–Fri", "Thu–Sun", "Mon, Wed–Fri", "Every day". */
export function daysText(days:string){
 if(days===NO_DAYS)return 'No fixed days';if(days==='1111111')return 'Every day';
 const on=(i:number)=>days[(i+7)%7]==='1',runs:string[]=[];
 // From the first day after a free one, so that a week over the weekend stays in one piece.
 const starts=[0,1,2,3,4,5,6].filter(i=>on(i)&&!on(i-1));
 for(const i of starts){let n=1;while(on(i+n))n++;runs.push(n===1?DAYS[i]:n===2?`${DAYS[i]}, ${DAYS[(i+1)%7]}`:`${DAYS[i]}–${DAYS[(i+n-1)%7]}`);}
 return runs.join(', ');
}
export const hoursText=(s:Pick<Schedule,'start'|'end'>)=>`${clock(s.start)} – ${clock(s.end)}`;
export const lengthOf=(s:Pick<Schedule,'start'|'end'>)=>(s.end-s.start+1440)%1440||1440;

const overlap=(a:NewSchedule,b:NewSchedule)=>(a.until===null||b.from<=a.until)&&(b.until===null||a.from<=b.until);
/** Two that would both count on the same day. A temporary one next to a usual one is no problem: that is what it is for. */
export const clash=(a:NewSchedule,b:NewSchedule)=>a.person===b.person&&!a.paused&&!b.paused&&a.temporary===b.temporary&&overlap(a,b)&&(!hasDays(a)||!hasDays(b)||[...a.days].some((d,i)=>d==='1'&&b.days[i]==='1'));
/** What somebody filled in, or what is wrong with it. */
export function readSchedule(d:Record<string,unknown>,person:string,today:string,old?:Schedule):NewSchedule{
 if(!validDate(d.from))throw new Error('Choose the first day.');
 const until=d.until===null||d.until===undefined||d.until===''?null:d.until,temporary=d.temporary===true,days=d.days;
 if(until!==null&&!validDate(until))throw new Error('Choose a valid last day, or leave it empty.');
 if(until!==null&&until<d.from)throw new Error('The last day is before the first.');
 if(until!==null&&until<today&&!old)throw new Error('Those days are over already.');
 if(Math.abs(midnight(d.from)-midnight(today))>800*DAY)throw new Error('Choose a first day within the next two years.');
 if(temporary&&until===null)throw new Error('A temporary schedule needs a last day.');
 if(temporary&&midnight(until!)-midnight(d.from)>=LONGEST_TEMPORARY*DAY)throw new Error(`A temporary schedule lasts ${LONGEST_TEMPORARY} days at most.`);
 if(!validDays(days))throw new Error('Choose the working days.');
 if(days===NO_DAYS){if(d.open!==true)throw new Error('Choose at least one working day, or “No fixed days”.');return {person,from:d.from,until,start:0,end:0,days,temporary,paused:old?.paused??false};}
 const start=minutesOf(d.start),end=minutesOf(d.end);if(start===null||end===null)throw new Error('Choose the hours.');if(start===end)throw new Error('The hours start and end at the same time.');
 return {person,from:d.from,until,start,end,days,temporary,paused:old?.paused??false};
}

/** Rows of a file: Name, From, Until, Start, End, Days, Temporary. Days as "Mon-Fri" or "Sun, Tue, Thu", or "None". */
export const CSV_HEAD='Name,From,Until,Start,End,Days,Temporary';
function daysFrom(text:string){
 const t=text.trim().toLowerCase();if(/^(none|no fixed days)$/.test(t))return NO_DAYS;if(/^(daily|every ?day|all)$/.test(t))return '1111111';
 const days=Array(7).fill('0'),find=(w:string)=>DAYS.findIndex(d=>w.trim().startsWith(d.toLowerCase()));
 for(const part of t.split(/[,;/ ]+(?![-–])/).join(',').replace(/,?\s*[-–]\s*,?/g,'-').split(',').filter(Boolean)){
  const [a,b]=part.split('-').map(find);if(a<0||b===undefined&&part.includes('-')||b!==undefined&&b<0)return null;
  for(let i=a;;i=(i+1)%7){days[i]='1';if(b===undefined||i===b)break;}
 }
 const made=days.join('');return made===NO_DAYS?null:made;
}
function cells(line:string){const out:string[]=[];let now='',inside=false;for(let i=0;i<line.length;i++){const c=line[i];if(inside){if(c==='"'){if(line[i+1]==='"'){now+='"';i++;}else inside=false;}else now+=c;}else if(c==='"')inside=true;else if(c===','){out.push(now);now='';}else now+=c;}return [...out,now].map(c=>c.trim());}
export type CsvRow={people:string[];from:string;until:string|null;start:string;end:string;days:string;open:boolean;temporary:boolean};
export function readCsv(text:string,people:readonly {id:string;name:string}[]):CsvRow[]{
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).map((l,i)=>({l,n:i+1})).filter(x=>x.l.trim());if(!lines.length)throw new Error('This file is empty.');
 const head=cells(lines[0].l).map(h=>h.toLowerCase()),at=(...names:string[])=>head.findIndex(h=>names.includes(h)),col={name:at('name','employee','person'),from:at('from','effective from','first day'),until:at('until','last day'),start:at('start','hours from'),end:at('end','hours to'),days:at('days','working days'),temporary:at('temporary')};
 if([col.name,col.from,col.start,col.end,col.days].some(i=>i<0))throw new Error(`The first line has to be: ${CSV_HEAD}`);
 if(lines.length>301)throw new Error('That is more than 300 lines at once.');
 return lines.slice(1).map(({l,n})=>{
  const c=cells(l),get=(i:number)=>i<0?'':c[i]??'',who=get(col.name).toLowerCase(),found=people.filter(p=>p.name.toLowerCase()===who||p.id.toLowerCase()===who),wrong=(what:string)=>new Error(`Line ${n}: ${what}`);
  if(!found.length)throw wrong(`nobody here is called “${get(col.name)}”.`);if(found.length>1)throw wrong(`more than one person is called “${get(col.name)}”. Use their email address.`);
  const days=daysFrom(get(col.days));if(!days)throw wrong('the days cannot be read. Write them like Mon-Fri or Sun, Tue, Thu.');
  if(!validDate(get(col.from)))throw wrong('write the first day like 2026-12-30.');const until=get(col.until)||null;if(until&&!validDate(until))throw wrong('write the last day like 2026-12-30, or leave it empty.');
  if(days!==NO_DAYS&&(minutesOf(get(col.start))===null||minutesOf(get(col.end))===null))throw wrong('write the hours like 9:00 AM or 21:00.');
  return {people:[found[0].id],from:get(col.from),until,start:get(col.start),end:get(col.end),days,open:days===NO_DAYS,temporary:/^(yes|y|true|1|x)$/i.test(get(col.temporary))};
 });
}
