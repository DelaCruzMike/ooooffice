import test from 'node:test';
import assert from 'node:assert/strict';
import {clock,dealOut,dueIn,minutesOf,newCode,nextUp,occurrence,onShift,routinesOf,shiftAfter,shiftAt,shiftOn,validDate,weekday,type Cover,type Plan,type Routine,type Schedule} from '../shared/shifts';
const at=(manila:string)=>Date.parse(`${manila}:00+08:00`),r=(code:string,shift:Routine['shift'],due:number,more:Partial<Routine>={}):Routine=>({code,title:code,details:'',frequency:'Daily',shift,priority:'Normal',due,day:null,active:true,notes:'',role:'',startsOn:null,...more});
/** A whole week of shifts: M morning, N night, - off, Sunday first. */
const week=(id:number,person:string,w:string):Schedule=>({id,person,from:'2026-12-01',until:null,start:w.includes('M')?540:1260,end:w.includes('M')?1260:540,days:[...w].map(l=>l==='-'?'0':'1').join(''),temporary:false,paused:false});
const cover=(id:number,original:string,covering:string,more:Partial<Cover>={}):Cover=>({id,date:'2026-12-30',shift:'Morning',original,covering,reason:'x',active:true,...more});
const plan:Plan={department:'d',schedules:[week(1,'a','MMMM---'),week(2,'b','NNNN---'),week(3,'c','---MMMM')],routines:[],covers:[]};
test('two shifts of twelve hours, in Manila time; the night keeps the day it began on',()=>{
 for(const [t,name,date] of [['2026-12-28T09:00','Morning','2026-12-28'],['2026-12-28T20:59','Morning','2026-12-28'],['2026-12-28T21:00','Night','2026-12-28'],['2026-12-29T00:10','Night','2026-12-28'],['2026-12-29T08:59','Night','2026-12-28'],['2027-01-01T03:00','Night','2026-12-31']] as const){const s=shiftAt(at(t));assert.deepEqual([s.name,s.date],[name,date],t);assert.ok(s.start<=at(t)&&at(t)<s.end);}
 const s=shiftOn('2026-12-31','Morning'),n=shiftAfter(s);assert.deepEqual([n.name,n.date],['Night','2026-12-31']);assert.deepEqual([shiftAfter(n).name,shiftAfter(n).date],['Morning','2027-01-01']);assert.equal(weekday('2026-12-28'),1);
});
test('who works: the week, whoever covers, and who comes next',()=>{
 assert.deepEqual(onShift(plan,shiftOn('2026-12-28','Morning')),['a']);assert.deepEqual(onShift(plan,shiftOn('2026-12-30','Morning')),['a','c']);assert.deepEqual(onShift(plan,shiftOn('2026-12-31','Night')),[]);
 const on=(...covers:Cover[])=>onShift({...plan,covers},shiftOn('2026-12-30','Morning')).join();assert.equal(on(cover(1,'a','b')),'b,c','in the same place, so nobody’s share changes');assert.equal(on(cover(1,'a','c')),'c');assert.equal(on(cover(1,'a','b'),cover(2,'b','a')),'a,c');assert.equal(on(cover(1,'a','b',{active:false})),'a,c');assert.equal(on(cover(1,'a','b',{shift:'Night'})),'a,c');
 assert.deepEqual(nextUp(plan,at('2026-12-28T10:00'))!.people,['b']);const later=nextUp(plan,at('2026-12-31T10:00'))!;assert.deepEqual([later.people,later.shift.date,later.shift.name],[['c'],'2027-01-01','Morning'],'a night nobody works is skipped');assert.equal(nextUp({schedules:[],covers:[]},at('2026-12-28T10:00')),null);
});
test('recurring tasks: which ones, when they are due, and in whose hands',()=>{
 const routines=[r('N-2','Night',60),r('N-1','Night',1290),r('M-1','Morning',600),r('OFF','Night',1300,{active:false}),r('MON','Night',1300,{frequency:'Monthly',day:28}),r('SOON','Night',1300,{startsOn:'2026-12-29'})],s=shiftOn('2026-12-28','Night');
 assert.deepEqual(routinesOf({routines},s).map(x=>x.code),['MON','N-1','N-2']);assert.deepEqual(routinesOf({routines},shiftOn('2026-12-27','Night')).map(x=>x.code),['N-1','N-2']);assert.ok(routinesOf({routines},shiftOn('2026-12-29','Night')).some(x=>x.code==='SOON'),'from its first day on');
 assert.equal(dueIn(routines[1],s),at('2026-12-28T21:30'));assert.equal(dueIn(routines[0],s),at('2026-12-29T01:00'),'after midnight: the next day');assert.equal(occurrence(routines[0],s),'N-2-20261228');
 assert.deepEqual(dealOut([1,2,3],['x','y']).map(d=>d.person),['x','y','x']);assert.deepEqual(dealOut([10,19,20,11],['x','y'],(h,p)=>p==='x'?h<18:h>=12).map(d=>d.person),['x','y','y','x'],'first of all whoever works at that time');assert.equal(newCode([r('DAILY-M-009','Morning',600)],{frequency:'Daily',shift:'Morning'}),'DAILY-M-010');assert.equal(newCode([],{frequency:'Monthly',shift:'Night'}),'MONTHLY-N-001');
});
test('times and dates as people write them',()=>{
 for(const [t,m] of [['9:15 PM',1275],['12:00 AM',0],['12:30 pm',750],['09:05',545],['23:59',1439]] as const)assert.equal(minutesOf(t),m,t);for(const bad of ['24:00','13:00 PM','0:30 AM','9:75 AM','nine',9,null])assert.equal(minutesOf(bad),null,String(bad));
 assert.equal(clock(0),'12:00 AM');assert.equal(clock(1275),'9:15 PM');assert.ok(validDate('2028-02-29'));for(const bad of ['2026-02-29','2026-13-01','26-1-1',null])assert.equal(validDate(bad),false);
});
