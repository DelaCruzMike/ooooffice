import {may} from './permissions.js';
import type {Access,Structure} from './company.js';
import {dayOf,dealOut,dueIn,nextUp,occurrence,onShift,routinesOf,shiftAt,sameShift,worksAround,type Cover,type Plan,type Routine,type Schedule,type Shift} from './shifts.js';
/**
 * The task board: who may do what with a task, and what happens then. The same rules run on the server and in the local
 * preview. They follow the team's existing task sheet: the current owner carries a task until it is finished or somebody
 * has accepted the handoff, a task somebody was given is only closed once it was checked, and a recurring one is closed
 * the moment it is done.
 *
 * Tasks only ever go down: a department head gives them to their department, a social media manager to the teams, and so
 * on. Never up, never sideways (that is what a handoff is for), and never into another department.
 */
export const PRIORITIES=['Urgent','High','Normal','Low'] as const;
export type Priority=typeof PRIORITIES[number];
export const HANDOFF_REASONS=['Continue Next Shift','Need Another SMM','Blocked - Need Manager','Waiting on Client','Waiting on IT','Waiting on Model/MSM'] as const;
export const STATUSES=['New','Acknowledged','In Progress','Blocked','For Handoff','Done','Verified','Cancelled'] as const;
export type TaskStatus=typeof STATUSES[number];
/** Recurring tasks come from the plan, not from a person. */
export const SYSTEM='system';
export type Task={
 id:number;title:string;details:string;priority:Priority;status:TaskStatus;
 /** The id of the department it belongs to. */
 department:string;
 /** Which occurrence of which recurring task this is; null for a task somebody was given. */
 recurring:string|null;
 /** People are known by their account address; names come from the list of people. */
 createdBy:string;primaryOwner:string;owner:string;nextOwner:string|null;
 deadline:string|null;proof:string;
 /** Why it is blocked, or what was missing when it was sent back. */
 note:string;handoffReason:string;handoffNotes:string;
 createdAt:string;updatedAt:string;updatedBy:string;lastAction:string;
 completedBy:string|null;completedAt:string|null;verifiedBy:string|null;verifiedAt:string|null;
 version:number;
};
/** `level`: how high up somebody is in their department. Tasks go to a lower level only. */
export type TaskPerson={id:string;name:string;/** A department's id, or empty. */department:string;role:string;/** What their role is called. */title:string;level:number};
export type TaskActor=TaskPerson&{/** May hand out tasks at all. */assign:boolean;/** Responsible for the whole company, not only a department. */wide?:boolean};
/** What the owner of a task needs besides the task itself: who may take it over. */
export type Circumstances={people:TaskPerson[];handTo:string[]};
/** Everyone who is in the company can be given tasks, so everyone has a board. */
export const mayUseTasks=(a:{approved?:boolean})=>a.approved!==false;
export const mayAssignTasks=(a:Parameters<typeof may>[0])=>may(a,'tasks-assign');
/** Owner, department head, whoever runs the teams (floor and social media managers), whoever may hand out tasks, everyone else. */
export const taskLevel=(a:Pick<Access,'role'|'can'>)=>a.role==='owner'?4:a.role==='head'?3:a.role==='floor-manager'||a.role==='smm'?2:a.can.includes('tasks-assign')?1:0;
export const taskPerson=(s:Structure,a:Access,name:string):TaskPerson=>({id:a.email,name,department:s.departments.find(d=>d.name===a.department)?.id??'',role:a.role,title:a.title,level:taskLevel(a)});
/** From here on somebody runs the department: its shifts and recurring tasks are theirs to change. */
export const LEADS=3;
/** Their own department, whatever else they may do in the company. Only an owner who is in none is there for all of them. */
export const inScope=(a:TaskPerson,department:string)=>a.department?a.department===department:a.level>LEADS;
export const isBelow=(a:TaskPerson,p:TaskPerson)=>inScope(a,p.department)&&p.level<a.level;
/** Shifts and recurring tasks are the business of whoever runs the department. */
export const leads=(a:TaskPerson,department:string)=>a.level>=LEADS&&inScope(a,department);
/** Who runs a department. Owners without one only hear about it when nobody else does. */
export const chiefs=(people:readonly TaskPerson[],department:string)=>{const own=people.filter(p=>p.level>=LEADS&&p.department===department);return own.length?own:people.filter(p=>leads(p,department));};
/** Whom somebody may give a task to: everyone below them in their own department, and themselves. */
export const mayGive=(a:TaskActor,p:TaskPerson)=>a.assign&&(p.id===a.id||isBelow(a,p));
/** Checking, changing and cancelling: whoever is above the person who has it, and whoever handed it out. */
export function manages(t:Pick<Task,'owner'|'department'|'createdBy'>,a:TaskActor,people:readonly TaskPerson[]){
 if(!a.assign||!inScope(a,t.department))return false;const owner=people.find(p=>p.id===t.owner);
 // Whoever had it has left: anyone who runs people in the department can pass it on.
 return owner?owner.level<a.level||t.createdBy===a.id:a.level>=2;
}
export const taskCode=(t:Pick<Task,'id'>)=>`TASK-${String(t.id).padStart(4,'0')}`;
export const isClosed=(t:Pick<Task,'status'|'recurring'>)=>t.status==='Verified'||t.status==='Cancelled'||t.status==='Done'&&t.recurring!==null;
/** Still somebody's work: finished tasks only wait for a check. */
export const isOpen=(t:Pick<Task,'status'>)=>t.status!=='Verified'&&t.status!=='Cancelled'&&t.status!=='Done';
/** A recurring task has the whole shift: the time on it only says when it is best done. */
export const isOverdue=(t:Task,now=Date.now())=>isOpen(t)&&t.deadline!==null&&(t.recurring?shiftAt(Date.parse(t.deadline)).end:Date.parse(t.deadline))<=now;
const sameDay=(iso:string|null,now:number)=>iso!==null&&dayOf(Date.parse(iso))===dayOf(now);
export const isDueToday=(t:Task,now=Date.now())=>isOpen(t)&&!isOverdue(t,now)&&sameDay(t.deadline,now);
export const isDoneToday=(t:Task,now=Date.now())=>t.status!=='Cancelled'&&!isOpen(t)&&sameDay(t.completedAt,now);
export const isToCheck=(t:Task)=>t.status==='Done'&&!isClosed(t);
export const isIncoming=(t:Pick<Task,'status'|'nextOwner'>,me:string)=>t.status==='For Handoff'&&t.nextOwner===me;
/** One of the recurring tasks of this shift. */
export const isThisShift=(t:Task,s:Shift)=>t.recurring!==null&&t.deadline!==null&&sameShift(shiftAt(Date.parse(t.deadline)),s);
/** Everyone sees their own tasks, the ones being handed to them, the ones they finished or gave, and those of the people below them. */
export const maySee=(t:Task,a:TaskActor,people:readonly TaskPerson[])=>t.owner===a.id||isIncoming(t,a.id)||t.completedBy===a.id||t.createdBy===a.id||manages(t,a,people);
export function taskCounts(tasks:Task[],now=Date.now()){const n=(f:(t:Task)=>boolean)=>tasks.filter(f).length;return {open:n(isOpen),today:n(t=>isDueToday(t,now)),overdue:n(t=>isOverdue(t,now)),blocked:n(t=>t.status==='Blocked'),handoff:n(t=>t.status==='For Handoff'),verify:n(isToCheck),done:n(t=>isDoneToday(t,now))};}
/** What needs attention first: overdue, then by priority, then by deadline. Finished tasks go last. */
export function sortTasks(tasks:Task[],now=Date.now()){const rank=(t:Task)=>isOpen(t)?isOverdue(t,now)?0:1:2,due=(t:Task)=>t.deadline?Date.parse(t.deadline):Infinity;return [...tasks].sort((a,b)=>rank(a)-rank(b)||PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority)||(due(a)===due(b)?0:due(a)-due(b))||a.id-b.id);}
/** Recurring tasks in the order of the shift. */
export const byTime=(tasks:Task[])=>[...tasks].sort((a,b)=>Date.parse(a.deadline||'')-Date.parse(b.deadline||'')||a.id-b.id);
/** The part of a plan that people with one role have to do with: they hand over to each other, and cover each other. */
export function planOf(plan:Plan,people:readonly TaskPerson[],role:string):Plan{const its=(id:string)=>people.find(p=>p.id===id)?.role===role;return {...plan,schedules:plan.schedules.filter(s=>its(s.person)),covers:plan.covers.filter(c=>its(c.original)&&its(c.covering))};}
/** Who may take over somebody's task: whoever works the next shift in the same role, or, without schedules, whoever has that role in the same department. */
export function handoverTo(person:TaskPerson|undefined,people:readonly TaskPerson[],plan:Plan|undefined,now=Date.now()){
 if(!person)return [];const known=(id:string)=>people.some(p=>p.id===id);
 if(plan?.schedules.some(s=>s.person===person.id)){const next=(nextUp(planOf(plan,people,person.role),now)?.people??[]).filter(id=>id!==person.id&&known(id));if(next.length)return next;}
 return people.filter(p=>p.id!==person.id&&p.department===person.department&&p.role===person.role&&p.level===person.level).map(p=>p.id);
}

