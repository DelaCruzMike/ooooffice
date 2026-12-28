import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Building2,Check,Copy,LayoutDashboard,Link2,Lock,Pencil,Plus,Search,ShieldCheck,Trash2,UserPlus,Users,Wifi,X} from 'lucide-react';
import {BUILT_IN,departmentNamed,domain,floorsToGive,isLeader,LEADERS,leadersOf,mayChange,mayEditRole,mayModerate,OFFICE_FLOORS,PERMISSIONS,roleName,rolesOf,rolesToGive,type Access,type CustomRole,type Department,type Leader,type Member,type Permission,type Structure} from '../shared/company';
import {floorConfig,type FloorId} from '../shared/building';
import type {Player,WorkLink} from '../shared/world';
import './admin.css';
/** What the console shows; the server sends only the people this administrator is responsible for. */
export type CompanyView={company:{id:string;name:string};structure:Structure;version:number;me:Access;people:Member[]};
export type CompanySource={load:()=>Promise<CompanyView>;person:(d:Record<string,unknown>)=>Promise<CompanyView>;save:(d:{structure:Structure;version:number})=>Promise<CompanyView>};
export type OfficeSource={moderate:(id:string,action:'mute'|'remove')=>Promise<unknown>;links:(links:WorkLink[])=>Promise<unknown>};
type Page='overview'|'members'|'departments'|'office'|'links';
/** The window that is open on top of the console. */
type Open={kind:'person';person:Member|null}|{kind:'role';role:CustomRole|null;department:Department}|{kind:'leader';role:Leader}|{kind:'department';department:Department|null};
const newId=()=>crypto.randomUUID().slice(0,8),floorName=(f:FloorId)=>`${f} · ${floorConfig(f).name}`,people=(n:number)=>n===1?'1 person':`${n} people`,siteHome=()=>new URL(import.meta.env.BASE_URL,location.href).href.split(/[?#]/)[0];
const reachOf=(s:Structure,a:Access)=>a.wide?'the whole company':domain(s,a).map(d=>d.name).join(' and ')||'no department yet';
const isWaiting=(p:Member)=>!p.approved&&Boolean(p.requested);

/** A window of its own on top of the console. Escape and Tab stay inside it. */
function Popup({title,about,close,children}:{title:string;about?:ReactNode;close:()=>void;children:ReactNode}){
 const box=useRef<HTMLElement>(null),leave=useRef(close);leave.current=close;
 useEffect(()=>{
  const before=document.activeElement as HTMLElement|null,items=()=>[...box.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)')??[]].filter(e=>e.offsetParent!==null);
  (items().find(e=>!e.classList.contains('modal-close'))??items()[0])?.focus({preventScroll:true});
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave.current();}if(e.key==='Tab'){e.stopImmediatePropagation();const a=items(),last=a[a.length-1];if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();a[0]?.focus();}}};
  document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('keydown',key,true);if(before?.isConnected)before.focus({preventScroll:true});};
 },[]);
 return createPortal(<div className="admin-popup-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}><section ref={box} className="admin-popup" role="dialog" aria-modal="true" aria-label={title}><header><div><h3>{title}</h3>{about&&<p>{about}</p>}</div><button className="modal-close icon-button" aria-label="Close this window" onClick={close}><X size={18}/></button></header>{children}</section></div>,document.body);
}
const Problem=({text}:{text:string})=>text?<p role="alert" className="inline-error">{text}</p>:null;
const Permissions=({can,offer,change,locked}:{can:readonly Permission[];offer:readonly Permission[];change?:(can:Permission[])=>void;/** Permissions this administrator does not have, so cannot give. */locked?:readonly Permission[]})=><div className="permission-groups">{[...new Set(PERMISSIONS.map(p=>p.group))].map(group=>{const items=PERMISSIONS.filter(p=>p.group===group&&offer.includes(p.id));return items.length>0&&<fieldset key={group} disabled={!change}><legend>{group}</legend>{items.map(p=><label key={p.id} className="permission"><input type="checkbox" checked={can.includes(p.id)} disabled={locked?.includes(p.id)} onChange={e=>change?.(e.target.checked?[...can,p.id]:can.filter(x=>x!==p.id))}/><span><b>{p.name}</b><small>{p.about}</small></span></label>)}</fieldset>;})}</div>;
const Summary=({can}:{can:readonly Permission[]})=><ul className="permission-list">{can.length?PERMISSIONS.filter(p=>can.includes(p.id)).map(p=><li key={p.id}><Check size={13}/>{p.name}</li>):<li className="none">No extra permissions</li>}</ul>;
/** Checkboxes for floors. `fixed` floors come with the role. */
const Floors=({title,hint,picked,fixed=[],reach=OFFICE_FLOORS,change}:{title:string;hint?:string;picked:readonly FloorId[];fixed?:readonly FloorId[];reach?:readonly FloorId[];change:(f:FloorId[])=>void})=><fieldset className="floor-choice"><legend>{title}</legend>{hint&&<small>{hint}</small>}{OFFICE_FLOORS.map(f=>{const by=fixed.includes(f);return <label key={f} className={by||reach.includes(f)?'':'far'}><input type="checkbox" checked={by||picked.includes(f)} disabled={by||!reach.includes(f)} onChange={e=>change(e.target.checked?[...picked,f]:picked.filter(x=>x!==f))}/>{floorName(f)}</label>;})}</fieldset>;

