import {changeTask,createTask,isClosed,maySee,type NewTask,type Task,type TaskAction,type TaskBoard,type TaskPerson} from '../shared/tasks';
/** Made-up people and tasks for the local preview, with the real rules. Nothing leaves the page. */
const PEOPLE:TaskPerson[]=[{id:'om',name:'You (manager)',manager:true},{id:'ana',name:'Ana',manager:false},{id:'ben',name:'Ben',manager:false},{id:'cara',name:'Cara',manager:false}];
const hours=(n:number)=>new Date(Date.now()+n*3600000).toISOString();
export class PreviewTasks{
 private tasks:Task[]=[];private next=10001;
 constructor(private me:'om'|'ana'='om'){
  const add=(owner:string,title:string,details:string,priority:Task['priority'],due:number|null,change:Partial<Task>={})=>{const {task}=createTask({id:'om',role:'owner'},{title,details,priority,owner,deadline:due===null?null:hours(due)},PEOPLE);this.save({...task,...change});};
  add('ana','Clear the old phone before it is given out','Sign out every account, check that no personal number is still used for recovery, then hand it over at the admin office.','High',-3,{status:'In Progress'});
  add('ana','Post the holiday schedule in the announcements channel','Working hours stay the same. Remind everyone to double-check the timing of scheduled posts.','Normal',5);
  add('ben','Update the account status tracker','The remote tool keeps freezing, so take the information from the CRM.','High',8,{status:'Blocked',note:'The remote tool freezes when I open the third account. IT is looking into it.'});
  add('ben','Finish the video captions','','Normal',10,{status:'For Handoff',nextOwner:'ana',handoffReason:'Continue Next Shift',handoffNotes:'Videos 1 and 4 are done. 2, 3 and 5 still need captions, then send them to QA.'});
  add('cara','Check next week’s schedule for gaps','Flag any account with less than five days planned.','Urgent',2);
  add('cara','Collect the equipment checklist','','Low',null,{status:'Done',completedBy:'cara',completedAt:hours(-1),proof:'https://example.com/checklist'});
 }
 private save(t:NewTask&Partial<Task>){this.tasks.push({...t,id:t.id??this.next++,version:1});}
 private get actor(){return {id:this.me,role:this.me==='om'?'owner' as const:'administrator' as const};}
 board():TaskBoard{return {me:this.me,manager:this.me==='om',people:PEOPLE,tasks:this.tasks.filter(t=>maySee(t,this.actor)&&(!isClosed(t)||t.updatedAt>hours(-36)))};}
 act(d:Record<string,unknown>){
  if(d.action==='create')this.save(createTask(this.actor,d,PEOPLE).task);
  else{const i=this.tasks.findIndex(t=>t.id===d.id);if(i<0)throw new Error('That task is no longer there.');this.tasks[i]=changeTask(this.tasks[i],this.actor,d.action as TaskAction,d,PEOPLE).task;}
  return this.board();
 }
}
