import {newStructure} from '../shared/company';
import {shiftAt,shiftOn,dayAfter,dayOf,weekday,type NewSchedule,type Routine,type ShiftName} from '../shared/shifts';
import {LEADS,type Task,type TaskPerson} from '../shared/tasks';
import {bringTasks} from '../shared/task-import';
import {scheduleView,updateSchedule,type Attendance} from '../shared/schedule-board';
import {MemoryTasks,taskBoard,taskDesk,taskEvents,taskHistory,updateDesk,updateTasks,type Asking} from '../shared/task-board';
/** Made-up people, shifts and tasks for the local preview, with the real rules. Nothing leaves the page. */
const SOCIAL='social-media',person=(id:string,name:string,department:string,role:string,title:string,level:number):TaskPerson=>({id,name,department,role,title,level});
const smm=(id:string,name:string)=>person(id,name,SOCIAL,'smm','Social Media Manager',2),team=(id:string,name:string,role:string,title:string)=>person(id,name,SOCIAL,role,title,0);
const PEOPLE:TaskPerson[]=[person('om','You',SOCIAL,'owner','Owner',4),smm('ana','Ana'),smm('ben','Ben'),smm('cara','Cara'),smm('dan','Dan'),team('elle','Elle','editor','Editor'),team('finn','Finn','editor','Editor'),team('gus','Gus','sm-qa','Quality Assurance (QA)'),team('hana','Hana','poster','Poster'),team('iggy','Iggy','poster','Poster'),
 // Another department: nobody of social media can give them anything.
 person('ivy','Ivy','it','head','Department Head',LEADS),person('jon','Jon','it','it-help-desk','IT Help Desk',0)];