export function AdminConsole({source,office,players,myId,links,notice,close}:{source:CompanySource;office:OfficeSource;players:Player[];myId:string;links:WorkLink[];notice:(s:string)=>void;close:()=>void}){
 const[view,setView]=useState<CompanyView|null>(null),[page,setPage]=useState<Page>('overview'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[open,setOpen]=useState<Open|null>(null);
 useEffect(()=>{let here=true;source.load().then(v=>{if(here)setView(v);}).catch(e=>{if(here)setError((e as Error).message);});return()=>{here=false;};},[source]);
 const run=async(work:()=>Promise<CompanyView|unknown>,done:string)=>{setBusy(true);setError('');try{const v=await work();if(v&&typeof v==='object'&&'structure' in v)setView(v as CompanyView);if(done)notice(done);return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
 const show=(o:Open|null)=>{setError('');setOpen(o);},go=(p:Page)=>{setError('');setPage(p);};
 const can=(p:Permission)=>Boolean(view?.me.can.includes(p)),waiting=view?.people.filter(isWaiting).length??0;
 const pages:[Page,string,ReactNode,boolean][]=[['overview','Overview',<LayoutDashboard size={16}/>,true],['members','Members',<Users size={16}/>,true],['departments','Departments & roles',<Building2 size={16}/>,true],['office','In the office',<Wifi size={16}/>,can('moderate')],['links','Work links',<Link2 size={16}/>,can('links')]];
 const save=(change:(s:Structure)=>void,done:string)=>run(()=>{const structure=structuredClone(view!.structure);change(structure);return source.save({structure,version:view!.version});},done).then(ok=>{if(ok)setOpen(null);});
 return <div className="admin-console">
  <header className="admin-bar"><span className="admin-logo"><ShieldCheck size={19}/></span><h2>Admin Console</h2>{view&&<span className="admin-company">{view.company.name}</span>}<nav aria-label="Admin console">{view&&pages.filter(p=>p[3]).map(([id,name,icon])=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>go(id)}>{icon}<span>{name}</span>{id==='members'&&waiting>0&&<b aria-label={`${waiting} waiting`}>{waiting}</b>}</button>)}</nav><button className="admin-close" aria-label="Close the admin console" onClick={close}><X size={20}/></button></header>
  <div className="admin-page">{!view?error?<Problem text={error}/>:<p className="muted">Loading…</p>:<>
   {!open&&<Problem text={error}/>}
   {page==='overview'&&<Overview view={view} players={players} open={show} go={go}/>}
   {page==='members'&&<Members view={view} open={show}/>}
   {page==='departments'&&<Departments view={view} open={show}/>}
   {page==='office'&&<InTheOffice s={view.structure} me={view.me} players={players.filter(p=>p.id!==myId)} busy={busy} act={(p,action)=>void run(()=>office.moderate(p.id,action),action==='mute'?`${p.name} is muted.`:`${p.name} was removed.`)}/>}
   {page==='links'&&<Links links={links} busy={busy} save={l=>void run(()=>office.links(l),'Work links saved.')}/>}
   {open?.kind==='person'&&<PersonPopup view={view} person={open.person} busy={busy} error={error} close={()=>show(null)} save={(d,done)=>run(()=>source.person(d),done)}/>}
   {open?.kind==='role'&&<RolePopup view={view} role={open.role} department={open.department} busy={busy} error={error} close={()=>show(null)} save={save}/>}
   {open?.kind==='leader'&&<LeaderPopup view={view} role={open.role} busy={busy} error={error} close={()=>show(null)} save={save}/>}
   {open?.kind==='department'&&<DepartmentPopup view={view} department={open.department} busy={busy} error={error} close={()=>show(null)} save={save}/>}
  </>}</div>
 </div>;
}
type Shared={view:CompanyView;open:(o:Open)=>void};
type PopupProps={view:CompanyView;busy:boolean;error:string;close:()=>void};
type Save=(change:(s:Structure)=>void,done:string)=>Promise<unknown>;
const inDepartment=(view:CompanyView,d:Department)=>view.people.filter(p=>p.approved&&p.role!=='owner'&&p.department===d.name).length;

function Overview({view,players,open,go}:Shared&{players:Player[];go:(p:Page)=>void}){
 const{structure:s,me}=view,inside=view.people.filter(p=>p.approved),waiting=view.people.filter(isWaiting),mine=domain(s,me);
 return <><div className="admin-title"><div><h3>Overview</h3><p>You are {me.role==='owner'?'an owner':`the ${me.title.toLowerCase()}`}, responsible for {reachOf(s,me)}.</p></div></div>
  {me.can.includes('approve')&&<section className="admin-card admin-invite"><span className="admin-badge"><UserPlus size={22}/></span><div><strong>Invite a teammate</strong><p>Give their Google email address a department, a role and the floors they need.</p></div><button className="button primary" onClick={()=>open({kind:'person',person:null})}>Invite</button></section>}
  <div className="admin-columns">
   <section className="admin-card"><h4>Departments</h4>{mine.map(d=><button key={d.id} className="admin-line" onClick={()=>go('departments')}><span><strong>{d.name}</strong><small>Floor {d.floor}</small></span><b>{inDepartment(view,d)}</b></button>)}</section>
   <div><section className="admin-card"><h4>People</h4><button className="admin-line" onClick={()=>go('members')}><strong>Members</strong><b>{inside.length}</b></button><button className="admin-line" onClick={()=>go('members')}><strong>Administrators</strong><b>{inside.filter(p=>p.role==='owner'||isLeader(p.role)).length}</b></button><div className="admin-line"><strong>On your floor right now</strong><b>{players.length}</b></div></section>
   {waiting.length>0&&<section className="admin-card"><h4>Waiting to be let in</h4>{waiting.slice(0,6).map(p=><div key={p.email} className="admin-line"><span><strong>{p.name||p.email}</strong>{p.name&&<small>{p.email}</small>}</span>{mayChange(s,me,p)&&<button className="button small" onClick={()=>open({kind:'person',person:p})}>Let in</button>}</div>)}</section>}</div>
  </div></>;
}

type Column='name'|'department'|'role';
function Members({view,open}:Shared){
 const{structure:s,me,people:list}=view,[find,setFind]=useState(''),[only,setOnly]=useState(''),[by,setBy]=useState<Column>('department'),mine=domain(s,me);
 const shown=useMemo(()=>{
  const q=find.trim().toLowerCase(),place=(p:Member)=>p.role==='owner'?-1:(i=>i<0?99:i)(s.departments.findIndex(d=>d.name===p.department)),rank=(p:Member)=>p.role==='owner'?0:isLeader(p.role)?1:p.role==='member'?3:2,name=(p:Member)=>p.name||p.email;
  const order=(a:Member,b:Member)=>Number(isWaiting(b))-Number(isWaiting(a))||(by==='department'?place(a)-place(b)||rank(a)-rank(b):by==='role'?rank(a)-rank(b)||roleName(s,a.role).localeCompare(roleName(s,b.role)):0)||name(a).localeCompare(name(b));
  return list.filter(p=>(!only||p.department===only)&&(!q||[p.name,p.email,p.department,roleName(s,p.role)].some(t=>t?.toLowerCase().includes(q)))).sort(order);
 },[s,list,find,only,by]);
 const head=(id:Column,text:string)=><th scope="col" aria-sort={by===id?'ascending':undefined}><button onClick={()=>setBy(id)}>{text}{by===id&&<i aria-hidden="true">↓</i>}</button></th>;
 return <><div className="admin-title"><div><h3>Members</h3><p>{people(list.filter(p=>p.approved).length)} with access{list.some(isWaiting)?`, ${list.filter(isWaiting).length} waiting to be let in`:''}.</p></div>{me.can.includes('approve')&&<button className="button primary" onClick={()=>open({kind:'person',person:null})}><UserPlus size={16}/>Invite a teammate</button>}</div>
  <div className="admin-tools"><label className="admin-search"><Search size={15}/><input type="search" aria-label="Find a member" placeholder="Find a name, email or role" value={find} onChange={e=>setFind(e.target.value)}/></label>{mine.length>1&&<select aria-label="Department" value={only} onChange={e=>setOnly(e.target.value)}><option value="">Every department</option>{mine.map(d=><option key={d.id}>{d.name}</option>)}</select>}</div>
  <div className="admin-card admin-table"><table><thead><tr>{head('name','Name')}{head('department','Department')}{head('role','Role')}<th scope="col" className="wide-only">Floor access</th><th scope="col" className="wide-only">Status</th><th scope="col"><span className="hidden-text">Edit</span></th></tr></thead>
  <tbody>{shown.map(p=>{const change=mayChange(s,me,p),floors=p.role==='owner'?OFFICE_FLOORS:OFFICE_FLOORS.filter(f=>p.floors.includes(f)||p.managedFloors.includes(f)||isLeader(p.role)&&s.leaders[p.role].includes('every-floor')),known=Boolean(departmentNamed(s,p.department));
   return <tr key={p.email} className={change?'can-edit':''} onClick={()=>{if(change)open({kind:'person',person:p});}}>
    <td><div className="admin-who"><span className="admin-face" aria-hidden="true">{(p.name||p.email)[0].toUpperCase()}</span><span><strong>{p.name||p.email}{p.email===me.email?' (you)':''}</strong>{p.name&&<small>{p.email}</small>}</span></div></td>
    <td>{p.role==='owner'?'Whole company':known?p.department:'Not set'}</td>
    <td><span className={p.role==='owner'||isLeader(p.role)?'role leads':'role'}>{roleName(s,p.role)}</span>{p.wide&&<small className="wide-note">Whole company</small>}</td>
    <td className="wide-only">{p.approved?floors.length===OFFICE_FLOORS.length?'All floors':floors.length?floors.join(', '):'None':'–'}</td>
    <td className="wide-only"><span className={`status ${p.approved?'on':isWaiting(p)?'waits':'off'}`}>{p.approved?'Active':isWaiting(p)?'Waiting':'No access'}</span></td>
    <td>{change?<button className={isWaiting(p)?'button primary small':'button small'} onClick={e=>{e.stopPropagation();open({kind:'person',person:p});}} aria-label={`${isWaiting(p)?'Let in':'Edit'} ${p.name||p.email}`}>{isWaiting(p)?'Let in':<><Pencil size={13}/>Edit</>}</button>:<span className="admin-locked" title={p.email===me.email?'You cannot change your own access.':'Only an owner can change this person.'}><Lock size={14}/></span>}</td></tr>;})}</tbody></table>
  {!shown.length&&<p className="muted admin-empty">{list.length>1?'Nobody matches.':'Nobody here yet. Invite the first person with their Google email address.'}</p>}</div></>;
}

function PersonPopup({view,person,busy,error,close,save}:PopupProps&{person:Member|null;save:(d:Record<string,unknown>,done:string)=>Promise<boolean>}){
 const{structure:s,me}=view,mine=domain(s,me),start=mine.find(d=>d.name===person?.department)??mine[0];
 const[email,setEmail]=useState(person?.email??''),[department,setDepartment]=useState(start?.name??''),[role,setRole]=useState(person&&start?.name===person.department?person.role:'member'),[floors,setFloors]=useState<FloorId[]>(person&&person.department===start?.name?person.floors:start?[start.floor]:[]),[managed,setManaged]=useState<FloorId[]>(person?.managedFloors??[]),[wide,setWide]=useState(person?.wide??false),[sure,setSure]=useState(false),[invited,setInvited]=useState(''),[copied,setCopied]=useState(false);
 const home=departmentNamed(s,department),offered=rolesToGive(s,me,department),shown=offered.some(r=>r.id===role)?offered:[{id:role,name:roleName(s,role)},...offered],leads=shown.filter(r=>isLeader(r.id)),rest=shown.filter(r=>!isLeader(r.id)),leader=isLeader(role),name=person?.name||person?.email||'';
 const powers=leader?s.leaders[role]:s.roles.find(r=>r.id===role)?.can??[],everywhere=powers.includes('every-floor'),assigns=me.can.includes('assign'),ready=!person?.approved;
 // Another department: its floor comes along, and a role of the old one goes.
 const move=(next:string)=>{const d=mine.find(x=>x.name===next)!;setDepartment(next);setFloors(f=>[...new Set([...f.filter(x=>x!==home?.floor),d.floor])]);if(!rolesToGive(s,me,next).some(r=>r.id===role))setRole('member');};
 const text=`You are invited to ${view.company.name} on Ooooffice. Open ${siteHome()}, choose “Log in to your company” and continue with Google as ${invited}.`;
 if(invited)return <Popup title={`${person?.name||invited} can come in`} about="Ooooffice does not send emails. Pass this on yourself:" close={close}><div className="admin-form"><p className="invitation">{text}</p><div className="admin-buttons"><button className="button primary" onClick={()=>void navigator.clipboard.writeText(text).then(()=>setCopied(true)).catch(()=>setCopied(false))}><Copy size={15}/>{copied?'Copied':'Copy the invitation'}</button><button className="button" onClick={close}>Done</button></div></div></Popup>;
 return <Popup title={person?ready?`Let ${name} in`:`Edit ${name}`:'Invite a teammate'} about={person?.name?person.email:undefined} close={close}><form className="admin-form" onSubmit={async e=>{e.preventDefault();const to=email.trim().toLowerCase();if(await save({email,approved:true,department,role,floors,managedFloors:managed,wide},ready?'':`${name} is up to date.`)){if(ready)setInvited(to);else close();}}}>
  {!person&&<label>Google email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="teammate@example.com"/></label>}
  <fieldset className="plain" disabled={!assigns&&!ready}><div className="form-grid"><label>Department<select value={department} onChange={e=>move(e.target.value)}>{mine.map(d=><option key={d.id}>{d.name}</option>)}</select></label>
  <label>Role<select value={role} disabled={!assigns} onChange={e=>setRole(e.target.value)}>{rest.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}{leads.length>0&&<optgroup label="Can open the admin console">{leads.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>}</select></label></div>
  {(leader||powers.length>0)&&<div className="role-says">{leader&&<p>{BUILT_IN[role].about}</p>}<Summary can={powers}/></div>}
  {role==='floor-manager'&&<Floors title="Manages these floors" picked={managed} change={setManaged}/>}
  {leader&&me.role==='owner'&&<label className="permission wide-switch"><input type="checkbox" checked={wide} onChange={e=>setWide(e.target.checked)}/><span><b>Company-wide access</b><small>Responsible for every department instead of only {role==='floor-manager'?'those on their floors':department}.</small></span></label>}
  {assigns&&<Floors title="Floor access" hint={everywhere?'This role comes with every floor.':`They can go to the floors you tick.${floorsToGive(s,me).length<OFFICE_FLOORS.length?' You can open your own; an owner can open the others.':''}`} picked={floors} fixed={everywhere?OFFICE_FLOORS:role==='floor-manager'?managed:[]} reach={floorsToGive(s,me)} change={setFloors}/>}</fieldset>
  <Problem text={error}/>
  <div className="admin-buttons"><button className="button primary" disabled={busy||!department||ready&&!me.can.includes('approve')}>{busy?'Saving…':person?ready?'Let them in':'Save':'Invite'}</button>
  {person?.approved&&me.can.includes('approve')&&(sure?<span className="admin-sure">Take away all access? <button type="button" className="button small danger" disabled={busy} onClick={async()=>{if(await save({email,approved:false},`${name} no longer has access.`))close();}}>Yes, take it away</button><button type="button" className="button small" onClick={()=>setSure(false)}>No</button></span>:<button type="button" className="button" onClick={()=>setSure(true)}>Take away access</button>)}</div>
 </form></Popup>;
}

function Departments({view,open}:Shared){
 const{structure:s,me}=view,mine=domain(s,me),shapes=me.wide&&me.can.includes('structure'),adds=(d:Department)=>me.can.includes('roles')&&mine.some(m=>m.id===d.id);
 const holders=(role:string)=>people(view.people.filter(p=>p.approved&&p.role===role).length),what=(can:readonly Permission[])=>can.length?PERMISSIONS.filter(p=>can.includes(p.id)).map(p=>p.name).join(', '):'No extra permissions';
 return <><div className="admin-title"><div><h3>Departments & roles</h3><p>Every department has its own roles. {adds(mine[0]??s.departments[0])?'Add or change them whenever you like; it counts at once.':''}</p></div>{shapes&&<button className="button" onClick={()=>open({kind:'department',department:null})}><Plus size={16}/>Add a department</button>}</div>
  <div className="admin-columns departments">{s.departments.map(d=>{const own=mine.some(m=>m.id===d.id);return <section key={d.id} className="admin-card"><header><div><h4>{d.name}</h4><small>Floor {d.floor}{own?` · ${people(inDepartment(view,d))}`:''}</small></div>{shapes&&<button className="icon-button" aria-label={`Edit ${d.name}`} onClick={()=>open({kind:'department',department:d})}><Pencil size={15}/></button>}</header>
   {leadersOf(d).includes('smm')&&<button className="admin-line" onClick={()=>open({kind:'leader',role:'smm'})}><span><strong>{BUILT_IN.smm.name}</strong><small>Opens the admin console</small></span><i>{holders('smm')}</i></button>}
   {rolesOf(s,d).map(r=>mayEditRole(s,me,r)?<button key={r.id} className="admin-line" aria-label={`Edit the role ${r.name}`} onClick={()=>open({kind:'role',role:r,department:d})}><span><strong>{r.name}</strong><small>{what(r.can)}</small></span><i>{own?holders(r.id):''}<Pencil size={13}/></i></button>:<div key={r.id} className="admin-line"><span><strong>{r.name}</strong><small>{what(r.can)}</small></span><i>{own?holders(r.id):''}</i></div>)}
   {!rolesOf(s,d).length&&!leadersOf(d).includes('smm')&&<p className="muted">No roles yet. Everyone here is simply a member.</p>}
   {adds(d)&&<button className="button small" onClick={()=>open({kind:'role',role:null,department:d})}><Plus size={14}/>Add a role</button>}</section>;})}</div>
  <section className="admin-card"><h4>Roles that open the admin console</h4><p className="muted">{me.role==='owner'?'You decide what each of them may do, in the part of the company they are responsible for.':'An owner decides what they may do and who gets them.'}</p>{LEADERS.map(id=><button key={id} className="admin-line" onClick={()=>open({kind:'leader',role:id})}><span><strong>{BUILT_IN[id].name}</strong><small>{BUILT_IN[id].about}</small></span><i>{holders(id)}{me.role==='owner'&&<Pencil size={13}/>}</i></button>)}</section></>;
}

function RolePopup({view,role,department,busy,error,close,save}:PopupProps&{role:CustomRole|null;department:Department;save:Save}){
 const[name,setName]=useState(role?.name??''),[can,setCan]=useState<Permission[]>(role?.can??[]),used=role?view.people.filter(p=>p.role===role.id).length:0,open=PERMISSIONS.filter(p=>!p.leaders).map(p=>p.id);
 return <Popup title={role?`Edit ${role.name}`:'Add a role'} about={department.name} close={close}><form className="admin-form" onSubmit={e=>{e.preventDefault();void save(s=>{if(role){const r=s.roles.find(r=>r.id===role.id)!;r.name=name;r.can=can;}else s.roles.push({id:newId(),name,department:department.id,can});},role?`${name} is up to date.`:`${name} is a role of ${department.name} now.`);}}>
  <label>Name of the role<input required maxLength={48} value={name} placeholder="For example: Shift coordinator" onChange={e=>setName(e.target.value)}/></label><p className="admin-label">What this role may do besides coming in, meeting and talking</p><Permissions can={can} offer={open} locked={PERMISSIONS.map(p=>p.id).filter(p=>!view.me.can.includes(p))} change={setCan}/><Problem text={error}/>
  <div className="admin-buttons"><button className="button primary" disabled={busy||!name.trim()}>{busy?'Saving…':role?'Save':'Add the role'}</button>{role&&<button type="button" className="button" disabled={busy||used>0} onClick={()=>void save(s=>{s.roles=s.roles.filter(r=>r.id!==role.id);},`${role.name} is removed.`)}><Trash2 size={14}/>Remove</button>}{used>0&&<small>{people(used)} {used===1?'has':'have'} this role. Give them another one before removing it.</small>}</div></form></Popup>;
}
function LeaderPopup({view,role,busy,error,close,save}:PopupProps&{role:Leader;save:Save}){
 const[can,setCan]=useState<Permission[]>(view.structure.leaders[role]),edits=view.me.role==='owner';
 return <Popup title={BUILT_IN[role].name} about={BUILT_IN[role].about} close={close}><form className="admin-form" onSubmit={e=>{e.preventDefault();void save(s=>{s.leaders[role]=can;},`${BUILT_IN[role].name}: saved.`);}}>{edits?<Permissions can={can} offer={PERMISSIONS.map(p=>p.id)} change={setCan}/>:<Summary can={can}/>}<Problem text={error}/><div className="admin-buttons">{edits&&<button className="button primary" disabled={busy}>{busy?'Saving…':'Save'}</button>}<button type="button" className="button" onClick={close}>Close</button></div></form></Popup>;
}
function DepartmentPopup({view,department,busy,error,close,save}:PopupProps&{department:Department|null;save:Save}){
 const[name,setName]=useState(department?.name??''),[floor,setFloor]=useState<FloorId>(department?.floor??OFFICE_FLOORS[0]),used=department?view.people.filter(p=>p.department===department.name).length:0;
 return <Popup title={department?`Edit ${department.name}`:'Add a department'} close={close}><form className="admin-form" onSubmit={e=>{e.preventDefault();void save(s=>{if(department)Object.assign(s.departments.find(d=>d.id===department.id)!,{name,floor});else s.departments.push({id:newId(),name,floor});},department?`${name} is up to date.`:`${name} is a department now.`);}}>
  <div className="form-grid"><label>Name<input required maxLength={48} value={name} placeholder="Name of the department" onChange={e=>setName(e.target.value)}/></label><label>Floor<select value={floor} onChange={e=>setFloor(e.target.value as FloorId)}>{OFFICE_FLOORS.map(f=><option key={f} value={f}>Floor {f}</option>)}</select></label></div><Problem text={error}/>
  <div className="admin-buttons"><button className="button primary" disabled={busy||!name.trim()}>{busy?'Saving…':department?'Save':'Add the department'}</button>{department&&view.structure.departments.length>1&&<button type="button" className="button" disabled={busy||used>0} onClick={()=>void save(s=>{s.departments=s.departments.filter(d=>d.id!==department.id);s.roles=s.roles.filter(r=>r.department!==department.id);},`${department.name} is removed.`)}><Trash2 size={14}/>Remove, with its roles</button>}{used>0&&<small>{people(used)} {used===1?'is':'are'} in this department. Move them before removing it.</small>}</div></form></Popup>;
}

function InTheOffice({s,me,players,busy,act}:{s:Structure;me:Access;players:Player[];busy:boolean;act:(p:Player,action:'mute'|'remove')=>void}){
 return <><div className="admin-title"><div><h3>In the office</h3><p>People on the same floor as you. Somebody who is removed can come in again; to keep them out, take away their access under Members.</p></div></div><section className="admin-card">{players.length?players.map(p=>{const ok=mayModerate(s,me,{email:'',role:p.role==='administrator'?'smm':p.role,department:p.department,floor:p.floor});return <div key={p.id} className="admin-line"><div className="admin-who"><span className="admin-face" style={{background:p.avatar.shirt}} aria-hidden="true">{p.name[0]}</span><span><strong>{p.name}</strong><small>{[p.title,p.department].filter(Boolean).join(' · ')}</small></span></div>{ok?<span className="admin-act"><button className="button small" disabled={busy} onClick={()=>act(p,'mute')}>Mute</button><button className="button small" disabled={busy} onClick={()=>act(p,'remove')}>Remove</button></span>:<Lock size={14}/>}</div>;}):<p className="muted">Nobody else is on this floor right now.</p>}</section></>;
}

function Links({links,busy,save}:{links:WorkLink[];busy:boolean;save:(l:WorkLink[])=>void}){
 const[list,setList]=useState(links);
 return <><div className="admin-title"><div><h3>Work links</h3><p>They open in a new tab for people sitting at a desk.</p></div><button className="button" disabled={list.length>=12} onClick={()=>setList([...list,{label:'',url:''}])}><Plus size={16}/>Add a link</button></div><section className="admin-card">{list.map((link,i)=><div className="link-editor" key={i}><input aria-label={`Link ${i+1} title`} placeholder="Title" value={link.label} onChange={e=>setList(list.map((l,n)=>n===i?{...l,label:e.target.value}:l))}/><input aria-label={`Link ${i+1} URL`} placeholder="https://…" value={link.url} onChange={e=>setList(list.map((l,n)=>n===i?{...l,url:e.target.value}:l))}/><button className="icon-button" aria-label={`Delete link ${i+1}`} onClick={()=>setList(list.filter((_,n)=>n!==i))}><X size={15}/></button></div>)}{!list.length&&<p className="muted">No links yet.</p>}<button className="button primary" disabled={busy} onClick={()=>save(list)}>Save the links</button></section></>;
}
