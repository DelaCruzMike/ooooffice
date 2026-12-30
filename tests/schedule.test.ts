import test from 'node:test';
import assert from 'node:assert/strict';
import {clash,countsOn,daysText,onShift,readCsv,readSchedule,shiftOf,shiftOn,stateOf,workOn,type NewSchedule,type Schedule} from '../shared/shifts';
import {maySchedule,scheduleView,updateSchedule,whoIsIn,type Attendance} from '../shared/schedule-board';
import {MemoryTasks,taskBoard,updateDesk,updateTasks,type Asking} from '../shared/task-board';
import {newStructure} from '../shared/company';
import type {TaskPerson} from '../shared/tasks';
const SOCIAL='social-media',at=(manila:string)=>Date.parse(`${manila}:00+08:00`),p=(id:string,role:string,level:number,department=SOCIAL):TaskPerson=>({id,name:id[0].toUpperCase()+id.slice(1),department,role,title:role,level});
const people=[p('om','owner',4),p('ana','smm',2),p('ben','smm',2),p('cara','smm',2),p('dan','smm',2),p('ed','editor',0),p('flo','poster',0),p('ivy','head',3,'it'),p('jo','it-help-desk',0,'it')];
const who=(id:string,wide=false):Asking=>{const me=people.find(x=>x.id===id)!;return {me:{...me,assign:me.level>0,wide},people};};
let n=0;const s=(person:string,days:string,hours:[number,number]=[540,1260],more:Partial<Schedule>={}):Schedule=>({id:++n,person,from:'2026-12-01',until:null,start:hours[0],end:hours[1],days,temporary:false,paused:false,...more});
const add=(person:string|string[],days:string,start:string,end:string,more:Record<string,unknown>={})=>({action:'add',people:[person].flat(),from:'2026-12-01',days,start,end,...more});
const DAY=['9:00 AM','9:00 PM'] as const,NIGHT=['9:00 PM','9:00 AM'] as const,WED=at('2026-12-30T10:00');
test('a temporary schedule goes before the usual one for its dates, and then the usual one counts again',()=>{
 // Two managers swap their days for two weeks.
 const both=[s('ana','1111000'),s('ben','0001111'),s('ana','0001111',[540,1260],{from:'2026-12-20',until:'2027-01-02',temporary:true}),s('ben','1111000',[540,1260],{from:'2026-12-20',until:'2027-01-02',temporary:true})],on=(date:string)=>onShift({schedules:both,covers:[]},shiftOn(date,'Morning')).join();
 assert.deepEqual(['2026-12-15','2026-12-19','2026-12-20','2026-12-30','2026-12-31','2027-01-02','2027-01-03','2027-01-07'].map(on),['ana','ben','ben','ana,ben','ana','ana','ana','ben']);
 assert.equal(countsOn(both,'ana','2026-12-31').length,1);assert.equal(workOn(both,'ana','2026-12-22'),null,'a free day of the temporary one is a free day');
 assert.equal(onShift({schedules:both.map(x=>x.temporary?{...x,paused:true}:x),covers:[]},shiftOn('2026-12-31','Morning')).join(),'ben','paused: as if it was not there');
});
test('hours need not be those of a shift: somebody is on the one they work most of',()=>{
 const shift=(start:number,end:number)=>{const w=workOn([s('x','1111111',[start,end])],'x','2026-12-30')!,at=shiftOf(w);return `${at.name} ${at.date.slice(8)}`;};
 assert.equal(shift(540,1080),'Morning 30');assert.equal(shift(780,1320),'Morning 30');assert.equal(shift(1080,180),'Night 30');assert.equal(shift(0,540),'Night 29','after midnight is still the night of the day before');assert.equal(shift(300,840),'Morning 30');assert.equal(shift(1260,540),'Night 30');
 assert.deepEqual(onShift({schedules:[s('late','1111111',[0,540])],covers:[]},shiftOn('2026-12-30','Night')),['late']);
});
test('what is filled in: sensible dates, days and hours, and nothing that counts twice',()=>{
 const today='2026-12-30',good={from:'2026-12-30',until:'',days:'0111110',start:'9:00 AM',end:'6:00 PM'},read=(d:Record<string,unknown>)=>readSchedule({...good,...d},'ana',today);
 assert.deepEqual(read({}),{person:'ana',from:'2026-12-30',until:null,start:540,end:1080,days:'0111110',temporary:false,paused:false});assert.equal(read({days:'0000000',open:true}).end,0);assert.equal(read({temporary:true,until:'2027-03-01'}).temporary,true,'62 days');
 for(const [d,why] of [[{from:'soon'},/first day/],[{until:'2026-12-29'},/before the first/],[{from:'2026-12-01',until:'2026-12-20'},/over already/],[{from:'2036-01-01'},/two years/],[{temporary:true},/needs a last day/],[{temporary:true,until:'2027-03-02'},/62 days/],[{days:'0000000'},/working day/],[{days:'01'},/working days/],[{start:'25:00'},/hours/],[{end:'9:00 AM'},/same time/]] as const)assert.throws(()=>read(d),why,JSON.stringify(d));
 const a:NewSchedule=read({});for(const [b,yes] of [[{days:'0000011'},true],[{days:'1000001'},false],[{days:'0000011',from:'2027-02-01'},true],[{temporary:true,until:'2027-01-05'},false]] as const)assert.equal(clash(a,read(b)),yes,JSON.stringify(b));
 assert.equal(clash({...a,until:'2027-01-10'},read({from:'2027-01-11'})),false);assert.equal(clash({...a,paused:true},a),false);
 assert.deepEqual([stateOf(a,'2026-12-29'),stateOf(a,today),stateOf({...a,paused:true},today),stateOf({...a,until:'2026-12-31'},'2027-01-01')],['upcoming','active','paused','ended']);
 assert.deepEqual(['0111110','1111000','1000111','0101010','1111111','0110000','0000000','1000001'].map(daysText),['Mon–Fri','Sun–Wed','Thu–Sun','Mon, Wed, Fri','Every day','Mon, Tue','No fixed days','Sat, Sun']);
});
test('a file with schedules',()=>{
 const read=(...lines:string[])=>readCsv(['Name,From,Until,Start,End,Days,Temporary',...lines].join('\r\n'),people);
 assert.deepEqual(read('ana,2026-12-30,,9:00 AM,6:00 PM,Mon-Fri,no','"Ben",2026-12-20,2027-01-02,21:00,09:00,"Sun, Tue – Thu",yes','cara,2026-12-30,,,,None,').map(r=>[r.people[0],r.days,r.until,r.temporary,r.open]),[['ana','0111110',null,false,false],['ben','1011100','2027-01-02',true,false],['cara','0000000',null,false,true]]);
 assert.equal(read('ana,2026-12-30,,9:00,18:00,Fri-Mon,')[0].days,'1100011');assert.equal(read('ana,2026-12-30,,9:00,18:00,mon tue wed,')[0].days,'0111000');
 for(const [line,why] of [['zoe,2026-12-30,,9:00,18:00,Mon,',/Line 2: nobody here is called “zoe”/],['ana,30.12.2026,,9:00,18:00,Mon,',/first day/],['ana,2026-12-30,,9:00,18:00,Someday,',/days cannot be read/],['ana,2026-12-30,,9:00,18:00,Mon-,',/days cannot be read/],['ana,2026-12-30,,nine,18:00,Mon,',/hours/]] as const)assert.throws(()=>read(line),why);
 assert.throws(()=>readCsv('a,b\n1,2',people),/first line/);assert.throws(()=>readCsv('',people),/empty/);
});
test('hours are set from above, in one’s own department; the whole company only by whoever is there for it',async()=>{
 const may=(id:string,wide=false)=>people.filter(x=>maySchedule(who(id,wide).me,x)).map(x=>x.id).join(' ');
 assert.equal(may('om'),people.map(x=>x.id).join(' '));assert.equal(may('ana'),'ed flo','not their own, not their equals');assert.equal(may('ivy'),'ivy jo');assert.equal(may('ivy',true),'ana ben cara dan ed flo ivy jo');assert.equal(may('ed'),'');
 const store=new MemoryTasks(people,newStructure().departments);await updateSchedule(store,who('om'),add(['ana','jo'],'0111110','9:00 AM','6:00 PM'),WED);await updateDesk(store,who('om'),{action:'routine',title:'x',shift:'Morning',due:'10:00 AM'},WED);
 const seen=async(id:string)=>{const v=await scheduleView(store,who(id),new Map<string,Attendance>([['jo','busy']]));return [v.people.map(x=>x.id).join(' '),v.schedules.map(x=>x.person).join(' '),v.may.length];};
 assert.deepEqual(await seen('ed'),['om ana ben cara dan ed flo','ana',0]);assert.deepEqual(await seen('jo'),['ivy jo','jo',0]);assert.equal((await scheduleView(store,who('ivy'),new Map([['jo','busy' as const]]))).people.find(x=>x.id==='jo')!.here,'busy');assert.deepEqual((await seen('om')).slice(1),['ana jo',9]);
 for(const [id,body,why] of [['ed',add('ed','0111110',...DAY),/Your own schedule/],['ana',add('ben','0111110',...DAY),/cannot set/],['ana',add('jo','0111110',...DAY),/from the list/],['ivy',{action:'remove',id:1},/no longer there/],['ana',{action:'remove',id:1},/Your own/],['ben',{action:'pause',id:1},/cannot set/],['om',{action:'drop',id:1},/not possible/],['om',{action:'remove',id:99},/no longer there/]] as const)await assert.rejects(updateSchedule(store,who(id),body,WED),why,id);
});
test('several at once: all of them or nobody; whoever it is about hears of it',async()=>{
 const store=new MemoryTasks(people,newStructure().departments),change=(body:Record<string,unknown>)=>updateSchedule(store,who('om'),body,WED);
 const {tell,boards}=await change(add(['ana','ben'],'1111000',...DAY));assert.deepEqual(tell.map(m=>m.to),['ana','ben']);assert.equal(tell[0].text,'Your schedule: Sun–Wed, 9:00 AM – 9:00 PM.');assert.deepEqual([...boards],['ana','ben']);
 await assert.rejects(change(add(['cara','ana'],'0001111',...DAY)),/Ana already has a schedule on some of those days: Sun–Wed, 9:00 AM – 9:00 PM\. Change that one, or make this one temporary/);assert.equal(store.all.length,2,'nothing of it was saved');
 await assert.rejects(change({action:'add',rows:[{...add('cara','1111000',...DAY)},{...add('cara','0011111',...DAY)}]}),/Cara already/);await assert.rejects(change({action:'add',rows:[]}),/nothing to add/);await assert.rejects(change({...add([],'1111000',...DAY)}),/at least one/);
 await change(add('ana','0001111',...DAY,{from:'2026-12-20',until:'2027-01-02',temporary:true}));await change({action:'pause',id:1});await change(add('ana','0100000',...NIGHT));await assert.rejects(change({action:'resume',id:1}),/already has/);
 await change({action:'edit',id:1,from:'2026-12-01',until:null,days:'1010000',start:'10:00 AM',end:'7:00 PM'});assert.deepEqual([store.all[0].paused,store.all[0].start,store.all[0].person],[true,600,'ana'],'still paused');await change({action:'resume',id:1});await change({action:'remove',id:1});assert.deepEqual(store.all.map(x=>x.id),[2,3,4]);
});
/** Ana and Ben have the morning, Cara the night; an editor and a poster work office hours. */
async function office(){
 const store=new MemoryTasks(people,newStructure().departments),om=who('om');
 for(const b of [add('ana','1111111',...DAY),add('ben','1111111','1:00 PM','9:00 PM'),add('cara','1111111',...NIGHT),add('ed','0111110','9:00 AM','6:00 PM'),add('flo','0111110',...DAY)])await updateSchedule(store,om,b,WED);
 for(const [title,due,role] of [['A','10:00 AM','smm'],['B','11:00 AM','smm'],['C','2:00 PM','smm'],['D','3:00 PM','smm'],['Post','12:00 PM','poster'],['Tidy up','1:00 PM','']] as const)await updateDesk(store,om,{action:'routine',title,shift:'Morning',due,role},WED);
 return {store,om,board:(id:string,now=WED)=>taskBoard(store,who(id),()=>{},now),has:()=>[...store.tasks.values()].filter(t=>t.recurring).sort((a,b)=>a.recurring!<b.recurring!?-1:1).map(t=>`${t.title}:${t.owner}`).join()};
}
test('recurring tasks go to whoever is on the schedule, in the role they are for, and first of all to whoever works then',async()=>{
 const {store,om,board,has}=await office();for(const id of ['ed','ben','flo','ana'])await board(id);assert.equal(has(),'A:ana,B:ana,C:ben,D:ben,Post:flo,Tidy up:ana');
 // Nobody hands their work to another role, or covers it.
 assert.deepEqual((await board('ana')).handTo,['cara']);assert.deepEqual((await board('ana')).cover,['ben']);assert.deepEqual((await board('ed')).cover,[]);assert.deepEqual((await board('flo')).handTo,[]);
 await assert.rejects(updateDesk(store,om,{action:'cover',date:'2026-12-31',shift:'Morning',original:'ana',covering:'ed',reason:'x'},WED),/another role/);
 await assert.rejects(updateDesk(store,om,{action:'routine',title:'x',shift:'Morning',due:'10:00 AM',role:'it-help-desk'},WED),/Nobody in this department/);
 // From its first day on.
 await updateDesk(store,om,{action:'routine',title:'New',shift:'Night',due:'10:00 PM',role:'smm',startsOn:'2026-12-31'},WED);await board('cara',at('2026-12-30T21:30'));assert.ok(!has().includes('New'));await board('cara',at('2026-12-31T21:30'));assert.ok(has().includes('New:cara'));
});
test('the schedule changes during a shift: what is still open goes to whoever works now',async()=>{
 const {store,om,board,has}=await office();for(const id of ['ana','ben','flo'])await board(id);const first=[...store.tasks.values()].find(t=>t.title==='A')!;await updateTasks(store,who('ana'),{action:'done',id:first.id},WED);
 // Dan stands in for Ana from today, for a week. She has two free weeks.
 await updateSchedule(store,om,add('dan','1111111',...DAY,{from:'2026-12-30'}),WED);assert.equal(has(),'A:ana,B:ana,C:ben,D:ben,Post:flo,Tidy up:ana','one more on the shift takes nothing away');
 const {boards}=await updateSchedule(store,om,add('ana','0000000','','',{from:'2026-12-30',until:'2027-01-12',temporary:true,open:true}),WED);
 assert.ok(!has().includes('B:ana')&&has().startsWith('A:ana'),has());assert.ok(boards.has('dan'));assert.equal(store.entries.at(-1)!.action,'cover');assert.equal(store.entries.at(-1)!.by,'om');
 await board('dan');assert.equal([...store.tasks.values()].length,6,'nothing twice');
});
test('who is in, who should be, and who is not expected',async()=>{
 const {store,om}=await office(),now=(manila:string,...here:string[])=>scheduleView(store,om,new Map(here.map(id=>[id,'available' as const]))).then(v=>Object.fromEntries(whoIsIn(v,at(manila)).map(r=>[r.person.id,r.standing+(r.extra?'+':'')+(r.instead?` for ${r.instead}`:'')])));
 assert.deepEqual(await now('2026-12-30T10:00','ana','om','cara'),{om:'in',ana:'in',ben:'later',cara:'in+',dan:'none',ed:'missing',flo:'missing',ivy:'none',jo:'none'});
 const evening=await now('2026-12-30T21:30','cara');assert.deepEqual([evening.ana,evening.ben,evening.cara,evening.ed],['done','done','in','done']);const night=await now('2026-12-31T03:00');assert.deepEqual([night.cara,night.ana],['missing','later'],'since the evening before');
 const sunday=await now('2027-01-03T10:00','ed');assert.deepEqual([sunday.ed,sunday.flo],['in+','off']);
 await updateSchedule(store,om,add('jo','0000000','','',{open:true}),WED);const free=await now('2026-12-30T10:00');assert.equal(free.jo,'free');assert.equal((await now('2026-12-30T10:00','jo')).jo,'in');
 await updateDesk(store,om,{action:'cover',date:'2026-12-30',shift:'Morning',original:'ana',covering:'cara',reason:'Doctor'},WED);const covered=await now('2026-12-30T10:00');assert.equal(covered.cara,'missing for ana');assert.equal(covered.ana,'off');
 assert.ok(!JSON.stringify(await scheduleView(store,who('ed'),new Map())).includes('Doctor'),'why somebody is away stays with those who run the department');
});
