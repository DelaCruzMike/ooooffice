import type {Role} from './world.js';
import {may,type Permission} from './permissions.js';
/**
 * The task board: who may do what with a task, and what happens then. The same rules run on the server and in the local
 * preview. They follow the team's existing task sheet: the current owner carries a task until it is finished or somebody
 * has accepted the handoff, and a task set by the manager is only closed once the manager has checked it.
 */
export const PRIORITIES=['Urgent','High','Normal','Low'] as const;
export type Priority=typeof PRIORITIES[number];
export const HANDOFF_REASONS=['Continue Next Shift','Need Another SMM','Blocked - Need Manager','Waiting on Client','Waiting on IT','Waiting on Model/MSM'] as const;
export type TaskStatus='New'|'Acknowledged'|'In Progress'|'Blocked'|'For Handoff'|'Done'|'Verified'|'Cancelled';
export type Task={
 id:number;title:string;details:string;priority:Priority;status:TaskStatus;
 /** People are known by their account address; names come from the list of people. */
 createdBy:string;primaryOwner:string;owner:string;nextOwner:string|null;
 deadline:string|null;proof:string;
 /** Why it is blocked, or what was missing when the manager sent it back. */
 note:string;handoffReason:string;handoffNotes:string;
 createdAt:string;updatedAt:string;updatedBy:string;lastAction:string;
 completedBy:string|null;completedAt:string|null;verifiedBy:string|null;verifiedAt:string|null;
 version:number;
};
export type TaskPerson={id:string;name:string;manager:boolean};
export type TaskActor={id:string;role:Role;approved?:boolean;can?:Permission[]};
export type TaskBoard={me:string;manager:boolean;tasks:Task[];people:TaskPerson[]};
/** The board is for social media managers and their operations manager, and for roles that were given it (company.ts). */
export const mayUseTasks=(a:Pick<TaskActor,'role'|'approved'|'can'>)=>may(a,'tasks');
/** Handing out, checking, changing and cancelling tasks: the operations manager. */
export const mayAssignTasks=(a:Pick<TaskActor,'role'|'approved'|'can'>)=>may(a,'tasks-assign');
export const taskCode=(t:Pick<Task,'id'>)=>`TASK-${t.id}`;
export const isClosed=(t:Pick<Task,'status'>)=>t.status==='Verified'||t.status==='Cancelled';
/** Still somebody's work: finished tasks only wait for the manager's check. */
export const isOpen=(t:Pick<Task,'status'>)=>!isClosed(t)&&t.status!=='Done';
export const isOverdue=(t:Task,now=Date.now())=>isOpen(t)&&t.deadline!==null&&Date.parse(t.deadline)<now;
const sameDay=(iso:string|null,now:number)=>iso!==null&&new Date(iso).toDateString()===new Date(now).toDateString();
export const isDueToday=(t:Task,now=Date.now())=>isOpen(t)&&!isOverdue(t,now)&&sameDay(t.deadline,now);
export const isDoneToday=(t:Task,now=Date.now())=>t.status!=='Cancelled'&&!isOpen(t)&&sameDay(t.completedAt,now);
export const isIncoming=(t:Task,me:string)=>t.status==='For Handoff'&&t.nextOwner===me;
/** A manager sees everything; everyone else their own tasks, the ones being handed to them and the ones they finished. */
export const maySee=(t:Task,a:TaskActor)=>mayUseTasks(a)&&(mayAssignTasks(a)||t.owner===a.id||isIncoming(t,a.id)||t.completedBy===a.id);
export function taskCounts(tasks:Task[],now=Date.now()){const n=(f:(t:Task)=>boolean)=>tasks.filter(f).length;return {open:n(isOpen),today:n(t=>isDueToday(t,now)),overdue:n(t=>isOverdue(t,now)),blocked:n(t=>t.status==='Blocked'),handoff:n(t=>t.status==='For Handoff'),verify:n(t=>t.status==='Done'),done:n(t=>isDoneToday(t,now))};}
/** What needs attention first: overdue, then by priority, then by deadline. Finished tasks go last. */
export function sortTasks(tasks:Task[],now=Date.now()){const rank=(t:Task)=>isOpen(t)?isOverdue(t,now)?0:1:2,due=(t:Task)=>t.deadline?Date.parse(t.deadline):Infinity;return [...tasks].sort((a,b)=>rank(a)-rank(b)||PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority)||(due(a)===due(b)?0:due(a)-due(b))||a.id-b.id);}