const text=(v:unknown,limit:number)=>typeof v==='string'?v.trim().slice(0,limit):'';
function needed(v:unknown,limit:number,what:string){const s=text(v,limit);if(!s)throw new Error(what);return s;}
function link(v:unknown){const s=text(v,2048);if(!s)return '';let url:URL;try{url=new URL(s);}catch{throw new Error('Paste the full link, starting with https://');}if(url.protocol!=='https:'||url.username||url.password)throw new Error('Paste the full link, starting with https://');return url.href;}
function when(v:unknown){if(v===null||v===undefined||v==='')return null;const t=typeof v==='string'?Date.parse(v):NaN;if(!Number.isFinite(t))throw new Error('Choose a valid deadline, or leave it empty.');return new Date(t).toISOString();}
function receiver(v:unknown,actor:TaskActor,people:readonly TaskPerson[]){
 const p=people.find(p=>p.id===v);if(!p||!mayGive(actor,p)&&!inScope(actor,p.department))throw new Error('Choose someone in your own department.');
 if(!mayGive(actor,p))throw new Error('Tasks only go to people below you in the department. To pass on your own task, hand it off.');
 return p;
}
const described=(d:Record<string,unknown>)=>({title:needed(d.title,140,'Give the task a title.'),details:text(d.details,4000),priority:PRIORITIES.includes(d.priority as Priority)?d.priority as Priority:'Normal' as Priority,deadline:when(d.deadline)});
/** A wrong tick closes some tasks for good: recurring ones, and one's own. It can be taken back while the shift lasts. */
export const mayUntick=(t:Task,me:string,now=Date.now())=>t.owner===me&&t.completedBy===me&&t.completedAt!==null&&(t.recurring!==null||t.createdBy===me)&&t.status!=='Cancelled'&&!isOpen(t)&&sameShift(shiftAt(Date.parse(t.completedAt)),shiftAt(now));
export type TaskAction='start'|'block'|'handoff'|'accept'|'keep'|'proof'|'done'|'verify'|'return'|'flag'|'cancel'|'edit';
export const TASK_ACTIONS:readonly TaskAction[]=['start','block','handoff','accept','keep','proof','done','verify','return','flag','cancel','edit'];
/** Who gets a message about a change, and what it says. */
export type TaskMessage={to:string;text:string};
export type TaskChange={task:Task;tell:TaskMessage[]};
export type NewTask=Omit<Task,'id'|'version'>;
const fresh={nextOwner:null,proof:'',note:'',handoffReason:'',handoffNotes:'',completedBy:null,completedAt:null,verifiedBy:null,verifiedAt:null} as const;
export function createTask(actor:TaskActor,d:Record<string,unknown>,people:TaskPerson[],now=Date.now()):{task:NewTask;tell:TaskMessage[]}{
 if(!actor.assign)throw new Error('You cannot hand out tasks.');
 const t=described(d),to=receiver(d.owner,actor,people),at=new Date(now).toISOString();
 return {task:{...fresh,...t,owner:to.id,department:to.department,recurring:null,status:'New',createdBy:actor.id,primaryOwner:to.id,createdAt:at,updatedAt:at,updatedBy:actor.id,lastAction:'create'},tell:to.id===actor.id?[]:[{to:to.id,text:`New task for you: ${t.title}`}]};
}
/** Who gets which recurring task of a shift: only people with the role it is for, and first of all whoever works at that time. */
export function dealShift(plan:Plan,s:Shift,people:readonly TaskPerson[]){
 const on=onShift(plan,s),works=worksAround(plan,s.date),routines=routinesOf(plan,s),role=(id:string)=>people.find(p=>p.id===id)?.role;
 return [...new Set(routines.map(r=>r.role))].flatMap(wanted=>{
  const who=on.filter(id=>!wanted||role(id)===wanted);if(!who.length)return [];
  return dealOut(routines.filter(r=>r.role===wanted),who,(r,id)=>{const at=dueIn(r,s);return works.some(w=>w.person===id&&w.start<=at&&at<w.end);}).map(({item,person})=>({routine:item,person}));
 });
}
/** The recurring tasks of a shift for the people who work it. */
export function routineTasks(plan:Plan,s:Shift,people:readonly TaskPerson[],now=Date.now()):NewTask[]{
 const at=new Date(now).toISOString();
 return dealShift(plan,s,people).map(({routine:r,person})=>({...fresh,title:r.title.slice(0,140),details:r.details.slice(0,4000),priority:PRIORITIES.includes(r.priority as Priority)?r.priority as Priority:'Normal',status:'New',department:plan.department,recurring:occurrence(r,s),createdBy:SYSTEM,primaryOwner:person,owner:person,deadline:new Date(dueIn(r,s)).toISOString(),createdAt:at,updatedAt:at,updatedBy:SYSTEM,lastAction:'create'}));
}
export function changeTask(task:Task,actor:TaskActor,action:TaskAction,d:Record<string,unknown>,{people,handTo}:Circumstances,now=Date.now()):TaskChange{
 if(!maySee(task,actor,people))throw new Error('That task is not on your board.');
 const at=new Date(now).toISOString(),mine=task.owner===actor.id,manager=manages(task,actor,people),name=(id:string)=>people.find(p=>p.id===id)?.name||'A teammate',me=name(actor.id);
 const owns=()=>{if(!mine)throw new Error('Only the person who has this task can do that.');},managed=()=>{if(!manager)throw new Error('Only somebody above the person who has this task can do that.');};
 const done=(change:Partial<Task>,...tell:TaskMessage[]):TaskChange=>({task:{...task,...change,updatedAt:at,updatedBy:actor.id,lastAction:action},tell:tell.filter(m=>m.to!==actor.id&&m.to!==SYSTEM)});
 const noHandoff={nextOwner:null,handoffReason:'',handoffNotes:''},notDone={completedBy:null,completedAt:null,verifiedBy:null,verifiedAt:null};
 /** Whoever handed it out; for a recurring task, whoever runs the department. */
 const boss=(line:string):TaskMessage[]=>(task.createdBy===SYSTEM?chiefs(people,task.department).map(p=>p.id):[task.createdBy]).map(to=>({to,text:line}));
 if(action==='flag'){
  // It was closed, and turns out not to be done: back to whoever said so, with a permanent note in the history.
  managed();if(task.status!=='Done'&&task.status!=='Verified')throw new Error('Only finished tasks can be returned.');
  const reason=needed(d.note,2000,'Say what was not done.'),to=task.completedBy||task.owner;
  if(!people.some(p=>p.id===to))throw new Error('Whoever finished this is no longer on the team. Make a new task for somebody else.');
  return done({status:'Acknowledged',owner:to,note:reason,...noHandoff,...notDone},{to,text:`Returned to you, not finished: ${task.title}`});
 }
 if(isClosed(task)&&!(action==='start'&&mayUntick(task,actor.id,now)))throw new Error('That task is already closed.');
 switch(action){
  case 'start':owns();if(task.status==='For Handoff')throw new Error('This task is waiting to be handed off. Keep it first.');return done({status:'In Progress',note:'',...isOpen(task)?{}:notDone});
  case 'block':owns();if(!isOpen(task))throw new Error('This task is already done.');return done({status:'Blocked',note:needed(d.note,2000,'Say what is in the way.'),...noHandoff},...boss(`${me} is blocked: ${task.title}`));
  case 'handoff':{
   owns();if(!isOpen(task))throw new Error('This task is already done.');
   const to=people.find(p=>p.id===d.to)?.id;if(!to)throw new Error('Choose who takes over.');if(to===actor.id)throw new Error('Choose someone else to take over.');
   if(!handTo.includes(to))throw new Error(`${name(to)} cannot take this over: a handoff goes to the next shift, or to someone with the same role.`);
   if(!HANDOFF_REASONS.includes(d.reason as never))throw new Error('Choose a reason for the handoff.');
   return done({status:'For Handoff',nextOwner:to,handoffReason:d.reason as string,handoffNotes:needed(d.notes,2000,'Write what is done, what is left and the next step.')},{to,text:`${me} wants to hand you a task: ${task.title}`});
  }
  // The task stays with its owner until the other person accepts.
  case 'accept':if(!isIncoming(task,actor.id))throw new Error('This task is not being handed to you.');return done({status:'Acknowledged',owner:actor.id,nextOwner:null},{to:task.owner,text:`${me} took over: ${task.title}`});
  case 'keep':if(task.status!=='For Handoff')throw new Error('This task is not being handed off.');if(!mine&&!isIncoming(task,actor.id)&&!manager)throw new Error('Only the person who has this task can do that.');return done({status:'In Progress',...noHandoff},{to:task.owner,text:`${me} could not take over: ${task.title}. It stays with you.`});
  case 'proof':owns();return done({proof:link(d.proof)});
  case 'done':{
   owns();if(task.status==='Done')throw new Error('This task is already done.');if(task.status==='For Handoff')throw new Error('This task is waiting to be handed off. Keep it first.');
   // What somebody noted down for themselves needs nobody's check.
   const own=task.createdBy===actor.id?{status:'Verified' as const,verifiedBy:actor.id,verifiedAt:at}:{status:'Done' as const};
   return done({...own,note:'',completedBy:actor.id,completedAt:at,...(d.proof===undefined?{}:{proof:link(d.proof)})},...task.recurring===null?boss(`${me} finished: ${task.title}`):[]);
  }
  case 'verify':managed();if(task.status!=='Done')throw new Error('This task is not done yet.');return done({status:'Verified',verifiedBy:actor.id,verifiedAt:at});
  case 'return':managed();if(task.status!=='Done')throw new Error('This task is not done yet.');return done({status:'In Progress',note:needed(d.note,2000,'Say what is still missing.'),...notDone},{to:task.owner,text:`Sent back to you: ${task.title}`});
  case 'cancel':managed();return done({status:'Cancelled',...noHandoff},{to:task.owner,text:`No longer needed: ${task.title}`});
  case 'edit':{
   managed();const next=described(d);
   if(d.owner===task.owner)return done(next,{to:task.owner,text:`Changed: ${next.title}`});
   const to=receiver(d.owner,actor,people);
   return done({...next,owner:to.id,department:to.department,status:'New',note:'',...noHandoff,...notDone},{to:to.id,text:`New task for you: ${next.title}`},{to:task.owner,text:`${name(to.id)} now has: ${next.title}`});
  }
  default:throw new Error('That is not possible with a task.');
 }
}
/**
 * Somebody covers a shift: every open task of whoever is away goes along, and so does what was on its way to them.
 */
