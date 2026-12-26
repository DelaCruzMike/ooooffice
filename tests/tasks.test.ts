import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {changeTask,createTask,isOverdue,mayAssignTasks,maySee,mayUseTasks,sortTasks,taskCounts,type Task,type TaskAction,type TaskActor,type TaskPerson} from '../shared/tasks';
import {MemoryTasks,taskBoard,updateTasks} from '../server/tasks';
import type {Identity} from '../server/services';
import {PreviewTasks} from '../src/preview-tasks';
const people:TaskPerson[]=[{id:'om@x.test',name:'Manager',manager:true},{id:'a@x.test',name:'Ana',manager:false},{id:'b@x.test',name:'Ben',manager:false},{id:'c@x.test',name:'Cara',manager:false}];
const om:TaskActor={id:'om@x.test',role:'owner',approved:true},ana:TaskActor={id:'a@x.test',role:'administrator',approved:true},ben:TaskActor={id:'b@x.test',role:'administrator',approved:true},cara:TaskActor={id:'c@x.test',role:'administrator',approved:true},member:TaskActor={id:'m@x.test',role:'member',approved:true};
const NOW=Date.parse('2026-12-26T04:00:00Z');
const given=(d:Record<string,unknown>={}):Task=>({...createTask(om,{title:'Do it',owner:ana.id,...d},people,NOW).task,id:10001,version:1});
const run=(t:Task,who:TaskActor,action:TaskAction,d:Record<string,unknown>={})=>changeTask(t,who,action,d,people,NOW+60000);
test('who the board is for: the manager and approved social media managers, nobody else',()=>{
 for(const a of [om,ana])assert.ok(mayUseTasks(a));for(const a of [member,{...ana,approved:false},{...om,approved:false}])assert.equal(mayUseTasks(a),false);
 assert.ok(mayAssignTasks(om));for(const a of [ana,member,{...om,approved:false}])assert.equal(mayAssignTasks(a),false);
 const t=given();assert.ok(maySee(t,ana)&&maySee(t,om));assert.equal(maySee(t,ben),false);assert.equal(maySee({...t,owner:member.id},member),false);
});
test('handing out: only the manager, only to someone on the team, with sensible fields',()=>{
 assert.throws(()=>createTask(ana,{title:'x',owner:ben.id},people),/operations manager/);
 for(const d of [{owner:ana.id},{title:'  ',owner:ana.id},{title:'x',owner:'stranger@x.test'},{title:'x'},{title:'x',owner:ana.id,deadline:'soon'}])assert.throws(()=>createTask(om,d,people),JSON.stringify(d));
 const {task,tell}=createTask(om,{title:' T ',details:'x'.repeat(9000),owner:ana.id,priority:'Whatever',deadline:'2026-12-27T01:00:00Z',status:'Verified',createdBy:'someone'},people,NOW);
 assert.equal(task.title,'T');assert.equal(task.details.length,4000);assert.equal(task.priority,'Normal');assert.equal(task.status,'New');assert.equal(task.createdBy,om.id);assert.deepEqual(tell.map(m=>m.to),[ana.id]);
});
test('the usual way: start, proof, done, checked by the manager, closed',()=>{
 let t=run(given(),ana,'start').task;assert.equal(t.status,'In Progress');
 for(const bad of ['http://x.test','javascript:alert(1)','https://user:pw@x.test','hello'])assert.throws(()=>run(t,ana,'proof',{proof:bad}),/https/);
 t=run(t,ana,'proof',{proof:'https://x.test/a'}).task;const finished=run(t,ana,'done');t=finished.task;
 assert.equal(t.status,'Done');assert.equal(t.completedBy,ana.id);assert.equal(t.proof,'https://x.test/a');assert.deepEqual(finished.tell.map(m=>m.to),[om.id]);
 assert.throws(()=>run(t,ana,'verify'),/operations manager/);assert.throws(()=>run(t,ana,'done'),/already done/);
 t=run(t,om,'verify').task;assert.equal(t.status,'Verified');assert.equal(t.verifiedBy,om.id);
 for(const a of ['start','done','edit','cancel'] as const)assert.throws(()=>run(t,om,a,{title:'x',owner:ana.id}),/closed/);
});
test('sent back: the manager says what is missing and it is the same person’s task again',()=>{
 const done=run(given(),ana,'done').task;assert.throws(()=>run(done,om,'return'),/missing/);
 const {task,tell}=run(done,om,'return',{note:'No list attached'});assert.equal(task.status,'In Progress');assert.equal(task.note,'No list attached');assert.equal(task.completedBy,null);assert.equal(task.completedAt,null);assert.deepEqual(tell.map(m=>m.to),[ana.id]);
});
test('blocked needs a reason, tells the manager and can be carried on',()=>{
 assert.throws(()=>run(given(),ana,'block',{note:' '}),/in the way/);const b=run(given(),ana,'block',{note:'Tool is down'});
 assert.equal(b.task.status,'Blocked');assert.deepEqual(b.tell.map(m=>m.to),[om.id]);const on=run(b.task,ana,'start').task;assert.equal(on.status,'In Progress');assert.equal(on.note,'');
});
test('handoff: it stays with its owner until the other person accepts',()=>{
 const t=run(given(),ana,'start').task,d={to:ben.id,reason:'Continue Next Shift',notes:'Half done'};
 for(const bad of [{...d,notes:''},{...d,to:ana.id},{...d,to:'stranger@x.test'},{...d,reason:'Bored'}])assert.throws(()=>run(t,ana,'handoff',bad),JSON.stringify(bad));
 assert.throws(()=>run(t,ben,'handoff',d),/not on your board/);
 const waiting=run(t,ana,'handoff',d).task;assert.equal(waiting.owner,ana.id);assert.equal(waiting.status,'For Handoff');assert.ok(maySee(waiting,ben));assert.equal(maySee(waiting,cara),false);
 for(const a of ['start','done'] as const)assert.throws(()=>run(waiting,ana,a),/Keep it first/);assert.throws(()=>run(waiting,ana,'accept'),/not being handed/);assert.throws(()=>run(waiting,ben,'done'),/person who has/);
 const taken=run(waiting,ben,'accept');assert.equal(taken.task.owner,ben.id);assert.equal(taken.task.primaryOwner,ana.id);assert.equal(taken.task.status,'Acknowledged');assert.equal(taken.task.handoffNotes,'Half done');assert.deepEqual(taken.tell.map(m=>m.to),[ana.id]);
 for(const who of [ana,ben]){const kept=run(waiting,who,'keep').task;assert.equal(kept.owner,ana.id);assert.equal(kept.nextOwner,null);assert.equal(kept.status,'In Progress');}
});
test('changing a task: giving it to someone else starts it afresh; the same person keeps their progress',()=>{
 const t=run(given(),ana,'block',{note:'Stuck'}).task,same=run(t,om,'edit',{title:'New name',owner:ana.id,priority:'Low'}).task;assert.equal(same.status,'Blocked');assert.equal(same.title,'New name');
 const moved=run(t,om,'edit',{title:'Do it',owner:cara.id});assert.equal(moved.task.status,'New');assert.equal(moved.task.note,'');assert.deepEqual(moved.tell.map(m=>m.to),[cara.id,ana.id]);assert.throws(()=>run(t,ana,'edit',{title:'x',owner:ben.id}),/operations manager/);
});
test('order and counts: late first, then priority, then deadline; finished work is neither open nor late',()=>{
 const at=(h:number)=>new Date(NOW+h*3600000).toISOString(),make=(id:number,d:Partial<Task>):Task=>({...given(),id,...d});
 const all=[make(1,{priority:'Low',deadline:at(-1)}),make(2,{priority:'Urgent'}),make(3,{priority:'High',deadline:at(9)}),make(4,{priority:'High',deadline:at(2)}),make(5,{priority:'Urgent',deadline:at(-5),status:'Done',completedAt:at(-1)}),make(6,{status:'Blocked'})];
 assert.deepEqual(sortTasks(all,NOW).map(t=>t.id),[1,2,4,3,6,5]);assert.equal(isOverdue(all[4],NOW),false);const c=taskCounts(all,NOW);assert.equal(c.open,5);assert.equal(c.overdue,1);assert.equal(c.blocked,1);assert.equal(c.verify,1);
});
const identity=(a:TaskActor,name:string):Identity=>({id:name,email:a.id,role:a.role,approved:a.approved,name,department:'Team',avatar:{} as never});
test('on the server: everyone gets only their own board, every change is logged, and two people cannot overwrite each other',async()=>{
 const store=new MemoryTasks(people),I={om:identity(om,'Manager'),ana:identity(ana,'Ana'),ben:identity(ben,'Ben'),member:identity(member,'M')};
 await assert.rejects(taskBoard(store,I.member),/social media managers/);await assert.rejects(updateTasks(store,I.member,{action:'create',title:'x',owner:ana.id}),/social media managers/);await assert.rejects(updateTasks(store,I.ana,{action:'create',title:'x',owner:ben.id}),/operations manager/);
 const {task,boards,tell}=await updateTasks(store,I.om,{action:'create',title:'One',owner:ana.id});assert.deepEqual([...boards],[ana.id]);assert.equal(tell[0].to,ana.id);
 assert.equal((await taskBoard(store,I.ana)).tasks.length,1);assert.equal((await taskBoard(store,I.ben)).tasks.length,0);assert.equal((await taskBoard(store,I.om)).tasks.length,1);
 for(const body of [{action:'start',id:99},{action:'start',id:'x'},{action:'drop table',id:task.id},{},{action:'constructor',id:task.id}])await assert.rejects(updateTasks(store,I.ana,body));
 await assert.rejects(updateTasks(store,I.ben,{action:'done',id:task.id}),/not on your board/);
 const both=await Promise.allSettled([updateTasks(store,I.ana,{action:'start',id:task.id}),updateTasks(store,I.om,{action:'cancel',id:task.id})]);assert.equal(both.filter(r=>r.status==='fulfilled').length,1,'one of two changes at the same moment is turned away');
 assert.deepEqual(store.entries.map(e=>e.action).slice(0,1),['create']);assert.equal(store.entries.length,2);assert.equal(store.entries[1].fromStatus,'New');
});
test('the database script matches what the server reads and writes, and keeps browsers out',()=>{
 const sql=readFileSync('supabase/migrations/20261226190000_task_board.sql','utf8'),code=readFileSync('server/tasks.ts','utf8');
 const table=sql.slice(sql.indexOf('public.tasks ('),sql.indexOf('create index if not exists tasks_board'));for(const [,column] of code.slice(code.indexOf('const COLUMNS'),code.indexOf('as const satisfies')).matchAll(/: '(\w+)'/g))assert.match(table,new RegExp(`^  ${column} `,'m'),column);
 for(const [,column] of code.slice(code.indexOf(".from('task_log')")).split('});')[0].matchAll(/(\w+): e\./g))assert.match(sql.slice(sql.indexOf('public.task_log (')),new RegExp(`^  ${column} `,'m'),column);
 for(const t of ['tasks','task_log'])assert.match(sql,new RegExp(`alter table public.${t} enable row level security`));assert.match(sql,/revoke all on public.tasks, public.task_log from anon, authenticated/);assert.doesNotMatch(sql,/create policy|insert into/i);
});
test('the preview runs on the same rules',()=>{
 const o=new PreviewTasks('om').board(),a=new PreviewTasks('ana'),b=a.board();assert.ok(o.manager&&!b.manager);assert.ok(o.tasks.length>b.tasks.length);assert.ok(b.tasks.every(t=>t.owner==='ana'||t.nextOwner==='ana'));assert.throws(()=>a.act({action:'create',title:'x',owner:'ben'}),/operations manager/);
 const incoming=b.tasks.find(t=>t.nextOwner==='ana')!;assert.equal(a.act({action:'accept',id:incoming.id}).tasks.find(t=>t.id===incoming.id)!.owner,'ana');
});
