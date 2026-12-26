import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,ChevronDown,CircleAlert,ClipboardList,ExternalLink,LoaderCircle,Plus,RotateCw} from 'lucide-react';
import {HANDOFF_REASONS,PRIORITIES,isClosed,isDoneToday,isDueToday,isIncoming,isOpen,isOverdue,sortTasks,taskCode,taskCounts,type Task,type TaskBoard} from '../shared/tasks';
/** Where the board comes from: the office server, or made-up tasks in the local preview. */
export type TaskSource={load:()=>Promise<TaskBoard>;act:(d:Record<string,unknown>)=>Promise<TaskBoard>};
type Filter='open'|'today'|'overdue'|'blocked'|'handoff'|'verify'|'done';
const FILTERS:Record<Filter,{label:string;of:(t:Task)=>boolean}>={open:{label:'Open',of:isOpen},today:{label:'Due today',of:t=>isDueToday(t)},overdue:{label:'Overdue',of:t=>isOverdue(t)},blocked:{label:'Blocked',of:t=>t.status==='Blocked'},handoff:{label:'Handoff',of:t=>t.status==='For Handoff'},verify:{label:'To check',of:t=>t.status==='Done'},done:{label:'Done today',of:t=>isDoneToday(t)}};
const day=(d:Date)=>d.toDateString();
/** "today 5:00 PM", "tomorrow 9:00 AM", "Oct 31, 9:00 AM". */
function dueText(iso:string){const d=new Date(iso),now=new Date(),time=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});if(day(d)===day(now))return `today ${time}`;for(const [n,word] of [[1,'tomorrow'],[-1,'yesterday']] as const){const other=new Date(now);other.setDate(now.getDate()+n);if(day(d)===day(other))return `${word} ${time}`;}return `${d.toLocaleDateString([],{month:'short',day:'numeric'})}, ${time}`;}
/** A date for a datetime-local field, in this computer's own time. */
function fieldTime(iso:string|null){if(!iso)return '';const d=new Date(iso);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
const looks=(t:Task)=>isOverdue(t)?'overdue':t.status==='Blocked'?'blocked':t.status==='For Handoff'?'handoff':t.status==='Done'||t.status==='Verified'?'done':t.status==='Cancelled'?'cancelled':'';
const remembered=()=>{try{return localStorage.getItem('ooooffice.tasks-open')==='true';}catch{return false;}};
export function TaskPanel({source,changed,notice}:{source:TaskSource;/** Goes up when the server says the board changed. */changed:number;notice:(text:string)=>void}){
 const[open,setOpen]=useState(remembered),[board,setBoard]=useState<TaskBoard|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState<Filter>('open'),[person,setPerson]=useState(''),[shown,setShown]=useState(0),[adding,setAdding]=useState(false);
 const [,tick]=useState(0),request=useRef(0);
 const load=useCallback(async()=>{const mine=++request.current;try{const b=await source.load();if(mine===request.current){setBoard(b);setError('');}}catch(e){if(mine===request.current)setError((e as Error).message);}},[source]);
 useEffect(()=>{void load();},[load,changed]);
 useEffect(()=>{const back=()=>{if(document.visibilityState==='visible')void load();};document.addEventListener('visibilitychange',back);const t=setInterval(()=>tick(n=>n+1),60000);return()=>{document.removeEventListener('visibilitychange',back);clearInterval(t);};},[load]);
 function toggle(){setOpen(!open);if(!open)void load();try{localStorage.setItem('ooooffice.tasks-open',String(!open));}catch{/* It just starts closed next time. */}}
 async function act(d:Record<string,unknown>,said?:string){if(busy)return false;setBusy(true);const mine=++request.current;try{const b=await source.act(d);if(mine===request.current)setBoard(b);setError('');if(said)notice(said);return true;}catch(e){setError((e as Error).message);void source.load().then(setBoard).catch(()=>{});return false;}finally{setBusy(false);}}
 const all=board?.tasks||[],me=board?.me||'',mine=all.filter(t=>t.owner===me||isIncoming(t,me)),manager=Boolean(board?.manager);
 const scope=manager?person?all.filter(t=>t.owner===person||isIncoming(t,person)):all:all,counts=taskCounts(scope),incoming=all.filter(t=>isIncoming(t,me));
 const list=sortTasks(scope.filter(FILTERS[filter].of)),name=(id:string|null)=>board?.people.find(p=>p.id===id)?.name||'A former teammate',manages=manager&&board?.people.find(p=>p.id===me);
 // On the closed bar: what waits for you. For a manager that is what needs checking, blockers and their own tasks.
 const waiting=manager?new Set([...mine.filter(isOpen),...all.filter(t=>t.status==='Done'||t.status==='Blocked'||isOverdue(t))]).size:mine.filter(isOpen).length,late=(manager?all:mine).some(t=>isOverdue(t));
 const chips=(['open','today','overdue','blocked','handoff','verify','done'] as Filter[]).filter(f=>f==='open'||f===filter||counts[f]>0);
 return <section className={`task-panel ${open?'open':''}`} aria-label="Task dashboard">
  <button className="task-heading" onClick={toggle} aria-expanded={open}><ClipboardList size={16}/><span>Task dashboard</span>{waiting>0&&<b className={late?'late':''} aria-label={`${waiting} waiting${late?', some overdue':''}`}>{waiting}</b>}<ChevronDown size={15} className="task-chevron"/></button>
  {open&&<div className="task-body">
   {!board&&!error&&<p className="task-empty"><LoaderCircle size={16} className="spin"/> Loading your tasks…</p>}
   {error&&<p className="task-error" role="alert">{error} <button onClick={()=>void load()}><RotateCw size={12}/> Reload</button></p>}
   {board&&<>
    {manages&&<div className="task-tools"><label><span className="sr-only">Whose tasks</span><select value={person} onChange={e=>setPerson(e.target.value)}><option value="">Everyone</option>{board.people.map(p=>{const c=taskCounts(all.filter(t=>t.owner===p.id));return <option key={p.id} value={p.id}>{p.name} · {c.open} open{c.overdue?`, ${c.overdue} overdue`:''}{c.blocked?`, ${c.blocked} blocked`:''}</option>;})}</select></label><button className="button primary small" onClick={()=>{setAdding(!adding);setShown(0);}} aria-expanded={adding}><Plus size={14}/>New</button></div>}
    {adding&&<TaskForm people={board.people} busy={busy} label="Give this task" cancel={()=>setAdding(false)} save={async d=>{if(await act({action:'create',...d},'Task handed out.')){setAdding(false);setFilter('open');}}}/>}
    <div className="task-chips" role="group" aria-label="Show">{chips.map(f=><button key={f} className={`${f} ${filter===f?'on':''}`} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{FILTERS[f].label} <b>{counts[f]}</b></button>)}</div>
    {!manager&&filter!=='handoff'&&incoming.length>0&&<><h3>Handed to you</h3><ul>{incoming.map(t=><TaskCard key={t.id} {...{t,me,manager,name,busy,act,people:board.people}} shown={shown===t.id} show={()=>setShown(shown===t.id?0:t.id)}/>)}</ul><h3>Your tasks</h3></>}
    <ul>{list.filter(t=>manager||filter==='handoff'||!isIncoming(t,me)).map(t=><TaskCard key={t.id} {...{t,me,manager,name,busy,act,people:board.people}} shown={shown===t.id} show={()=>setShown(shown===t.id?0:t.id)}/>)}</ul>
    {!list.length&&<p className="task-empty">{filter==='open'?manager?'No open tasks. Press New to hand one out.':'Nothing on your list. Enjoy the quiet.':'Nothing here right now.'}</p>}
   </>}
  </div>}
 </section>;
}
type CardProps={t:Task;me:string;manager:boolean;name:(id:string|null)=>string;busy:boolean;people:TaskBoard['people'];act:(d:Record<string,unknown>,said?:string)=>Promise<boolean>;shown:boolean;show:()=>void};
function TaskCard({t,me,manager,name,busy,people,act,shown,show}:CardProps){
 const[form,setForm]=useState<''|'block'|'handoff'|'proof'|'return'|'edit'|'cancel'>(''),[value,setValue]=useState(''),[to,setTo]=useState(''),[reason,setReason]=useState<string>(HANDOFF_REASONS[0]);
 useEffect(()=>{setForm('');setValue('');},[t.status,t.owner,shown]);
 const mine=t.owner===me,incoming=isIncoming(t,me),open=isOpen(t),canTick=mine&&open&&t.status!=='For Handoff';
 const go=(action:string,extra:Record<string,unknown>={},said?:string)=>act({action,id:t.id,...extra},said).then(ok=>{if(ok)setForm('');return ok;});
 const ask=(f:typeof form,start='')=>{setForm(form===f?'':f);setValue(start);};
 const send=(e:FormEvent)=>{e.preventDefault();if(form==='block')void go('block',{note:value},'Marked as blocked.');if(form==='return')void go('return',{note:value},'Sent back.');if(form==='proof')void go('proof',{proof:value},value.trim()?'Proof saved.':'Proof removed.');if(form==='handoff')void go('handoff',{to,reason,notes:value},`Waiting for ${name(to)} to accept.`);};
 return <li className={`task-card ${looks(t)} ${shown?'shown':''}`}>
  <div className="task-line">{!incoming&&<button className={`task-tick ${open?'':'ticked'}`} disabled={!canTick||busy} aria-label={open?`Complete ${t.title}`:`${t.title} is ${t.status.toLowerCase()}`} onClick={()=>void go('done',{},manager?'Done.':'Done. Your manager will check it.')}><Check size={14}/></button>}
   <button className="task-title" onClick={show} aria-expanded={shown}><strong>{t.title}</strong><small><i className={`priority ${t.priority.toLowerCase()}`}>{t.priority}</i>{t.status!=='New'&&<span>{t.status==='For Handoff'?incoming?`Handoff from ${name(t.owner)}`:`Handoff to ${name(t.nextOwner)}`:t.status==='Done'?'Done, to be checked':t.status}</span>}{t.deadline&&open&&<span className="task-due">{isOverdue(t)?'Was due':'Due'} {dueText(t.deadline)}</span>}{(manager||!mine)&&!incoming&&<span>{name(t.owner)}</span>}</small></button></div>
  {shown&&<div className="task-details">
   {t.details&&<p>{t.details}</p>}
   {t.note&&<p className="task-note"><CircleAlert size={14}/><span><strong>{t.status==='Blocked'?'In the way':'Sent back'}</strong>{t.note}</span></p>}
   {t.handoffNotes&&<p className="task-note"><span><strong>Handoff · {t.handoffReason}</strong>{t.handoffNotes}</span></p>}
   {t.proof&&<a href={t.proof} target="_blank" rel="noopener noreferrer">Open the proof <ExternalLink size={12}/></a>}
   <small className="task-meta">{taskCode(t)} · from {name(t.createdBy)}{t.completedBy&&t.completedAt?` · finished by ${name(t.completedBy)} ${dueText(t.completedAt)}`:''}</small>
   {!isClosed(t)&&<div className="task-actions">
    {incoming&&<><button className="button primary small" disabled={busy} onClick={()=>void go('accept',{},'It is yours now.')}>Accept</button><button className="button small" disabled={busy} onClick={()=>void go('keep',{},'Left with its owner.')}>I can’t take it</button></>}
    {mine&&(t.status==='New'||t.status==='Acknowledged'||t.status==='Blocked')&&<button className="button primary small" disabled={busy} onClick={()=>void go('start')}>{t.status==='Blocked'?'Carry on':'Start'}</button>}
    {canTick&&<><button className={`button small ${t.status==='In Progress'?'primary':''}`} disabled={busy} onClick={()=>void go('done',{},manager?'Done.':'Done. Your manager will check it.')}>Done</button>{t.status!=='Blocked'&&<button className="button small" onClick={()=>ask('block')}>Blocked</button>}<button className="button small" onClick={()=>ask('handoff')}>Hand off</button></>}
    {mine&&t.status==='For Handoff'&&<button className="button small" disabled={busy} onClick={()=>void go('keep',{},'You keep this task.')}>Keep it</button>}
    {mine&&<button className="button small" onClick={()=>ask('proof',t.proof)}>{t.proof?'Change proof':'Add proof'}</button>}
    {mine&&t.status==='Done'&&<button className="button small" disabled={busy} onClick={()=>void go('start',{},'Back on your list.')}>Not done yet</button>}
    {manager&&t.status==='Done'&&<><button className="button primary small" disabled={busy} onClick={()=>void go('verify',{},'Checked and closed.')}>Verify</button><button className="button small" onClick={()=>ask('return')}>Send back</button></>}
    {manager&&<><button className="button small" onClick={()=>ask('edit')}>Edit</button><button className="button small" onClick={()=>ask('cancel')}>Cancel task</button></>}
   </div>}
   {form==='edit'&&<TaskForm people={people} task={t} busy={busy} label="Save" cancel={()=>setForm('')} save={async d=>{await go('edit',d,'Task changed.');}}/>}
   {form==='cancel'&&<div className="task-form"><p>Cancel this task? It leaves everyone’s board.</p><div className="task-actions"><button className="button primary small" disabled={busy} onClick={()=>void go('cancel',{},'Task cancelled.')}>Yes, cancel it</button><button className="button small" onClick={()=>setForm('')}>Keep the task</button></div></div>}
   {(form==='block'||form==='return'||form==='proof'||form==='handoff')&&<form className="task-form" onSubmit={send}>
    {form==='handoff'&&<><label>Who takes over?<select required value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose someone</option>{people.filter(p=>p.id!==me).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Why?<select value={reason} onChange={e=>setReason(e.target.value)}>{HANDOFF_REASONS.map(r=><option key={r}>{r}</option>)}</select></label></>}
    {form==='proof'?<label>Link to the proof<input type="url" value={value} onChange={e=>setValue(e.target.value)} placeholder="https://…" maxLength={2048}/></label>:<label>{form==='block'?'What is in the way?':form==='return'?'What is still missing?':'What is done, what is left, and the next step'}<textarea required rows={3} maxLength={2000} value={value} onChange={e=>setValue(e.target.value)}/></label>}
    <div className="task-actions"><button className="button primary small" disabled={busy}>{form==='handoff'?'Ask to take over':form==='return'?'Send back':'Save'}</button><button type="button" className="button small" onClick={()=>setForm('')}>Never mind</button></div>
   </form>}
  </div>}
 </li>;
}
function TaskForm({people,task,busy,label,save,cancel}:{people:TaskBoard['people'];task?:Task;busy:boolean;label:string;save:(d:Record<string,unknown>)=>Promise<void>;cancel:()=>void}){
 const[title,setTitle]=useState(task?.title||''),[details,setDetails]=useState(task?.details||''),[owner,setOwner]=useState(task?.owner||''),[priority,setPriority]=useState<string>(task?.priority||'Normal'),[deadline,setDeadline]=useState(fieldTime(task?.deadline||null));
 return <form className="task-form" onSubmit={e=>{e.preventDefault();void save({title,details,owner,priority,deadline:deadline?new Date(deadline).toISOString():null});}}>
  <label>Task<input required maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="What needs doing?"/></label>
  <label>Details<textarea rows={3} maxLength={4000} value={details} onChange={e=>setDetails(e.target.value)}/></label>
  <div className="task-pair"><label>For<select required value={owner} onChange={e=>setOwner(e.target.value)}><option value="">Choose someone</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Priority<select value={priority} onChange={e=>setPriority(e.target.value)}>{PRIORITIES.map(p=><option key={p}>{p}</option>)}</select></label></div>
  <label>Deadline (optional)<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
  <div className="task-actions"><button className="button primary small" disabled={busy}>{label}</button><button type="button" className="button small" onClick={cancel}>Never mind</button></div>
 </form>;
}