export function coverTask(task:Task,original:string,covering:string,now=Date.now()):Task|null{
 if(!isOpen(task))return null;const at=new Date(now).toISOString(),change=(c:Partial<Task>):Task=>({...task,...c,updatedAt:at,updatedBy:covering,lastAction:'cover'}),kept={status:'In Progress' as const,nextOwner:null,handoffReason:'',handoffNotes:''};
 // On its way from one to the other anyway: then it has arrived.
 if(task.owner===original)return change({owner:covering,...task.nextOwner===covering?{status:'Acknowledged' as const,nextOwner:null}:{}});
 if(isIncoming(task,original))return change(task.owner===covering?kept:{nextOwner:covering});
 return null;
}
/** Everyone below somebody who has the same role in the same department: they can all be given a task at once. */
export type Team={id:string;title:string;members:string[]};
export function teamsBelow(a:TaskActor,people:readonly TaskPerson[]):Team[]{
 const teams=new Map<string,Team>();
 for(const p of people)if(mayGive(a,p)&&p.id!==a.id){const id=`team:${p.department}:${p.role}`,t=teams.get(id)??{id,title:p.title,members:[]};t.members.push(p.id);teams.set(id,t);}
 return [...teams.values()];
}
/** What the panel in the office shows. The people are those somebody can do something with, or who are on their tasks. */
export type ShiftView={now:Shift;on:string[];next:{shift:Shift;people:string[]}|null};
export type TaskBoard={me:TaskActor;people:TaskPerson[];tasks:Task[];/** Who may take over one of my tasks. */handTo:string[];/** Whom I can cover right now. */cover:string[];/** Of my department, if it works in shifts and I have to do with them. */shift:ShiftView|null;/** Mine; all of them for an owner who is in none. */departments:{id:string;name:string}[]};
/** What the window behind it shows: the shifts, the recurring tasks, and what was returned as not finished. */
export type Flag={taskId:number;title:string;at:string;to:string;by:string;reason:string};
export type TaskDesk={department:string;departments:{id:string;name:string}[];/** May change it, not only look. */lead:boolean;people:TaskPerson[];schedules:Schedule[];covers:Cover[];routines:Routine[];flags:Flag[]};
export type TaskEvent={at:string;by:string;action:string;fromStatus:string|null;toStatus:string;fromOwner:string|null;toOwner:string;notes:string};
export type TaskHistory={tasks:Task[];people:TaskPerson[];more:boolean};
/** Somebody has to do with the shifts of a department: they work them, or they run people in it. */
export const seesShifts=(a:TaskPerson,p:Plan)=>p.schedules.some(s=>s.person===a.id)||inScope(a,p.department)&&a.level>=2&&(p.schedules.length>0||a.level>=LEADS);
/** Whom somebody can cover in the current shift: anyone with a schedule and the same role who has it now. */
export const coverable=(a:TaskPerson,p:Plan,people:readonly TaskPerson[],now=Date.now())=>p.schedules.some(s=>s.person===a.id)?onShift(planOf(p,people,a.role),shiftAt(now)).filter(id=>id!==a.id):[];
/** Everyone whose board looks different after a change (whoever is above them always has a look too). */
export const boardsTouched=(after:Pick<Task,'owner'|'nextOwner'|'completedBy'|'createdBy'>,before?:Pick<Task,'owner'|'nextOwner'|'completedBy'|'createdBy'>)=>new Set([after,before].flatMap(t=>t?[t.owner,t.nextOwner,t.completedBy,t.createdBy]:[]).filter((x):x is string=>Boolean(x)&&x!==SYSTEM));
