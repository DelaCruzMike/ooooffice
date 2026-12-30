import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {CalendarClock,Check,ChevronDown,ChevronRight,CircleAlert,ClipboardList,ExternalLink,LoaderCircle,PanelsTopLeft,Plus,RotateCw} from 'lucide-react';
import type {Brought} from '../shared/task-import';
import {byTime,HANDOFF_REASONS,PRIORITIES,isClosed,isDoneToday,isDueToday,isIncoming,isOpen,isOverdue,isThisShift,isToCheck,LEADS,manages,mayGive,mayUntick,sortTasks,taskCode,taskCounts,teamsBelow,type Task,type TaskBoard,type TaskDesk,type TaskEvent,type TaskHistory,type TaskPerson} from '../shared/tasks';
import {sameShift,shiftAt} from '../shared/shifts';
/** Where the board comes from: the office server, or made-up tasks in the local preview. */
export type TaskSource={load:()=>Promise<TaskBoard>;act:(d:Record<string,unknown>)=>Promise<TaskBoard>;desk:(d:Record<string,unknown>)=>Promise<TaskDesk>;history:(d:Record<string,unknown>)=>Promise<TaskHistory>;events:(id:number)=>Promise<{events:TaskEvent[];people:TaskPerson[]}>;/** One part of a file with tasks from elsewhere (shared/task-import.ts). */bring:(part:Record<string,unknown>)=>Promise<Brought>};
export type TaskAct=(d:Record<string,unknown>,said?:string)=>Promise<boolean>;
type Filter='open'|'today'|'overdue'|'blocked'|'handoff'|'verify'|'done';
const FILTERS:Record<Filter,{label:string;of:(t:Task)=>boolean}>={open:{label:'Open',of:isOpen},today:{label:'Due today',of:t=>isDueToday(t)},overdue:{label:'Overdue',of:t=>isOverdue(t)},blocked:{label:'Blocked',of:t=>t.status==='Blocked'},handoff:{label:'Handoff',of:t=>t.status==='For Handoff'},verify:{label:'To check',of:isToCheck},done:{label:'Done today',of:t=>isDoneToday(t)}};
const day=(d:Date)=>d.toDateString();
export const timeText=(at:string|number)=>new Date(at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
/** "today 5:00 PM", "tomorrow 9:00 AM", "Oct 31, 9:00 AM". */
export function dueText(iso:string){const d=new Date(iso),now=new Date(),time=timeText(iso);if(day(d)===day(now))return `today ${time}`;for(const [n,word] of [[1,'tomorrow'],[-1,'yesterday']] as const){const other=new Date(now);other.setDate(now.getDate()+n);if(day(d)===day(other))return `${word} ${time}`;}return `${d.toLocaleDateString([],{month:'short',day:'numeric',...d.getFullYear()===now.getFullYear()?{}:{year:'numeric'}})}, ${time}`;}
/** A date for a datetime-local field, in this computer's own time. */
function fieldTime(iso:string|null){if(!iso)return '';const d=new Date(iso);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
const looks=(t:Task)=>isOverdue(t)?'overdue':t.status==='Blocked'?'blocked':t.status==='For Handoff'?'handoff':t.status==='Done'||t.status==='Verified'?'done':t.status==='Cancelled'?'cancelled':'';
export const namer=(people:readonly TaskPerson[])=>(id:string|null)=>id==='system'?'the shift plan':people.find(p=>p.id===id)?.name||'A former teammate';
/** The first few names, and how many more. */
export const onShiftText=(on:readonly string[],name:(id:string)=>string,most=4)=>on.length?on.length>most+1?`${on.slice(0,most).map(name).join(', ')} and ${on.length-most} more`:on.map(name).join(', '):'nobody';
const remembered=()=>{try{return localStorage.getItem('ooooffice.tasks-open')==='true';}catch{return false;}};
export function TaskPanel({source,changed,notice,openDesk,openSchedule}:{source:TaskSource;/** Goes up when the server says the board changed. */changed:number;notice:(text:string)=>void;/** The window with the shifts, the recurring tasks and the history. */openDesk:()=>void;/** Who is in, and the schedules. */openSchedule:()=>void}){
 const[open,setOpen]=useState(remembered),[board,setBoard]=useState<TaskBoard|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState<Filter>('open'),[chosen,setPerson]=useState<string|null>(null),[shown,setShown]=useState(0),[adding,setAdding]=useState<''|'task'|'cover'>(''),[folded,setFolded]=useState<Record<string,boolean>>({});
 const [,tick]=useState(0),request=useRef(0),loadedIn=useRef(shiftAt(Date.now()));
 const load=useCallback(async()=>{const mine=++request.current;loadedIn.current=shiftAt(Date.now());try{const b=await source.load();if(mine===request.current){setBoard(b);setError('');}}catch(e){if(mine===request.current)setError((e as Error).message);}},[source]);
 useEffect(()=>{void load();},[load,changed]);
 // A new shift brings its own tasks.
 useEffect(()=>{const back=()=>{if(document.visibilityState==='visible')void load();};document.addEventListener('visibilitychange',back);const t=setInterval(()=>{if(!sameShift(shiftAt(Date.now()),loadedIn.current))void load();tick(n=>n+1);},60000);return()=>{document.removeEventListener('visibilitychange',back);clearInterval(t);};},[load]);
 function toggle(){setOpen(!open);setAdding('');if(!open)void load();try{localStorage.setItem('ooooffice.tasks-open',String(!open));}catch{/* It just starts closed next time. */}}
 // The letter T, wherever somebody is in the office (src/App.tsx).
 const flip=useRef(toggle);flip.current=toggle;useEffect(()=>{const key=()=>flip.current();window.addEventListener('office:tasks',key);return()=>window.removeEventListener('office:tasks',key);},[]);
 async function act(d:Record<string,unknown>,said?:string){if(busy)return false;setBusy(true);const mine=++request.current;try{const b=await source.act(d);if(mine===request.current)setBoard(b);setError('');if(said)notice(said);return true;}catch(e){setError((e as Error).message);void source.load().then(setBoard).catch(()=>{});return false;}finally{setBusy(false);}}
 async function cover(d:Record<string,unknown>){if(busy)return;setBusy(true);try{await source.desk({action:'cover',...d});setError('');setAdding('');notice('The shift is yours now, with everything that is open.');await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const all=board?.tasks||[],me=board?.me,mine=all.filter(t=>t.owner===me?.id||isIncoming(t,me?.id||'')),people=board?.people||[],name=namer(people),others=people.filter(p=>p.id!==me?.id&&all.some(t=>t.owner===p.id));
 // Nothing to do with tasks so far: no bar in the way. It comes by itself with the first one.
 if(!open&&(board?!all.length&&!me!.assign&&!board.shift:!error))return null;
 const person=chosen??(me&&me.level>=LEADS?'':me?.id||''),theirs=person===me?.id,scope=theirs?mine:person?all.filter(t=>t.owner===person||isIncoming(t,person)):all,counts=taskCounts(scope),now=shiftAt(Date.now());
 const boss=(t:Task)=>Boolean(me&&t.owner!==me.id&&manages(t,me,people));
 // On the closed bar: what waits for you. For a manager that is what needs checking, blockers and their own tasks.
 const waiting=new Set([...mine.filter(isOpen),...all.filter(t=>boss(t)&&(isToCheck(t)||t.status==='Blocked'||me!.level>=LEADS&&isOverdue(t)))]).size,late=(me&&me.level>=LEADS?all:mine).some(t=>isOverdue(t));
 const chips=(['open','today','overdue','blocked','handoff','verify','done'] as Filter[]).filter(f=>f==='open'||f===filter||counts[f]>0);
 const list=sortTasks(scope.filter(FILTERS[filter].of)),incoming=filter==='open'&&theirs?list.filter(t=>isIncoming(t,me!.id)):[];
 // The recurring tasks of this shift stand together, in the order of the shift; everything else is above them.
 const apart=(t:Task)=>filter==='open'&&isThisShift(t,now)&&t.status!=='For Handoff'&&t.status!=='Blocked',plain=list.filter(t=>!incoming.includes(t)&&!apart(t));
 const rounds=filter==='open'?[...new Set(scope.filter(t=>isThisShift(t,now)).map(t=>t.owner))].map(owner=>{const its=scope.filter(t=>isThisShift(t,now)&&t.owner===owner);return {owner,left:byTime(its.filter(t=>isOpen(t)&&apart(t))),done:its.filter(t=>!isOpen(t)).length,of:its.length};}):[];
 const card=(t:Task)=><TaskCard key={t.id} {...{t,board:board!,name,busy,act,source}} shown={shown===t.id} show={()=>setShown(shown===t.id?0:t.id)}/>;
 return <section className={`task-panel ${open?'open':''}`} aria-label="Task dashboard">
  <button className="task-heading" onClick={toggle} aria-expanded={open}><ClipboardList size={16}/><span>Task dashboard</span><kbd className="keys-only">T</kbd>{waiting>0&&<b className={late?'late':''} aria-label={`${waiting} waiting${late?', some overdue':''}`}>{waiting}</b>}<ChevronDown size={15} className="task-chevron"/></button>
  {open&&<div className="task-body">
   {!board&&!error&&<p className="task-empty"><LoaderCircle size={16} className="spin"/> Loading your tasks…</p>}
   {error&&<p className="task-error" role="alert">{error} <button onClick={()=>void load()}><RotateCw size={12}/> Reload</button></p>}
   {board&&me&&<>
    <div className="task-tools">{others.length>0&&<label><span className="sr-only">Whose tasks</span><select value={person} onChange={e=>setPerson(e.target.value)}><option value={me.id}>My tasks · {taskCounts(mine).open} open</option><option value="">Everyone · {taskCounts(all).open} open</option>{others.map(p=>{const c=taskCounts(all.filter(t=>t.owner===p.id));return <option key={p.id} value={p.id}>{p.name} · {c.open} open{c.overdue?`, ${c.overdue} overdue`:''}{c.blocked?`, ${c.blocked} blocked`:''}</option>;})}</select></label>}
     {me.assign&&<button className="button primary small" onClick={()=>{setAdding(adding==='task'?'':'task');setShown(0);}} aria-expanded={adding==='task'}><Plus size={14}/>New<ChevronDown size={13} className="task-chevron"/></button>}<button className="button small" onClick={openDesk} title={me.assign||board.shift?'Shifts, recurring tasks and history':'Finished tasks'}><PanelsTopLeft size={14}/>{others.length?<span className="sr-only">Shifts and history</span>:me.assign||board.shift?'Shifts & history':'History'}</button></div>
    {adding==='task'&&<div className="task-drop"><TaskForm board={board} busy={busy} label="Give this task" cancel={()=>setAdding('')} save={async(d,many)=>{if(await act({action:'create',...d},many>1?`Handed out to ${many} people.`:'Task handed out.')){setAdding('');setFilter('open');}}}/></div>}
    {(list.length>0||rounds.length>0||chips.length>1)&&<div className="task-show"><h3>{incoming.length?'Handed to you':theirs?'Your tasks':'Tasks'}</h3>{chips.length>1&&<select aria-label="Which tasks" value={filter} onChange={e=>setFilter(e.target.value as Filter)}>{chips.map(f=><option key={f} value={f}>{FILTERS[f].label} · {counts[f]}</option>)}</select>}</div>}
    {incoming.length>0&&<><ul>{incoming.map(card)}</ul>{plain.length>0&&<h3>Your tasks</h3>}</>}
    <ul>{plain.map(card)}</ul>
    {rounds.map(r=>{const own=r.owner===person,shut=folded[r.owner]??!own;return <div key={r.owner} className="task-round"><button className="task-fold" aria-expanded={!shut} onClick={()=>setFolded({...folded,[r.owner]:!shut})}><ChevronRight size={14}/><span>{r.owner===me.id?'This shift':`${name(r.owner)}, this shift`}</span><small>{r.done} of {r.of} done</small></button><progress max={r.of} value={r.done} aria-label="Done"/>{!shut&&(r.left.length?<ul>{r.left.map(card)}</ul>:<p className="task-empty">{r.done===r.of?'All done for this shift.':'The rest is blocked or being handed over.'}</p>)}</div>;})}
    {!list.length&&!rounds.length&&<p className="task-empty">{filter==='open'?me.assign&&!theirs?'No open tasks. Press New to hand one out.':'Nothing on your list. Enjoy the quiet.':'Nothing here right now.'}</p>}
    {/* The tasks come first; who is working stands below them. */}
    <div className="task-shift"><span>{board.shift?<><strong>{board.shift.now.name} shift</strong> until {timeText(board.shift.now.end)} · {onShiftText(board.shift.on,id=>id===me.id?'you':name(id))}</>:'Who works when'}</span>{board.cover.length>0&&<button onClick={()=>{setAdding(adding==='cover'?'':'cover');setShown(0);}} aria-expanded={adding==='cover'}>Cover</button>}<button onClick={openSchedule}><CalendarClock size={13}/>Who is in</button></div>
    {adding==='cover'&&<CoverForm who={board.cover} {...{name,busy}} save={cover} cancel={()=>setAdding('')}/>}
   </>}
  </div>}
 </section>;
}
type CardProps={t:Task;board:Pick<TaskBoard,'me'|'people'|'handTo'|'departments'>;name:(id:string|null)=>string;busy:boolean;act:TaskAct;source:TaskSource;shown:boolean;show:()=>void};
export function TaskCard({t,board,name,busy,act,source,shown,show}:CardProps){
 const {me,people,handTo}=board;
 const[form,setForm]=useState<''|'block'|'handoff'|'proof'|'return'|'flag'|'edit'|'cancel'>(''),[value,setValue]=useState(''),[to,setTo]=useState(''),[reason,setReason]=useState<string>(HANDOFF_REASONS[0]),[events,setEvents]=useState<{events:TaskEvent[];people:TaskPerson[]}|string|null>(null);
 useEffect(()=>{setForm('');setValue('');setEvents(null);},[t.status,t.owner,t.updatedAt,shown]);
 const mine=t.owner===me.id,incoming=isIncoming(t,me.id),open=isOpen(t),closed=isClosed(t),canTick=mine&&open&&t.status!=='For Handoff',manager=manages(t,me,people),recurring=t.recurring!==null;
 const go=(action:string,extra:Record<string,unknown>={},said?:string)=>act({action,id:t.id,...extra},said).then(ok=>{if(ok)setForm('');return ok;});
 const finish=()=>void go('done',{},recurring||t.createdBy===me.id?'Done.':`Done. ${name(t.createdBy)} will check it.`);
 const ask=(f:typeof form,start='')=>{setForm(form===f?'':f);setValue(start);if(f==='handoff')setTo(handTo.length===1?handTo[0]:'');};
 const send=(e:FormEvent)=>{e.preventDefault();if(form==='block')void go('block',{note:value},'Marked as blocked.');if(form==='return')void go('return',{note:value},'Sent back.');if(form==='flag')void go('flag',{note:value},`Returned to ${name(t.completedBy||t.owner)}.`);if(form==='proof')void go('proof',{proof:value},value.trim()?'Proof saved.':'Proof removed.');if(form==='handoff')void go('handoff',{to,reason,notes:value},`Waiting for ${name(to)} to accept.`);};
 const history=()=>{if(events)setEvents(null);else source.events(t.id).then(setEvents,e=>setEvents((e as Error).message));};
 return <li className={`task-card ${looks(t)} ${shown?'shown':''}`}>
  <div className="task-line">{!incoming&&<button className={`task-tick ${open?'':'ticked'}`} disabled={!canTick||busy} aria-label={open?`Complete ${t.title}`:`${t.title} is ${t.status.toLowerCase()}`} onClick={finish}><Check size={14}/></button>}
   <button className="task-title" onClick={show} aria-expanded={shown}><strong>{t.title}</strong><small><i className={`priority ${t.priority.toLowerCase()}`}>{t.priority}</i>{t.status!=='New'&&<span>{t.status==='For Handoff'?incoming?`Handoff from ${name(t.owner)}`:`Handoff to ${name(t.nextOwner)}`:isToCheck(t)?'Done, to be checked':t.status}</span>}{t.deadline&&open&&<span className="task-due">{isOverdue(t)?'Was due':recurring?'':'Due'} {recurring&&isThisShift(t,shiftAt(Date.now()))?timeText(t.deadline):dueText(t.deadline)}</span>}{closed&&t.completedAt&&<span>{dueText(t.completedAt)}</span>}{!mine&&!incoming&&<span>{name(t.owner)}</span>}</small></button></div>
  {shown&&<div className="task-details">
   {t.details&&<p>{t.details}</p>}
   {t.note&&<p className="task-note"><CircleAlert size={14}/><span><strong>{t.status==='Blocked'?'In the way':'Sent back'}</strong>{t.note}</span></p>}
   {t.handoffNotes&&<p className="task-note"><span><strong>Handoff{t.handoffReason&&` · ${t.handoffReason}`}</strong>{t.handoffNotes}</span></p>}
   {t.proof&&<a href={t.proof} target="_blank" rel="noopener noreferrer">Open the proof <ExternalLink size={12}/></a>}
   <small className="task-meta">{taskCode(t)} · {recurring?'comes back every shift':t.createdBy===me.id?mine?'noted by yourself':'from you':`from ${name(t.createdBy)}`}{t.completedBy&&t.completedAt?` · finished by ${name(t.completedBy)} ${dueText(t.completedAt)}`:''} · <button onClick={history} aria-expanded={Boolean(events)}>{events?'Hide the history':'History'}</button></small>
   {typeof events==='string'?<p className="task-error">{events}</p>:events&&<ol className="task-events">{events.events.map((e,i)=><li key={i}><time>{dueText(e.at)}</time><span>{eventText(e,namer([...people,...events.people]))}{e.notes&&<q>{e.notes}</q>}</span></li>)}{!events.events.length&&<li>Nothing was noted down.</li>}</ol>}
   <div className="task-actions">
    {incoming&&<><button className="button primary small" disabled={busy} onClick={()=>void go('accept',{},'It is yours now.')}>Accept</button><button className="button small" disabled={busy} onClick={()=>void go('keep',{},'Left with its owner.')}>I can’t take it</button></>}
    {mine&&(t.status==='New'||t.status==='Acknowledged'||t.status==='Blocked')&&<button className="button primary small" disabled={busy} onClick={()=>void go('start')}>{t.status==='Blocked'?'Carry on':'Start'}</button>}
    {canTick&&<><button className={`button small ${t.status==='In Progress'?'primary':''}`} disabled={busy} onClick={finish}>Done</button>{t.status!=='Blocked'&&<button className="button small" onClick={()=>ask('block')}>Blocked</button>}<button className="button small" onClick={()=>ask('handoff')}>Hand off</button></>}
    {mine&&t.status==='For Handoff'&&<button className="button small" disabled={busy} onClick={()=>void go('keep',{},'You keep this task.')}>Keep it</button>}
    {mine&&!closed&&<button className="button small" onClick={()=>ask('proof',t.proof)}>{t.proof?'Change proof':'Add proof'}</button>}
    {(mine&&isToCheck(t)||mayUntick(t,me.id))&&<button className="button small" disabled={busy} onClick={()=>void go('start',{},'Back on your list.')}>Not done yet</button>}
    {manager&&isToCheck(t)&&<><button className="button primary small" disabled={busy} onClick={()=>void go('verify',{},'Checked and closed.')}>Verify</button><button className="button small" onClick={()=>ask('return')}>Send back</button></>}
    {manager&&!closed&&<><button className="button small" onClick={()=>ask('edit')}>Edit</button><button className="button small" onClick={()=>ask('cancel')}>Cancel task</button></>}
    {manager&&closed&&t.status!=='Cancelled'&&!mine&&<button className="button small" onClick={()=>ask('flag')}>Not finished? Return it</button>}
   </div>
   {form==='edit'&&<TaskForm board={board} task={t} busy={busy} label="Save" cancel={()=>setForm('')} save={async d=>{await go('edit',d,'Task changed.');}}/>}
   {form==='cancel'&&<div className="task-form"><p>Cancel this task? It leaves everyone’s board.</p><div className="task-actions"><button className="button primary small" disabled={busy} onClick={()=>void go('cancel',{},'Task cancelled.')}>Yes, cancel it</button><button className="button small" onClick={()=>setForm('')}>Keep the task</button></div></div>}
   {form==='handoff'&&!handTo.length?<div className="task-form"><p>There is nobody to hand this to: nobody else works the next shift or has your role.</p><div className="task-actions"><button className="button small" onClick={()=>setForm('')}>Close</button></div></div>
   :(form==='block'||form==='return'||form==='flag'||form==='proof'||form==='handoff')&&<form className="task-form" onSubmit={send}>
    {form==='handoff'&&<><label>Who takes over?<select required value={to} onChange={e=>setTo(e.target.value)}>{handTo.length>1&&<option value="">Choose someone</option>}{handTo.map(id=><option key={id} value={id}>{name(id)}</option>)}</select></label><label>Why?<select value={reason} onChange={e=>setReason(e.target.value)}>{HANDOFF_REASONS.map(r=><option key={r}>{r}</option>)}</select></label></>}
    {form==='proof'?<label>Link to the proof<input type="url" value={value} onChange={e=>setValue(e.target.value)} placeholder="https://…" maxLength={2048}/></label>:<label>{form==='block'?'What is in the way?':form==='return'?'What is still missing?':form==='flag'?'What was not done? This stays in the history for good.':'What is done, what is left, and the next step'}<textarea required rows={3} maxLength={2000} value={value} onChange={e=>setValue(e.target.value)}/></label>}
    <div className="task-actions"><button className="button primary small" disabled={busy}>{form==='handoff'?'Ask to take over':form==='return'?'Send back':form==='flag'?'Return the task':'Save'}</button><button type="button" className="button small" onClick={()=>setForm('')}>Never mind</button></div>
   </form>}
  </div>}
 </li>;
}
/** One line of a task's history. */
function eventText(e:TaskEvent,name:(id:string|null)=>string){
 const by=name(e.by),to=name(e.toOwner);
 switch(e.action){case 'create':return e.by==='system'?`Came with ${to}’s shift`:`${by} gave it to ${to}`;case 'start':return `${by} is working on it`;case 'block':return `${by} is blocked`;case 'handoff':return `${by} wants to hand it over`;case 'accept':return `${by} took it over`;case 'keep':return `It stays with ${to}`;case 'proof':return `${by} changed the proof`;case 'done':return `${by} finished it`;case 'verify':return `${by} checked it`;case 'return':return `${by} sent it back to ${to}`;case 'flag':return `${by} returned it to ${to}: it was not finished`;case 'cancel':return `${by} cancelled it`;case 'edit':return e.fromOwner&&e.fromOwner!==e.toOwner?`${by} changed it and gave it to ${to}`:`${by} changed it`;case 'cover':return `${to} took it over with the shift`;default:return `${by}: ${e.action}`;}
}
function CoverForm({who,name,busy,save,cancel}:{who:string[];name:(id:string|null)=>string;busy:boolean;save:(d:Record<string,unknown>)=>void;cancel:()=>void}){
 const[original,setOriginal]=useState(who.length===1?who[0]:''),[reason,setReason]=useState('');
 return <form className="task-form" onSubmit={e=>{e.preventDefault();save({original,reason});}}><label>Whose shift are you covering?<select required value={original} onChange={e=>setOriginal(e.target.value)}>{who.length>1&&<option value="">Choose someone</option>}{who.map(id=><option key={id} value={id}>{name(id)}</option>)}</select></label><label>Why?<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><p>Everything that is open for {original?name(original):'them'} moves to you, for the rest of this shift.</p><div className="task-actions"><button className="button primary small" disabled={busy}>Cover this shift</button><button type="button" className="button small" onClick={cancel}>Never mind</button></div></form>;
}
function TaskForm({board:{me,people,departments},task,busy,label,save,cancel}:{board:Pick<TaskBoard,'me'|'people'|'departments'>;task?:Task;busy:boolean;label:string;save:(d:Record<string,unknown>,/** For how many people. */many:number)=>Promise<void>;cancel:()=>void}){
 const[title,setTitle]=useState(task?.title||''),[details,setDetails]=useState(task?.details||''),[owner,setOwner]=useState(task?.owner||''),[priority,setPriority]=useState<string>(task?.priority||'Normal'),[deadline,setDeadline]=useState(fieldTime(task?.deadline||null));
 // Everyone below you in your own department, by role. A whole team can get a new task at once.
 const teams=teamsBelow(me,people),holder=task&&people.find(p=>p.id===task.owner),find=(id:string)=>people.find(p=>p.id===id)!,where=(id:string)=>departments.length>1?departments.find(d=>id.startsWith(`team:${d.id}:`))?.name:'';
 return <form className="task-form" onSubmit={e=>{e.preventDefault();void save({title,details,owner,priority,deadline:deadline?new Date(deadline).toISOString():null},teams.find(t=>t.id===owner)?.members.length??1);}}>
  <label>Task<input required autoFocus={!task&&matchMedia('(pointer:fine)').matches} maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="What needs doing?"/></label>
  <label>Details<textarea rows={task?3:2} maxLength={4000} value={details} onChange={e=>setDetails(e.target.value)}/></label>
  <label>For<select required value={owner} onChange={e=>setOwner(e.target.value)}><option value="">Choose someone</option>{holder&&holder.id!==me.id&&!mayGive(me,holder)&&<option value={holder.id}>{holder.name}</option>}{teams.map(t=><optgroup key={t.id} label={[t.title,where(t.id)].filter(Boolean).join(' · ')}>{!task&&t.members.length>1&&<option value={t.id}>{t.members.length===2?'Both of them':`All ${t.members.length} of them`}</option>}{t.members.map(id=><option key={id} value={id}>{find(id).name}</option>)}</optgroup>)}<option value={me.id}>Myself</option></select></label>
  <div className="task-pair"><label>Priority<select value={priority} onChange={e=>setPriority(e.target.value)}>{PRIORITIES.map(p=><option key={p}>{p}</option>)}</select></label><label>Deadline (optional)<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label></div>
  <div className="task-actions"><button className="button primary small" disabled={busy}>{label}</button><button type="button" className="button small" onClick={cancel}>Never mind</button></div>
 </form>;
}
