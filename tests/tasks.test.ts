import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {changeTask,coverTask,createTask,handoverTo,isClosed,isOverdue,manages,mayGive,maySee,mayUntick,sortTasks,SYSTEM,taskCounts,taskPerson,teamsBelow,type Task,type TaskAction,type TaskActor,type TaskPerson} from '../shared/tasks';
import {MemoryTasks,taskBoard,taskDesk,taskEvents,taskHistory,updateDesk,updateTasks,type Asking} from '../shared/task-board';
import {bringTasks,partsOf,readTaskFile} from '../shared/task-import';
import {occurrence,shiftAt} from '../shared/shifts';
import {asking,nameFrom} from '../server/tasks';
import {officeAccess,rememberCompany,type Identity} from '../server/services';
import {accessOf,newStructure} from '../shared/company';
import {PreviewTasks} from '../src/preview-tasks';
import {updateSchedule} from '../shared/schedule-board';
const SOCIAL='social-media',p=(id:string,department:string,role:string,level:number):TaskPerson=>({id,name:id[0].toUpperCase()+id.slice(1),department,role,title:role,level});
// A pyramid: the owner heads the department, four who run the teams, the teams. And another department next to it.
const people:TaskPerson[]=[p('om',SOCIAL,'owner',4),p('ana',SOCIAL,'smm',2),p('ben',SOCIAL,'smm',2),p('cara',SOCIAL,'smm',2),p('ed',SOCIAL,'editor',0),p('flo',SOCIAL,'editor',0),p('ivy','it','head',3),p('jo','it','it-help-desk',0),p('boss','','owner',4),p('lone','','member',0)];
const actor=(id:string):TaskActor=>{const x=people.find(x=>x.id===id)!;return {...x,assign:x.level>0};},[om,ana,ben,cara,ed,ivy,jo,boss]=['om','ana','ben','cara','ed','ivy','jo','boss'].map(actor);
const NOW=Date.parse('2026-12-26T04:00:00Z');
const given=(d:Record<string,unknown>={},by=om):Task=>({...createTask(by,{title:'Do it',owner:'ana',...d},people,NOW).task,id:10001,version:1});
const run=(t:Task,who:TaskActor,action:TaskAction,d:Record<string,unknown>={},now=NOW+60000)=>changeTask(t,who,action,d,{people,handTo:['ana','ben','cara'].filter(x=>x!==who.id)},now);
test('tasks go down the pyramid in one’s own department: never up, never sideways, never next door',()=>{
 const to=(a:TaskActor)=>people.filter(x=>mayGive(a,x)&&x.id!==a.id).map(x=>x.id).join(' ');
 assert.equal(to(om),'ana ben cara ed flo');assert.equal(to(ana),'ed flo');assert.equal(to(ed),'');assert.equal(to(ivy),'jo');assert.equal(to(jo),'');assert.equal(to(boss),'ana ben cara ed flo ivy jo lone','an owner without a department is there for all of them');
 for(const [who,owner] of [[ana,'om'],[ana,'ben'],[ivy,'om'],[ivy,'ana'],[om,'ivy'],[om,'jo'],[om,'boss'],[om,'nobody'],[om,undefined],[ana,'team:it:it-help-desk']] as const)assert.throws(()=>createTask(who,{title:'x',owner},people),/own department|below you/,`${who.id} to ${owner}`);
 assert.throws(()=>createTask(ed,{title:'x',owner:'flo'},people),/cannot hand out/);assert.equal(given({owner:'om'}).owner,'om','a note to oneself');
 assert.deepEqual(teamsBelow(om,people).map(t=>[t.id,t.members.length]),[['team:social-media:smm',3],['team:social-media:editor',2]]);assert.deepEqual(teamsBelow(ana,people).map(t=>t.members.join()),['ed,flo']);
 // The same rule from the roles of a company.
 const s=newStructure(),level=(role:string,department='IT / Engineering')=>taskPerson(s,accessOf(s,{email:'x@x.test',approved:true,role,department,floors:[],managedFloors:['1'],wide:true}),'X');
 assert.deepEqual(['owner','head','floor-manager','lead-engineer','software-engineer','member'].map(r=>level(r).level),[4,3,2,1,0,0]);assert.equal(level('head').department,'it');assert.equal(level('owner','Department Manager').department,'','no such department');assert.equal(level('head').title,'Department Head');
});
test('everyone sees their own tasks and those below them, not those of their equals',()=>{
 const t=given();assert.deepEqual(people.map(x=>actor(x.id)).filter(a=>maySee(t,a,people)).map(a=>a.id),['om','ana','boss']);
 const low=given({owner:'ed'},ana);assert.deepEqual(people.map(x=>actor(x.id)).filter(a=>maySee(low,a,people)).map(a=>a.id),['om','ana','ben','cara','ed','boss']);assert.ok(manages(low,ben,people));assert.equal(manages(low,ed,people),false);assert.equal(manages(low,ivy,people),false);
 // Whoever had it has left: whoever runs people in the department can pass it on.
 const left={...low,owner:'former-1'};assert.ok(manages(left,ben,people));assert.equal(manages(left,ed,people),false);assert.equal(run(left,ben,'edit',{title:'x',owner:'flo'}).task.owner,'flo');
});
test('handing out: sensible fields only',()=>{
 for(const d of [{owner:'ana'},{title:'  ',owner:'ana'},{title:'x',owner:'ana',deadline:'soon'}])assert.throws(()=>createTask(om,d,people),JSON.stringify(d));
 const {task,tell}=createTask(om,{title:' T ',details:'x'.repeat(9000),owner:'ana',priority:'Whatever',deadline:'2026-12-27T01:00:00Z',status:'Verified',createdBy:'someone',recurring:'x',department:'it'},people,NOW);
 assert.equal(task.title,'T');assert.equal(task.details.length,4000);assert.equal(task.priority,'Normal');assert.equal(task.status,'New');assert.equal(task.createdBy,'om');assert.equal(task.recurring,null);assert.equal(task.department,SOCIAL);assert.deepEqual(tell.map(m=>m.to),['ana']);
});
test('the usual way: start, proof, done, checked, closed',()=>{
 let t=run(given(),ana,'start').task;assert.equal(t.status,'In Progress');
 for(const bad of ['http://x.test','javascript:alert(1)','https://user:pw@x.test','hello'])assert.throws(()=>run(t,ana,'proof',{proof:bad}),/https/);
 t=run(t,ana,'proof',{proof:'https://x.test/a'}).task;const finished=run(t,ana,'done');t=finished.task;
 assert.equal(t.status,'Done');assert.equal(t.completedBy,'ana');assert.equal(t.proof,'https://x.test/a');assert.deepEqual(finished.tell.map(m=>m.to),['om']);assert.equal(isClosed(t),false,'waits for the check');
 assert.throws(()=>run(t,ana,'verify'),/above the person/);assert.throws(()=>run(t,ana,'done'),/already done/);assert.throws(()=>run(t,ben,'verify'),/not on your board/);
 t=run(t,om,'verify').task;assert.equal(t.status,'Verified');assert.equal(t.verifiedBy,'om');
 for(const a of ['start','done','edit','cancel'] as const)assert.throws(()=>run(t,om,a,{title:'x',owner:'ana'}),/closed/);
 const own=run(given({owner:'om'}),om,'done').task;assert.equal(own.status,'Verified','nobody checks their own notes');assert.equal(run(own,om,'start').task.status,'In Progress');
});
test('sent back while it waits for the check, or returned after it was closed',()=>{
 const done=run(given(),ana,'done').task;assert.throws(()=>run(done,om,'return'),/missing/);
 const {task,tell}=run(done,om,'return',{note:'No list attached'});assert.equal(task.status,'In Progress');assert.equal(task.note,'No list attached');assert.equal(task.completedBy,null);assert.equal(task.completedAt,null);assert.deepEqual(tell.map(m=>m.to),['ana']);
 const closed={...run(done,om,'verify').task,owner:'ben'};assert.throws(()=>run(closed,om,'flag'),/not done/);assert.throws(()=>run(closed,ana,'flag',{note:'x'}),/above/);assert.throws(()=>run(given(),om,'flag',{note:'x'}),/Only finished/);
 const back=run(closed,om,'flag',{note:'Never posted'});assert.equal(back.task.owner,'ana','to whoever said it was done');assert.equal(back.task.status,'Acknowledged');assert.equal(back.task.note,'Never posted');assert.equal(back.task.completedAt,null);assert.deepEqual(back.tell.map(m=>m.to),['ana']);
});
test('blocked needs a reason, tells whoever gave it and can be carried on',()=>{
 assert.throws(()=>run(given(),ana,'block',{note:' '}),/in the way/);const b=run(given(),ana,'block',{note:'Tool is down'});
 assert.equal(b.task.status,'Blocked');assert.deepEqual(b.tell.map(m=>m.to),['om']);const on=run(b.task,ana,'start').task;assert.equal(on.status,'In Progress');assert.equal(on.note,'');
});
test('handoff: it stays with its owner until the other person accepts',()=>{
 const t=run(given(),ana,'start').task,d={to:'ben',reason:'Continue Next Shift',notes:'Half done'};
 for(const bad of [{...d,notes:''},{...d,to:'ana'},{...d,to:'stranger'},{...d,to:'ed'},{...d,to:'om'},{...d,reason:'Bored'}])assert.throws(()=>run(t,ana,'handoff',bad),JSON.stringify(bad));
 assert.throws(()=>run(t,ben,'handoff',d),/not on your board/);
 const waiting=run(t,ana,'handoff',d).task;assert.equal(waiting.owner,'ana');assert.equal(waiting.status,'For Handoff');assert.ok(maySee(waiting,ben,people));assert.equal(maySee(waiting,cara,people),false);
 for(const a of ['start','done'] as const)assert.throws(()=>run(waiting,ana,a),/Keep it first/);assert.throws(()=>run(waiting,ana,'accept'),/not being handed/);assert.throws(()=>run(waiting,ben,'done'),/person who has/);
 const taken=run(waiting,ben,'accept');assert.equal(taken.task.owner,'ben');assert.equal(taken.task.primaryOwner,'ana');assert.equal(taken.task.status,'Acknowledged');assert.equal(taken.task.handoffNotes,'Half done');assert.deepEqual(taken.tell.map(m=>m.to),['ana']);
 for(const who of [ana,ben]){const kept=run(waiting,who,'keep').task;assert.equal(kept.owner,'ana');assert.equal(kept.nextOwner,null);assert.equal(kept.status,'In Progress');}
 assert.deepEqual(handoverTo(ana,people,undefined),['ben','cara'],'without shifts: the same role in the same department');assert.deepEqual(handoverTo(ed,people,undefined),['flo']);assert.deepEqual(handoverTo(om,people,undefined),[]);
});
test('changing a task: giving it to someone else starts it afresh; the same person keeps their progress',()=>{
 const t=run(given(),ana,'block',{note:'Stuck'}).task,same=run(t,om,'edit',{title:'New name',owner:'ana',priority:'Low'}).task;assert.equal(same.status,'Blocked');assert.equal(same.title,'New name');
 const moved=run(t,om,'edit',{title:'Do it',owner:'cara'});assert.equal(moved.task.status,'New');assert.equal(moved.task.note,'');assert.deepEqual(moved.tell.map(m=>m.to),['cara','ana']);assert.throws(()=>run(t,ana,'edit',{title:'x',owner:'ben'}),/above/);assert.throws(()=>run(t,om,'edit',{title:'x',owner:'ivy'}),/own department/);
});
test('order and counts: late first, then priority, then deadline; finished work is neither open nor late',()=>{
 const at=(h:number)=>new Date(NOW+h*3600000).toISOString(),make=(id:number,d:Partial<Task>):Task=>({...given(),id,...d});
 const all=[make(1,{priority:'Low',deadline:at(-1)}),make(2,{priority:'Urgent'}),make(3,{priority:'High',deadline:at(9)}),make(4,{priority:'High',deadline:at(2)}),make(5,{priority:'Urgent',deadline:at(-5),status:'Done',completedAt:at(-1)}),make(6,{status:'Blocked'}),make(7,{status:'Done',recurring:'R-1',completedAt:at(-1)})];
 assert.deepEqual(sortTasks(all,NOW).map(t=>t.id),[1,2,4,3,6,5,7]);assert.equal(isOverdue(all[4],NOW),false);const c=taskCounts(all,NOW);assert.equal(c.open,5);assert.equal(c.overdue,1);assert.equal(c.blocked,1);assert.equal(c.verify,1,'recurring tasks need no check');assert.equal(c.done,2);
 // Noon in Manila. A recurring task has until the end of its shift.
 const round=make(8,{recurring:'R-2',deadline:at(-1)});assert.equal(isOverdue(round,NOW),false);assert.equal(isOverdue(round,NOW+9*3600000-1),false);assert.equal(isOverdue(round,NOW+9*3600000),true);
});
const who=(id:string):Asking=>({me:actor(id),people});
const MON=Date.parse('2026-12-28T03:00:00Z'),routine=(n:number,shift='Morning')=>({action:'routine',title:`Round ${n}`,shift,due:shift==='Morning'?`${9+n}:30 AM`:'11:30 PM',priority:'High'});
/** A week of whole shifts, as the team writes them. */
const shifts=(person:string,week:string)=>({action:'add',people:[person],from:'2026-12-01',start:week.includes('M')?'9:00 AM':'9:00 PM',end:week.includes('M')?'9:00 PM':'9:00 AM',days:[...week].map(l=>l==='-'?'0':'1').join('')});
/** Ana works mornings, Ben nights, Cara Wednesday mornings with Ana. */
async function office(){
 const store=new MemoryTasks(people,[{id:SOCIAL,name:'Social'},{id:'it',name:'IT'}]);
 for(const [person,week] of [['ana','MMMM---'],['ben','NNNN---'],['cara','---MMMM']])await updateSchedule(store,who('om'),shifts(person,week),MON);
 for(const d of [routine(0),routine(1),routine(2),routine(3,'Night')])await updateDesk(store,who('om'),d,MON);
 const at=(id:string,now:number)=>taskBoard(store,who(id),()=>{},now);return {store,at};
}
test('recurring tasks appear once for whoever has the shift, and are closed when they are done',async()=>{
 const {store,at}=await office();assert.deepEqual((await store.plan(SOCIAL)).routines.map(r=>[r.code,r.due]),[['DAILY-M-001',570],['DAILY-M-002',630],['DAILY-M-003',690],['DAILY-N-001',1410]]);
 assert.equal((await at('ed',MON)).tasks.length+store.tasks.size,0,'nobody who has to do with the shift has looked yet');assert.deepEqual((await at('om',MON)).tasks.map(t=>t.owner),['ana','ana','ana'],'handed out before she is in');assert.equal((await at('ben',MON)).tasks.length,0,'not his shift');
 let mine=await at('ana',MON);assert.deepEqual(mine.tasks.map(t=>t.recurring),['DAILY-M-001-20261228','DAILY-M-002-20261228','DAILY-M-003-20261228']);assert.equal(mine.tasks[0].deadline,'2026-12-28T01:30:00.000Z');assert.equal(mine.tasks[0].createdBy,SYSTEM);assert.deepEqual(mine.shift!.on,['ana']);assert.deepEqual(mine.shift!.next!.people,['ben']);assert.deepEqual(mine.handTo,['ben'],'a handoff goes to the next shift');
 await Promise.all([at('ana',MON),at('ana',MON)]);assert.equal(store.tasks.size,3,'each only once');assert.equal((await at('om',MON)).tasks.length,3);
 const id=mine.tasks[0].id,done=await updateTasks(store,who('ana'),{action:'done',id},MON);assert.equal(done.tasks[0].status,'Done');assert.ok(isClosed(done.tasks[0]));assert.deepEqual(done.tell,[]);
 assert.ok(mayUntick(done.tasks[0],'ana',MON));assert.equal(mayUntick(done.tasks[0],'ana',MON+86400000),false);assert.equal((await updateTasks(store,who('ana'),{action:'start',id},MON)).tasks[0].status,'In Progress');await updateTasks(store,who('ana'),{action:'done',id},MON);await assert.rejects(updateTasks(store,who('ana'),{action:'start',id},MON+86400000),/closed/);
 mine=await at('ana',MON+86400000);assert.equal(mine.tasks.filter(t=>t.recurring!.endsWith('20261229')).length,3,'the next day');assert.equal(mine.tasks.filter(t=>isOverdue(t,MON+86400000)).length,2,'what was left stays until it is done');
 // Half past midnight still belongs to the night shift of the day before.
 const night=await at('ben',Date.parse('2026-12-28T16:30:00Z'));assert.deepEqual(night.tasks.map(t=>t.recurring),['DAILY-N-001-20261228']);
 // Blocked tells whoever runs the department.
 assert.deepEqual((await updateTasks(store,who('ana'),{action:'block',id:mine.tasks.at(-1)!.id,note:'Down'},MON+86400000)).tell.map(m=>m.to),['om']);
});
test('two on a shift share the tasks in turn, whoever comes in first',async()=>{
 for(const order of [['ana','cara'],['cara','ana']]){const {store,at}=await office(),WED=MON+2*86400000;for(const id of order)await at(id,WED);
  assert.deepEqual([...store.tasks.values()].sort((a,b)=>a.recurring!<b.recurring!?-1:1).map(t=>t.owner),['ana','cara','ana'],order.join());}
});
test('covering a shift: open work moves along, waiting handoffs too, and the next shift gets the right person',async()=>{
 const {store,at}=await office();const rounds=(await at('ana',MON)).tasks;await updateTasks(store,who('ana'),{action:'done',id:rounds[0].id},MON);
 const task=(await updateTasks(store,who('om'),{action:'create',title:'Given',owner:'ana'},MON)).tasks[0],late=(await updateTasks(store,who('om'),{action:'create',title:'Handed',owner:'ben'},MON)).tasks[0];await store.save({...late,status:'For Handoff',nextOwner:'ana',handoffReason:'Continue Next Shift',handoffNotes:'x'});
 assert.deepEqual((await at('cara',MON)).cover,['ana']);assert.deepEqual((await at('ana',MON)).cover,[]);assert.deepEqual((await at('ed',MON)).cover,[]);
 for(const [id,body,why] of [['cara',{original:'ana'},/Say why/],['cara',{original:'ben',reason:'x'},/does not work that shift/],['ed',{original:'ana',reason:'x'},/has a schedule here/],['ana',{original:'ana',reason:'x'},/two different/],['ivy',{original:'ana',reason:'x'},/has a schedule here/]] as const)await assert.rejects(updateDesk(store,who(id),{action:'cover',...body},MON),why);
 const {boards,tell}=await updateDesk(store,who('cara'),{action:'cover',original:'ana',reason:'Sick'},MON);assert.deepEqual([...boards].sort(),['ana','ben','cara','om']);assert.deepEqual(tell.map(m=>m.to),['ana','om']);assert.match(tell[1].text,/Cara covers the morning shift of Dec 28 for Ana: Sick/);
 const hers=(await at('cara',MON)).tasks;assert.equal(hers.filter(t=>t.owner==='cara').length,3);assert.equal(hers.find(t=>t.id===late.id)!.nextOwner,'cara');assert.equal((await store.get(rounds[0].id))!.owner,'ana','finished work stays hers');assert.equal((await store.get(task.id))!.lastAction,'cover');
 assert.equal(store.tasks.size,5,'nothing twice');await assert.rejects(updateDesk(store,who('ben'),{action:'cover',original:'ana',reason:'x'},MON),/does not work that shift/);
 // Planned ahead by whoever runs the department; the coverer gets the recurring tasks and the handoffs.
 const TUE={action:'cover',date:'2026-12-29',shift:'Night',original:'ben',covering:'cara',reason:'Trip'};await assert.rejects(updateDesk(store,who('ana'),{...TUE,covering:'cara'},MON),/does not work that shift/,'only for oneself, only now');await updateDesk(store,who('om'),TUE,MON);
 assert.deepEqual((await at('ana',MON+86400000)).handTo,['cara']);assert.deepEqual((await at('cara',Date.parse('2026-12-29T14:00:00Z'))).tasks.filter(t=>t.recurring?.startsWith('DAILY-N')).map(t=>t.owner),['cara']);
 await assert.rejects(updateDesk(store,who('om'),{...TUE,date:'2026-12-27'},MON),/over/);for(const date of ['2026-02-31','soon'])await assert.rejects(updateDesk(store,who('om'),{...TUE,date},MON),/day and a shift/);
 const desk=await taskDesk(store,who('om'),{});await updateDesk(store,who('om'),{action:'uncover',id:desk.covers[0].id},MON);assert.deepEqual((await at('ana',MON+86400000)).handTo,['ben']);
 assert.equal(coverTask({...given(),status:'Done'},'ana','cara'),null);
});
test('only whoever runs the department changes its shifts and recurring tasks; nobody looks next door',async()=>{
 const {store}=await office();
 for(const id of ['ana','ed','ivy','jo'])for(const d of [routine(4),{action:'remove-routine',code:'DAILY-M-001'},{action:'uncover',id:1}])await assert.rejects(updateDesk(store,who(id),{...d,...id==='ivy'?{department:SOCIAL}:{}},MON),/runs the department|own department/,id);
 for(const id of ['ed','jo'])await assert.rejects(taskDesk(store,who(id),{}),/does not include/);await assert.rejects(taskDesk(store,who('ivy'),{department:SOCIAL}),/own department/);assert.equal((await taskDesk(store,who('ivy'),{})).routines.length,0);
 const seen=await taskDesk(store,who('ana'),{});assert.equal(seen.lead,false);assert.equal(seen.routines.length,4);assert.deepEqual((await taskDesk(store,who('boss'),{})).departments.map(d=>d.id),[SOCIAL,'it']);
 for(const [d,why] of [[{title:''},/title/],[{due:'10:00 PM'},/not in the morning shift/],[{due:'25:00'},/time/],[{shift:'Noon'},/shift/],[{frequency:'Monthly'},/day of the month/],[{code:'NOPE'},/no longer there/]] as const)await assert.rejects(updateDesk(store,who('om'),{...routine(1),...d},MON),why);
 await updateDesk(store,who('om'),{...routine(1),code:'DAILY-M-001',title:'Other',active:false},MON);assert.equal((await taskBoard(store,who('ana'),()=>{},MON)).tasks.length,2,'switched off');await updateSchedule(store,who('om'),{action:'remove',id:1},MON);assert.ok(!(await store.plan(SOCIAL)).schedules.some(s=>s.person==='ana'));
});
test('a whole team can get a task at once: everyone their own, or nobody',async()=>{
 const store=new MemoryTasks(people);const {tasks,tell,boards}=await updateTasks(store,who('ana'),{action:'create',title:'All',owner:'team:social-media:editor'});assert.deepEqual(tasks.map(t=>t.owner),['ed','flo']);assert.deepEqual(tell.map(m=>m.to),['ed','flo']);assert.deepEqual([...boards].sort(),['ana','ed','flo']);
 for(const [id,owner] of [['ana','team:social-media:smm'],['ana','team:it:it-help-desk'],['ed','team:social-media:editor']])await assert.rejects(updateTasks(store,who(id),{action:'create',title:'x',owner}));await assert.rejects(updateTasks(store,who('ana'),{action:'create',title:'',owner:'team:social-media:editor'}));assert.equal(store.tasks.size,2);
});
test('everyone gets only their own board, every change is logged, and two people cannot overwrite each other',async()=>{
 const store=new MemoryTasks(people),{tasks:[task],boards,tell}=await updateTasks(store,who('om'),{action:'create',title:'One',owner:'ana'});assert.deepEqual([...boards].sort(),['ana','om']);assert.equal(tell[0].to,'ana');
 for(const [id,n] of [['ana',1],['ben',0],['om',1],['ed',0],['ivy',0]] as const)assert.equal((await taskBoard(store,who(id))).tasks.length,n,id);
 assert.deepEqual((await taskBoard(store,who('ed'))).people.map(x=>x.id),['ed','flo'],'no list of the whole company for everyone');
 for(const body of [{action:'start',id:99},{action:'start',id:'x'},{action:'drop table',id:task.id},{},{action:'constructor',id:task.id}])await assert.rejects(updateTasks(store,who('ana'),body));
 await assert.rejects(updateTasks(store,who('ben'),{action:'done',id:task.id}),/not on your board/);await assert.rejects(taskEvents(store,who('ben'),task.id),/not on your board/);
 const both=await Promise.allSettled([updateTasks(store,who('ana'),{action:'start',id:task.id}),updateTasks(store,who('om'),{action:'cancel',id:task.id})]);assert.equal(both.filter(r=>r.status==='fulfilled').length,1,'one of two changes at the same moment is turned away');
 assert.equal(store.entries.length,2);assert.equal(store.entries[1].fromStatus,'New');assert.deepEqual((await taskEvents(store,who('om'),task.id)).events.map(e=>e.action)[0],'create');
});
test('the history: all of it for whoever runs the department, otherwise one’s own; what was not finished stays on record',async()=>{
 const store=new MemoryTasks(people,[{id:SOCIAL,name:'Social'}]);for(const owner of ['ana','ben','ana'])await updateTasks(store,who('om'),{action:'create',title:`For ${owner}`,owner});
 for(const t of [...store.tasks.values()]){await updateTasks(store,who(t.owner),{action:'done',id:t.id});await updateTasks(store,who('om'),{action:'verify',id:t.id});}
 const n=async(id:string,d={})=>(await taskHistory(store,who(id),d)).tasks.length;assert.deepEqual([await n('om'),await n('ana'),await n('ben'),await n('ed'),await n('ivy'),await n('om',{person:'ben'}),await n('om',{text:'FOR ANA'}),await n('om',{page:1})],[3,2,1,0,0,1,2,0]);
 const id=[...store.tasks.keys()][0];await updateTasks(store,who('om'),{action:'flag',id,note:'Not there'});assert.equal(await n('om'),2);const {flags}=await taskDesk(store,who('om'),{});assert.deepEqual(flags.map(f=>[f.taskId,f.to,f.by,f.reason]),[[id,'ana','om','Not there']]);
});
test('who is asking comes from the signed-in account alone',async()=>{
 const structure=newStructure();rememberCompany({id:'c1',name:'C1',structure,version:1});const store=new MemoryTasks([],structure.departments);
 const identity=(role:string,approved=true):Identity=>({id:role,email:`${role}@x.test`,name:'N',avatar:{} as never,...officeAccess('c1',structure,{email:`${role}@x.test`,approved,role,department:'Social Media / Marketing',floors:['3'],managedFloors:[],wide:role==='smm'})});
 const {me}=await asking(store,identity('smm'));assert.deepEqual([me.level,me.department,me.assign,me.title],[2,SOCIAL,true,'Social Media Manager']);assert.deepEqual((({level,assign})=>[level,assign])((await asking(store,identity('editor'))).me),[0,false]);await assert.rejects(asking(store,identity('smm',false)),/not let you in/);
 await assert.rejects(updateTasks(store,await asking(store,identity('smm')),{action:'create',title:'x',owner:'owner@x.test'}));
 assert.equal(nameFrom('mia.dela_cruz@x.test'),'Mia Dela Cruz');
});
test('the database scripts match what the server reads and writes, and keep browsers out',()=>{
 const first=readFileSync('supabase/migrations/20261226190000_task_board.sql','utf8'),sql=readFileSync('supabase/migrations/20261229200000_task_sheet.sql','utf8'),code=readFileSync('server/tasks.ts','utf8'),hours=readFileSync('supabase/migrations/20261230100000_schedules.sql','utf8');
 const table=first.slice(first.indexOf('public.tasks ('),first.indexOf('create index if not exists tasks_board'));for(const [,column] of code.slice(code.indexOf('const COLUMNS'),code.indexOf('as const satisfies')).matchAll(/: '(\w+)'/g))assert.ok(new RegExp(`^  ${column} `,'m').test(table)||sql.includes(`add column if not exists ${column} text`),column);
 for(const [,column] of code.slice(code.indexOf(".from('task_log')")).split('})));')[0].matchAll(/(\w+): e\./g))assert.match(first.slice(first.indexOf('public.task_log (')),new RegExp(`^  ${column} `,'m'),column);
 const checked:string[]=[];for(const [,name,fields] of [...code.matchAll(/from\('(task_\w+)', '([\w,:]+)'\)/g),...code.matchAll(/from\('(schedules)'\)\.select\('([\w,:]+)'\)/g)]){const from=name==='schedules'?hours:sql,its=from.slice(from.indexOf(`public.${name} (`)),table=its.slice(0,its.indexOf('\n);'));checked.push(name);for(const f of fields.split(',').map(f=>f.split(':').at(-1)))assert.ok(new RegExp(`^  ${f} `,'m').test(table)||name==='task_routines'&&hours.includes(`add column if not exists ${f} `),`${name}.${f}`);}
 assert.deepEqual(checked,['task_routines','task_covers','schedules']);assert.match(hours,/alter table public.schedules enable row level security/);assert.match(hours,/revoke all on public.schedules from anon, authenticated/);
 for(const t of ['tasks','task_log'])assert.match(first,new RegExp(`alter table public.${t} enable row level security`));assert.match(first,/revoke all on public.tasks, public.task_log from anon, authenticated/);
 for(const t of ['task_routines','task_rota','task_covers'])assert.match(sql,new RegExp(`alter table public.${t} enable row level security`));assert.match(sql,/revoke all on public.task_routines, public.task_rota, public.task_covers from anon, authenticated/);assert.match(sql,/unique \(company, department, recurring\)/);assert.ok(code.includes("onConflict: 'company,department,recurring'"));
 // Everything that holds a person is in forget_person: the old parts too.
 const forget=hours.slice(hours.indexOf('function public.forget_person')),earlier=sql.slice(sql.indexOf('  update public.tasks set',sql.indexOf('function public.forget_person')),sql.lastIndexOf('end $$')),before=readFileSync('supabase/migrations/20261226230000_accounts_and_reports.sql','utf8');for(const [line] of before.slice(before.indexOf('  update public.tasks set'),before.indexOf('end $$')).matchAll(/^ +\S.*$/gm))assert.ok(forget.includes(line),line);
 for(const [line] of earlier.matchAll(/^ +\S.*$/gm))assert.ok(forget.includes(line),line);for(const part of ['delete from public.schedules','delete from public.task_rota','original = case','covering = case','created_by = case'])assert.ok(forget.includes(part),part);assert.match(forget,/revoke all on function public.forget_person\(text, text\) from public, anon, authenticated/);
 assert.doesNotMatch(hours,/create policy/i);for(const s of [first,sql,hours]){if(s!==hours)assert.doesNotMatch(s,/create policy|insert into/i);assert.doesNotMatch(s,/@/,'no addresses in a public repository');}
});
test('the preview runs on the same rules',async()=>{
 const o=await new PreviewTasks('om').load(),a=new PreviewTasks('ana'),b=await a.load(),e=await new PreviewTasks('elle').load();assert.ok(o.tasks.length>b.tasks.length&&b.tasks.length>e.tasks.length);assert.ok(b.me.assign&&!e.me.assign);assert.ok(!o.people.some(x=>x.department==='it'));
 await assert.rejects(a.act({action:'create',title:'x',owner:'ben'}),/below you/);assert.equal(b.tasks.filter(t=>t.recurring).length>=6,true);
 const incoming=b.tasks.find(t=>t.nextOwner==='ana')!;assert.equal((await a.act({action:'accept',id:incoming.id})).tasks.find(t=>t.id===incoming.id)!.owner,'ana');assert.equal((await a.desk({})).routines.length,13);assert.equal((await a.history({})).tasks.length,2);
});
test('an owner can bring in what the team had before: once, with its past, and only for people who are here',async()=>{
 const T='2026-12-01T02:00:00.000Z',event=(action:string,by:string,toStatus:string)=>({at:T,by,action,fromStatus:null,toStatus,fromOwner:null,toOwner:'ana',notes:''});
 const old=(id:number,d:Record<string,unknown>={})=>({id,title:`Old ${id}`,details:'',priority:'High',status:'Done',recurring:null,createdBy:'om',primaryOwner:'ana',owner:'ana',nextOwner:null,deadline:T,proof:'',note:'',handoffReason:'',handoffNotes:'',createdAt:T,updatedAt:T,updatedBy:'ana',lastAction:'done',completedBy:'ana',completedAt:T,verifiedBy:null,verifiedAt:null,events:[event('create','om','New'),event('done','ana','Done')],...d});
 const now=shiftAt(Date.now()),letter=now.name[0],due=now.name==='Morning'?600:1290,code=`DAILY-${letter}-001`,r={code,title:'Round',details:'',frequency:'Daily',shift:now.name,priority:'High',due,day:null,active:true,notes:''};
 const file={format:'ooooffice-tasks',department:SOCIAL,people:[{id:'zoe',name:'Zoe',role:'smm'}],tasks:[old(7),old(8,{status:'Verified',verifiedBy:'om',verifiedAt:T}),old(9,{status:'In Progress',recurring:occurrence(r as never,now),createdBy:SYSTEM,completedBy:null,completedAt:null,events:[event('create',SYSTEM,'New')]}),...Array.from({length:230},(_,i)=>old(100+i,{recurring:`DAILY-M-001-${20260101+i}`}))],routines:[r],rota:[{person:'ana',week:letter.repeat(7)},{person:'ben',week:'-------'}],covers:[{date:'2026-12-02',shift:'Morning',original:'ana',covering:'ben',reason:'Sick',active:true}]};
 const store=new MemoryTasks(people,[{id:SOCIAL,name:'Social'},{id:'it',name:'IT'}]),parts=partsOf(readTaskFile(JSON.stringify(file)));assert.equal(parts.length,4);assert.ok(partsOf({...readTaskFile(JSON.stringify(file)),tasks:Array.from({length:90},(_,i)=>old(i+1,{details:'é'.repeat(4000)})) as never}).every(x=>Buffer.byteLength(JSON.stringify(x))<190000),'never more than the server takes');
 for(const id of ['ana','ed','ivy'])await assert.rejects(bringTasks(store,who(id),parts[0]),/Only an owner/);
 const send=async()=>{let added=0,known=0;for(const part of parts){const b=await bringTasks(store,who('om'),part);added+=b.added;known+=b.known;assert.equal(b.boards.size>0,part===parts.at(-1));}return [added,known];};
 assert.deepEqual(await send(),[233,0]);assert.deepEqual(await send(),[0,233],'the same file again changes nothing');
 const plan=await store.plan(SOCIAL);assert.deepEqual([plan.routines.length,plan.schedules.map(s=>[s.person,s.days]),plan.covers.length],[1,[['ana','1111111']],1]);
 // The running shift: the task that was started in the sheet is the one on the board, not a second one.
 const board=await taskBoard(store,who('ana'));assert.deepEqual(board.tasks.filter(t=>t.recurring).map(t=>[t.id,t.status]),[[9,'In Progress']]);assert.deepEqual((await taskBoard(store,who('om'))).tasks.map(t=>t.id).sort(),[7,9],'finished but never checked: still to check');
 assert.deepEqual((await taskEvents(store,who('om'),7)).events.map(e=>[e.action,e.at]),[['create',T],['done',T]]);assert.equal((await taskHistory(store,who('om'),{})).more,true);
 assert.equal((await updateTasks(store,who('om'),{action:'create',title:'New',owner:'ana'})).tasks[0].id,10001);
 for(const [part,why] of [[{tasks:[old(1,{owner:'zoe'})]},/Zoe is not in your company yet/],[{tasks:[old(10001)]},/cannot be read/],[{tasks:[old(1,{status:'Whatever'})]},/cannot be read/],[{tasks:[old(1,{completedAt:'soon'})]},/date/],[{tasks:'x'},/cannot be read/],[{tasks:Array(101).fill(old(1))},/cannot be read/],[{rota:[{person:'ivy',week:'MMMMMMM'}]},/not in this department/],[{routines:[{...r,code:'x y'}]},/recurring task/]] as const)await assert.rejects(bringTasks(store,who('om'),{department:SOCIAL,people:file.people,...part}),why);
 const odd=await bringTasks(store,who('om'),{department:SOCIAL,tasks:[old(1,{proof:'javascript:alert(1)'})]});assert.equal(odd.added,1);assert.equal(store.tasks.get(1)!.proof,'');for(const text of ['','{}','{"format":"other"}'])assert.throws(()=>readTaskFile(text),/not a file with tasks/);
});
