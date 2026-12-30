import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {CalendarClock,EllipsisVertical,FileInput,Pencil,Plus,Search,X} from 'lucide-react';
import {clock,CSV_HEAD,dayOf,DAYS,daysText,hasDays,hoursText,lengthOf,LONGEST_TEMPORARY,minutesOf,NO_DAYS,readCsv,stateOf,TIME_ZONE,type CsvRow,type Schedule,type ScheduleState} from '../shared/shifts';
import {whoIsIn,type Row,type ScheduleView,type SchedulePerson,type Standing} from '../shared/schedule-board';
import {Popup} from './Popup';
/** Without an action it only looks. */
export type ScheduleSource=(d:Record<string,unknown>)=>Promise<ScheduleView>;
type Change=(d:Record<string,unknown>,said:string)=>Promise<boolean>;
const Problem=({text}:{text:string})=>text?<p role="alert" className="inline-error">{text}</p>:null;
const dateText=(date:string,year=true)=>new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',...year?{year:'numeric'}:{},timeZone:'UTC'});
const at=(ms:number)=>new Date(ms).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:TIME_ZONE});
const Face=({p}:{p:SchedulePerson})=><span className={`admin-face ${p.here??'not-here'}`}>{p.name[0]}</span>;
/** Who is in and who is not, and the schedules it follows from. */
export function ScheduleWindow({source,changed,notice,close}:{source:ScheduleSource;/** Different whenever somebody comes, goes, or gets other hours. */changed:string;notice:(text:string)=>void;close:()=>void}){
 const[view,setView]=useState<ScheduleView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[page,setPage]=useState<'now'|'all'>('now'),[department,setDepartment]=useState(''),[now,setNow]=useState(Date.now);
 const load=useCallback(()=>source({}).then(v=>{setView(v);setNow(Date.now());setError('');},e=>setError((e as Error).message)),[source]);
 useEffect(()=>{const t=setTimeout(()=>void load(),view?600:0);return()=>clearTimeout(t);},[load,changed]);
 useEffect(()=>{const t=setInterval(()=>void load(),60000);return()=>clearInterval(t);},[load]);
 const change:Change=async(d,said)=>{if(busy)return false;setBusy(true);try{setView(await source(d));setNow(Date.now());setError('');notice(said);return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
 const people=view?.people.filter(p=>!department||p.department===department)??[],shown=view&&{...view,people};
 return <div className="admin-console schedule-window">
  <header className="admin-bar"><span className="admin-logo"><CalendarClock size={19}/></span><h2>Schedule</h2>{view&&view.departments.length>1?<select aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">All departments</option>{view.departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>:view&&<span className="admin-company">{view.departments[0]?.name}</span>}<nav aria-label="Schedule">{([['now','Who is in'],['all','Schedules']] as const).map(([id,name])=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>{setPage(id);setError('');}}>{name}</button>)}</nav><button className="admin-close" aria-label="Close" onClick={close}><X size={20}/></button></header>
  <div className="admin-page">{!shown?error?<Problem text={error}/>:<p className="muted">Loading…</p>:page==='now'?<><Problem text={error}/><Now view={shown} now={now}/></>:<Schedules view={shown} today={dayOf(now)} {...{error,busy,change}} clear={()=>setError('')}/>}</div>
 </div>;
}
const GROUPS:{of:Standing[];title:string;fact:string;look?:string;none:string}[]=[
 {of:['in'],title:'In the office',fact:'In now',none:'Nobody is in.'},
 {of:['missing'],title:'Should be in, but are not',fact:'Not in yet',look:'bad',none:'Everyone who should be in is in.'},
 {of:['later'],title:'Later today',fact:'Later today',none:'Nobody else comes in today.'},
 {of:['off','done','free'],title:'Not expected',fact:'Not expected',none:'Everyone works today.'},
];
function Now({view,now}:{view:ScheduleView;now:number}){
 const rows=whoIsIn(view,now),name=(id:string)=>view.people.find(p=>p.id===id)?.name??'a teammate',without=rows.filter(r=>r.standing==='none'),where=(id:string)=>view.departments.length>1?view.departments.find(d=>d.id===id)?.name:'';
 const hours=(r:Row)=>r.start!==undefined&&r.end!==undefined?`${at(r.start)} – ${at(r.end)}`:'';
 const says=(r:Row)=>[r.standing==='in'?r.extra?r.start!==undefined&&r.start>now?`early, starts ${at(r.start)}`:'outside their hours':hours(r)||(view.schedules.some(x=>x.person===r.person.id)?'no fixed hours':'no schedule yet'):r.standing==='missing'?`since ${at(r.start!)}, until ${at(r.end!)}`:r.standing==='later'?`${hours(r)}`:r.standing==='done'?`done at ${at(r.end!)}`:r.standing==='free'?'no fixed hours':'day off',r.instead?`for ${name(r.instead)}`:''].filter(Boolean).join(', ');
 const line=(r:Row)=><div className="admin-line" key={r.person.id}><span className="admin-who"><Face p={r.person}/><span><strong>{r.person.id===view.me.id?`${r.person.name} (you)`:r.person.name}</strong><small>{[r.person.title,where(r.person.department)].filter(Boolean).join(' · ')}</small></span></span><i>{r.standing==='in'&&r.person.here!=='available'?`${r.person.here} · `:''}{says(r)}</i></div>;
 return <><div className="admin-title"><div><h3>Who is in</h3><p>{new Date(now).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:TIME_ZONE})}, {at(now)} Manila time. In means: in this office right now.</p></div></div>
  <div className="task-facts four">{GROUPS.map(g=>{const n=rows.filter(r=>g.of.includes(r.standing)).length;return <div key={g.fact} className={n&&g.look||''}><b>{n}</b><span>{g.fact}</span></div>;})}</div>
  <div className="admin-columns">{[GROUPS.slice(0,1).concat(GROUPS.slice(2,3)),GROUPS.slice(1,2).concat(GROUPS.slice(3))].map((side,i)=><div key={i}>{side.map(g=>{const its=rows.filter(r=>g.of.includes(r.standing)).sort((a,b)=>(a.start??0)-(b.start??0)||a.person.name.localeCompare(b.person.name));return <section className={`admin-card ${its.length&&g.look||''}`} key={g.title}><h4>{g.title}{its.length>0&&<small> {its.length}</small>}</h4>{its.length?its.map(line):<p className="muted">{g.none}</p>}</section>;})}</div>)}</div>
  {without.length>0&&<section className="admin-card"><h4>No schedule yet<small> {without.length}</small></h4><p className="muted">{without.map(r=>r.person.name).join(', ')}</p></section>}
 </>;
}
const TABS:['all'|ScheduleState,string][]=[['all','All'],['active','Active'],['upcoming','Upcoming'],['paused','Paused']],STATES:Record<ScheduleState,string>={active:'Active',upcoming:'Upcoming',paused:'Paused',ended:'Ended'};
function Schedules({view,today,error,busy,change,clear}:{view:ScheduleView;today:string;error:string;busy:boolean;change:Change;clear:()=>void}){
 const[text,setText]=useState(''),[tab,setTab]=useState<'all'|ScheduleState>('all'),[form,setForm]=useState<Schedule|'new'|'file'|null>(null),[menu,setMenu]=useState(0),[sure,setSure]=useState(0);
 const who=new Map(view.people.map(p=>[p.id,p])),may=new Set(view.may.filter(id=>who.has(id))),order=['active','upcoming','paused','ended'];
 const found=view.schedules.filter(s=>who.has(s.person)&&who.get(s.person)!.name.toLowerCase().includes(text.trim().toLowerCase())),count=(t:typeof tab)=>t==='all'?found.length:found.filter(s=>stateOf(s,today)===t).length;
 const rows=found.filter(s=>tab==='all'||stateOf(s,today)===tab).sort((a,b)=>order.indexOf(stateOf(a,today))-order.indexOf(stateOf(b,today))||who.get(a.person)!.name.localeCompare(who.get(b.person)!.name)||Number(b.temporary)-Number(a.temporary)||a.id-b.id);
 const shut=()=>{setForm(null);clear();},open=(f:typeof form)=>{clear();setForm(f);};
 return <><div className="admin-title"><div><h3>Schedules</h3><p>Who is expected when. The recurring tasks of a shift go to whoever is on it.</p></div>{may.size>0&&<><button className="button" onClick={()=>open('file')}><FileInput size={16}/>Import CSV</button><button className="button primary" onClick={()=>open('new')}><Plus size={16}/>New schedule</button></>}</div>
  <Problem text={form?'':error}/>
  <div className="admin-tools"><label className="admin-search"><Search size={15}/><input type="search" aria-label="Find someone’s schedule" placeholder="Find someone’s schedule" value={text} onChange={e=>setText(e.target.value)}/></label></div>
  <div className="task-chips" role="group" aria-label="Show">{TABS.map(([id,label])=><button key={id} className={tab===id?'on':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label} <b>{count(id)}</b></button>)}</div>
  <section className="admin-card schedule-list">{rows.map(s=>{const p=who.get(s.person)!,state=stateOf(s,today);return <div className={`schedule-row ${state}`} key={s.id}>
   <div className="admin-line"><span className="admin-who"><Face p={p}/><span><strong>{p.name}{view.departments.length>1&&<em>{view.departments.find(d=>d.id===p.department)?.name}</em>}{s.temporary&&<em className="temporary">Temporary</em>}</strong><small>{p.title} · {daysText(s.days)}{hasDays(s)&&` · ${hoursText(s)}`}</small></span></span>
    <i><span><b className={`state ${state}`}>{STATES[state]}</b><small>{dateText(s.from)} → {s.until?dateText(s.until):'ongoing'}</small></span>{may.has(s.person)&&<><button className="button small" onClick={()=>open(s)}><Pencil size={13}/>Edit</button><button className="icon-button" aria-label={`More for ${p.name}`} aria-expanded={menu===s.id} onClick={()=>{setMenu(menu===s.id?0:s.id);setSure(0);}}><EllipsisVertical size={16}/></button></>}</i></div>
   {menu===s.id&&<div className="admin-sure">{sure===s.id?<>Remove this schedule for good? <button className="button small danger" disabled={busy} onClick={()=>void change({action:'remove',id:s.id},'Schedule removed.').then(()=>setMenu(0))}>Remove</button><button className="button small" onClick={()=>setSure(0)}>Keep</button></>:<>{state!=='ended'&&<button className="button small" disabled={busy} onClick={()=>void change({action:s.paused?'resume':'pause',id:s.id},s.paused?'It counts again.':'Paused. It does not count until you resume it.').then(ok=>{if(ok)setMenu(0);})}>{s.paused?'Resume':'Pause'}</button>}<button className="button small" onClick={()=>setSure(s.id)}>Remove…</button></>}</div>}
  </div>;})}{!rows.length&&<p className="muted">{view.schedules.length?'Nothing found.':'Nobody has a schedule yet.'}</p>}</section>
  {form==='file'?<FromFile people={view.people.filter(p=>may.has(p.id))} {...{error,busy}} close={shut} save={async rows=>{if(await change({action:'add',rows},`${rows.length} ${rows.length===1?'schedule':'schedules'} added.`))shut();}}/>
  :form&&<ScheduleForm schedule={form==='new'?null:form} people={view.people.filter(p=>may.has(p.id))} today={today} {...{error,busy}} close={shut} save={async d=>{if(await change(form==='new'?{action:'add',...d}:{action:'edit',id:form.id,...d},form==='new'?'Schedule created.':'Schedule saved.'))shut();}}/>}
 </>;
}
const field=(m:number)=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
function ScheduleForm({schedule:s,people,today,error,busy,save,close}:{schedule:Schedule|null;people:SchedulePerson[];today:string;error:string;busy:boolean;save:(d:Record<string,unknown>)=>Promise<void>;close:()=>void}){
 const works=!s||hasDays(s),[who,setWho]=useState<string[]>([]),[text,setText]=useState('');
 const[v,setV]=useState({from:s?.from??today,until:s?.until??'',start:field(works&&s?s.start:540),end:field(works&&s?s.end:1080),days:works&&s?s.days:'0111110',open:!works,temporary:s?.temporary??false}),set=(d:Partial<typeof v>)=>setV({...v,...d});
 const start=minutesOf(v.start),end=minutesOf(v.end),first=v.days.indexOf('1')<0?1:v.days.indexOf('1'),long=start!==null&&end!==null?lengthOf({start,end}):0;
 const found=people.filter(p=>!who.includes(p.id)&&`${p.name} ${p.title}`.toLowerCase().includes(text.trim().toLowerCase()));
 return <Popup title={s?`Edit schedule: ${people.find(p=>p.id===s.person)?.name}`:'New schedule'} about={s?undefined:'The same days and hours for everyone you choose.'} close={close}><form className="admin-form schedule-form" onSubmit={(e:FormEvent)=>{e.preventDefault();void save({...s?{}:{people:who},from:v.from,until:v.until||null,start:v.start,end:v.end,days:v.open?NO_DAYS:v.days,open:v.open,temporary:v.temporary});}}>
  {!s&&<><label>Who<input type="search" placeholder="Find by name or role" value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(found.length===1){setWho([...who,found[0].id]);setText('');}}}}/></label>
   {who.length>0&&<div className="people-chosen">{who.map(id=><button type="button" key={id} aria-label={`Leave out ${people.find(p=>p.id===id)?.name}`} onClick={()=>setWho(who.filter(x=>x!==id))}>{people.find(p=>p.id===id)?.name}<X size={12}/></button>)}</div>}
   <div className="people-found">{found.map(p=><button type="button" key={p.id} onClick={()=>{setWho([...who,p.id]);setText('');}}><Plus size={13}/><span>{p.name}</span><small>{p.title}</small></button>)}{!found.length&&<p className="muted">{text?'Nobody found.':'Everyone is chosen.'}</p>}</div></>}
  <div className="form-grid"><label>From<input type="date" required value={v.from} onChange={e=>set({from:e.target.value})}/></label><label>Until{v.temporary?'':' (optional)'}<input type="date" required={v.temporary} min={v.from} value={v.until} onChange={e=>set({until:e.target.value})}/></label>
  {!v.open&&<><label>Hours from, Manila<input type="time" required value={v.start} onChange={e=>set({start:e.target.value})}/></label><label>To<input type="time" required value={v.end} onChange={e=>set({end:e.target.value})}/></label></>}</div>
  {!v.open&&start!==null&&end!==null&&<p className="form-says">Starts {DAYS[first]} {clock(start)}, ends {DAYS[(first+(end<=start?1:0))%7]} {clock(end)}: {Math.floor(long/60)} hours{long%60?` ${long%60} minutes`:''}.</p>}
  {!v.open&&<fieldset className="day-picks"><legend>Working days</legend><div>{DAYS.map((d,i)=><button type="button" key={d} aria-pressed={v.days[i]==='1'} onClick={()=>set({days:[...v.days].map((x,j)=>j===i?x==='1'?'0':'1':x).join('')})}>{d}</button>)}</div><small>The other days are days off.</small></fieldset>}
  <label className="permission"><input type="checkbox" checked={v.open} onChange={e=>set({open:e.target.checked})}/><span><b>No fixed days</b><small>No hours to keep: you only see whether they are in.</small></span></label>
  <label className="permission"><input type="checkbox" checked={v.temporary} onChange={e=>set({temporary:e.target.checked})}/><span><b>Temporary</b><small>Goes before their other schedules for these dates, for example Sun–Thu next week instead of Mon–Fri. After that the usual one counts again. Needs a last day, at most {LONGEST_TEMPORARY} days in all.</small></span></label>
  <Problem text={error}/><div className="admin-buttons"><button className="button primary" disabled={busy||!s&&!who.length||!v.open&&v.days===NO_DAYS}>{s?'Save changes':'Create schedule'}</button><button type="button" className="button" onClick={close}>Cancel</button></div></form></Popup>;
}
function FromFile({people,error,busy,save,close}:{people:SchedulePerson[];error:string;busy:boolean;save:(rows:CsvRow[])=>Promise<void>;close:()=>void}){
 const[rows,setRows]=useState<CsvRow[]>([]),[wrong,setWrong]=useState('');
 async function choose(f?:File){setWrong('');setRows([]);try{if(f){const r=readCsv(await f.text(),people);if(!r.length)throw new Error('There is nobody in this file.');setRows(r);}}catch(e){setWrong((e as Error).message);}}
 return <Popup title="Import CSV" about="One line per person. All of it comes in, or nothing." close={close}><div className="admin-form"><label>The file<input type="file" accept=".csv,text/csv" onChange={e=>void choose(e.target.files?.[0])}/></label>
  <p className="form-says">The first line has to be <code>{CSV_HEAD}</code>. After that, for example <code>{people[0]?.name??'Ana'},{dayOf(Date.now())},,9:00 AM,6:00 PM,Mon-Fri,no</code></p>
  {rows.length>0&&<div className="csv-rows">{rows.map((r,i)=><p key={i}><strong>{people.find(p=>p.id===r.people[0])?.name}</strong> {daysText(r.days)}{!r.open&&`, ${clock(minutesOf(r.start)!)} – ${clock(minutesOf(r.end)!)}`}, {dateText(r.from)} → {r.until?dateText(r.until):'ongoing'}{r.temporary?', temporary':''}</p>)}</div>}
  <Problem text={wrong||error}/><div className="admin-buttons"><button className="button primary" disabled={busy||!rows.length} onClick={()=>void save(rows)}>{rows.length?`Add ${rows.length}`:'Add'}</button><button className="button" onClick={close}>Cancel</button></div></div></Popup>;
}