const ROUTINES:Record<ShiftName,[number,string,string,Task['priority']][]>={
 Morning:[[570,'Read the notes of the night shift','What was handed over, what is still open.','High'],[630,'Go through today’s posting calendar','Every account has its posts and captions ready.','Normal'],[780,'Answer comments on the main pages','','Normal'],[960,'Check the drafts for tomorrow','Send back what is missing with a short note.','Normal'],[1110,'Look at the numbers of yesterday’s posts','','Low'],[1230,'Write the notes for the next shift','Done, open, and anything unusual.','High']],
 Night:[[1290,'Read the notes of the morning shift','What was handed over, what is still open.','High'],[1350,'Check that the evening posts went out','','High'],[90,'Answer comments on the main pages','','Normal'],[240,'Prepare the captions for tomorrow','','Normal'],[420,'Back up the finished videos','','Low'],[510,'Write the notes for the next shift','Done, open, and anything unusual.','High']],
};
const hours=(n:number)=>new Date(Date.now()+n*3600000).toISOString();
export type PreviewWho='om'|'ana'|'elle';
const TITLES:Record<string,[string,number]>={owner:['Owner',4],smm:['Social Media Manager',2]};
export class PreviewTasks{
 private store=new MemoryTasks(PEOPLE,newStructure().departments.map(({id,name})=>({id,name})));private ready:Promise<void>;
 constructor(private me:string='om'){this.ready=this.fill();}
 private as(id:string):Asking{const people=this.store.known,p=people.find(p=>p.id===id)!;return {me:{...p,assign:p.level>0},people};}
 private async fill(){
  const now=shiftAt(Date.now()),store=this.store,today=weekday(now.date),day:'M'|'N'=now.name==='Morning'?'M':'N',night=day==='M'?'N':'M',off=[(today+3)%7,(today+4)%7],week=(mine:boolean)=>[...'0123456'].map((_,i)=>off.includes(i)!==mine?'1':'0').join('');
  const whole={M:[540,1260],N:[1260,540]} as const,plan=(person:string,[start,end]:readonly [number,number],days:string,more:Partial<NewSchedule>={})=>store.saveSchedule({person,from:dayAfter(now.date,-40),until:null,start,end,days,temporary:false,paused:false,...more});
  // Whenever you look, it is Ana's shift.
  for(const [id,l,mine] of [['ana',day,true],['ben',night,true],['cara',day,false],['dan',night,false]] as const)await plan(id,whole[l],week(mine));
  // The team keeps office hours; one of them is somewhere else for two weeks.
  await plan('elle',[540,1080],'0111110');await plan('finn',[780,1320],'0111110');await plan('gus',whole[day],'1111111');await plan('hana',whole[night],'1111111');await plan('iggy',[0,0],'0000000');
  await plan('finn',[540,1080],'1111100',{from:dayAfter(now.date,6),until:dayAfter(now.date,19),temporary:true});await plan('jon',[480,1020],'0111110');await plan('dan',whole[day],'0100000',{from:dayAfter(now.date,20),paused:true,until:dayAfter(now.date,60)});
  for(const shift of ['Morning','Night'] as const)for(const [i,[due,title,details,priority]] of ROUTINES[shift].entries())await store.saveRoutine(SOCIAL,{code:`DAILY-${shift[0]}-${String(i+1).padStart(3,'0')}`,title,details,priority,due,shift,frequency:'Daily',day:null,active:true,notes:'',role:'smm',startsOn:null} satisfies Routine);
  await store.saveRoutine(SOCIAL,{code:'MONTHLY-M-001',title:'Collect the monthly numbers',details:'',priority:'Normal',due:840,shift:'Morning',frequency:'Monthly',day:28,active:true,notes:'',role:'smm',startsOn:null});
  const ahead=shiftOn(dayOf(Date.now()+3*86400000),day==='M'?'Morning':'Night');await store.addCover(SOCIAL,{date:ahead.date,shift:ahead.name,original:'cara',covering:'ana',reason:'Family visit',active:true});
  const add=async(owner:string,title:string,details:string,priority:Task['priority'],due:number|null,change:Partial<Task>={},by='om')=>{const {tasks:[t]}=await updateTasks(store,this.as(by),{action:'create',title,details,priority,owner,deadline:due===null?null:hours(due)});if(Object.keys(change).length)await store.save({...t,...change});return t.id;};
  await add('ana','Clear the old phone before it is given out','Sign out every account, check that no personal number is still used for recovery, then hand it over at the admin office.','High',-3,{status:'In Progress'});
  await add('ana','Post the holiday schedule in the announcements channel','Working hours stay the same. Remind everyone to double-check the timing of scheduled posts.','Normal',5);
  await add('ben','Update the account status tracker','The remote tool keeps freezing, so take the information from the CRM.','High',8,{status:'Blocked',note:'The remote tool freezes when I open the third account. IT is looking into it.'});
  await add('ben','Finish the video captions','','Normal',10,{status:'For Handoff',nextOwner:'ana',handoffReason:'Continue Next Shift',handoffNotes:'Videos 1 and 4 are done. 2, 3 and 5 still need captions, then send them to QA.'});
  await add('cara','Check next week’s schedule for gaps','Flag any account with less than five days planned.','Urgent',2);
  await add('cara','Collect the equipment checklist','','Low',null,{status:'Done',completedBy:'cara',completedAt:hours(-1),proof:'https://example.com/checklist'});
  await add('elle','Cut the three clips for Friday','Vertical, under a minute, captions burned in.','High',20,{},'ana');
  await taskBoard(store,this.as('ana'));const mine=(await store.list()).filter(t=>t.recurring&&t.owner==='ana');for(const t of mine.slice(0,2))await updateTasks(store,this.as('ana'),{action:'done',id:t.id});
  const old=await add('dan','Rename the folders of last month','','Low',null);await updateTasks(store,this.as('dan'),{action:'done',id:old});await updateTasks(store,this.as('om'),{action:'verify',id:old});
 }
 private async run<T>(f:(store:MemoryTasks,who:Asking)=>Promise<T>):Promise<T>{await this.ready;return structuredClone(await f(this.store,this.as(this.me)));}
 load=()=>this.run((s,w)=>taskBoard(s,w));
 act=(d:Record<string,unknown>)=>this.run(async(s,w)=>{await updateTasks(s,w,d);return taskBoard(s,w);});
 desk=(d:Record<string,unknown>)=>this.run(async(s,w)=>{if(d.action!==undefined)await updateDesk(s,w,d);return taskDesk(s,w,{department:d.department});});
 schedule=(d:Record<string,unknown>)=>this.run(async(s,w)=>{if(d.action!==undefined)await updateSchedule(s,w,d);return scheduleView(s,w,new Map<string,Attendance>([[this.me,'available'],['ana','available'],['elle','busy'],['iggy','away'],['ben','available']]));});
 history=(d:Record<string,unknown>)=>this.run((s,w)=>taskHistory(s,w,d));
 events=(id:number)=>this.run((s,w)=>taskEvents(s,w,id));
 /** A real file can be looked at here before it goes into the office: its people take the place of the made-up ones. */
 async bring(part:Record<string,unknown>){
  await this.ready;const theirs=part.people as {id:string;name:string;role:string}[],owner=theirs.find(p=>p.role==='owner');
  if(owner&&!this.store.known.some(p=>p.id===owner.id)){this.store=new MemoryTasks(theirs.map(p=>person(p.id,p.name,String(part.department),p.role,...TITLES[p.role]??['Member',0])),this.store.parts);this.me=owner.id;}
  return this.run(async(s,w)=>{const {boards:_,...brought}=await bringTasks(s,w,part);return brought;});
 }
}