const text=(v:unknown,limit:number)=>typeof v==='string'?v.trim().slice(0,limit):'';
function needed(v:unknown,limit:number,what:string){const s=text(v,limit);if(!s)throw new Error(what);return s;}
function link(v:unknown){const s=text(v,2048);if(!s)return '';let url:URL;try{url=new URL(s);}catch{throw new Error('Paste the full link, starting with https://');}if(url.protocol!=='https:'||url.username||url.password)throw new Error('Paste the full link, starting with https://');return url.href;}
function person(v:unknown,people:TaskPerson[],what:string){const p=people.find(p=>p.id===v);if(!p)throw new Error(what);return p.id;}
function when(v:unknown){if(v===null||v===undefined||v==='')return null;const t=typeof v==='string'?Date.parse(v):NaN;if(!Number.isFinite(t))throw new Error('Choose a valid deadline, or leave it empty.');return new Date(t).toISOString();}
function described(d:Record<string,unknown>,people:TaskPerson[]){return {title:needed(d.title,140,'Give the task a title.'),details:text(d.details,4000),priority:PRIORITIES.includes(d.priority as Priority)?d.priority as Priority:'Normal',owner:person(d.owner,people,'Choose who does this task.'),deadline:when(d.deadline)};}
export type TaskAction='start'|'block'|'handoff'|'accept'|'keep'|'proof'|'done'|'verify'|'return'|'cancel'|'edit';
/** Who gets a message about a change, and what it says. */
export type TaskMessage={to:string;text:string};
export type TaskChange={task:Task;tell:TaskMessage[]};
export type NewTask=Omit<Task,'id'|'version'>;
export function createTask(actor:TaskActor,d:Record<string,unknown>,people:TaskPerson[],now=Date.now()):{task:NewTask;tell:TaskMessage[]}{
 if(!mayAssignTasks(actor))throw new Error('Only the operations manager can hand out tasks for now.');
 const t=described(d,people),at=new Date(now).toISOString();
 return {task:{...t,status:'New',createdBy:actor.id,primaryOwner:t.owner,nextOwner:null,proof:'',note:'',handoffReason:'',handoffNotes:'',createdAt:at,updatedAt:at,updatedBy:actor.id,lastAction:'create',completedBy:null,completedAt:null,verifiedBy:null,verifiedAt:null},tell:t.owner===actor.id?[]:[{to:t.owner,text:`New task for you: ${t.title}`}]};
}
export function changeTask(task:Task,actor:TaskActor,action:TaskAction,d:Record<string,unknown>,people:TaskPerson[],now=Date.now()):TaskChange{
 if(!maySee(task,actor))throw new Error('That task is not on your board.');
 if(isClosed(task))throw new Error('That task is already closed.');
 const at=new Date(now).toISOString(),mine=task.owner===actor.id,manager=mayAssignTasks(actor),name=(id:string)=>people.find(p=>p.id===id)?.name||'A teammate',me=name(actor.id);
 const owns=()=>{if(!mine)throw new Error('Only the person who has this task can do that.');},manages=()=>{if(!manager)throw new Error('Only the operations manager can do that.');};
 const done=(change:Partial<Task>,...tell:TaskMessage[]):TaskChange=>({task:{...task,...change,updatedAt:at,updatedBy:actor.id,lastAction:action},tell:tell.filter(m=>m.to!==actor.id)});
 const noHandoff={nextOwner:null,handoffReason:'',handoffNotes:''},notDone={completedBy:null,completedAt:null};
 switch(action){
  case 'start':owns();if(task.status==='For Handoff')throw new Error('This task is waiting to be handed off. Keep it first.');return done({status:'In Progress',note:'',...notDone});
  case 'block':owns();if(!isOpen(task))throw new Error('This task is already done.');return done({status:'Blocked',note:needed(d.note,2000,'Say what is in the way.'),...noHandoff},{to:task.createdBy,text:`${me} is blocked: ${task.title}`});
  case 'handoff':{
   owns();if(!isOpen(task))throw new Error('This task is already done.');
   const to=person(d.to,people,'Choose who takes over.');if(to===actor.id)throw new Error('Choose someone else to take over.');
   if(!HANDOFF_REASONS.includes(d.reason as never))throw new Error('Choose a reason for the handoff.');
   return done({status:'For Handoff',nextOwner:to,handoffReason:d.reason as string,handoffNotes:needed(d.notes,2000,'Write what is done, what is left and the next step.')},{to,text:`${me} wants to hand you a task: ${task.title}`});
  }
  // The task stays with its owner until the other person accepts.
  case 'accept':if(!isIncoming(task,actor.id))throw new Error('This task is not being handed to you.');return done({status:'Acknowledged',owner:actor.id,nextOwner:null},{to:task.owner,text:`${me} took over: ${task.title}`});
  case 'keep':if(task.status!=='For Handoff')throw new Error('This task is not being handed off.');if(!mine&&!isIncoming(task,actor.id)&&!manager)throw new Error('Only the person who has this task can do that.');return done({status:'In Progress',...noHandoff},{to:task.owner,text:`${me} could not take over: ${task.title}. It stays with you.`});
  case 'proof':owns();return done({proof:link(d.proof)});
  case 'done':owns();if(task.status==='Done')throw new Error('This task is already done.');if(task.status==='For Handoff')throw new Error('This task is waiting to be handed off. Keep it first.');return done({status:'Done',note:'',completedBy:actor.id,completedAt:at,...(d.proof===undefined?{}:{proof:link(d.proof)})},{to:task.createdBy,text:`${me} finished: ${task.title}`});
  case 'verify':manages();if(task.status!=='Done')throw new Error('This task is not done yet.');return done({status:'Verified',verifiedBy:actor.id,verifiedAt:at});
  case 'return':manages();if(task.status!=='Done')throw new Error('This task is not done yet.');return done({status:'In Progress',note:needed(d.note,2000,'Say what is still missing.'),...notDone},{to:task.owner,text:`Sent back to you: ${task.title}`});
  case 'cancel':manages();return done({status:'Cancelled',...noHandoff},{to:task.owner,text:`No longer needed: ${task.title}`});
  case 'edit':{
   manages();const next=described(d,people);
   if(next.owner===task.owner)return done(next,{to:task.owner,text:`Changed: ${next.title}`});
   return done({...next,status:'New',note:'',...noHandoff,...notDone},{to:next.owner,text:`New task for you: ${next.title}`},{to:task.owner,text:`${name(next.owner)} now has: ${next.title}`});
  }
  default:throw new Error('That is not possible with a task.');
 }
}
/** Everyone whose board looks different after a change (the managers always do). */
export const boardsTouched=(after:Pick<Task,'owner'|'nextOwner'|'completedBy'>,before?:Pick<Task,'owner'|'nextOwner'|'completedBy'>)=>new Set([after,before].flatMap(t=>t?[t.owner,t.nextOwner,t.completedBy]:[]).filter((x):x is string=>Boolean(x)));
