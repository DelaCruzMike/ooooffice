import {allRooms} from '../shared/building';
import {useEffect,useState} from 'react';
import type {Snapshot} from '../shared/world';
import {roleInDepartment} from '../shared/company';
import {roomDefaults,type RoomSettings} from '../shared/room-settings';
/** The company's departments and their roles, by name: a room can be kept for one of them. */
export type CompanyOutline={name:string;roles:string[]}[];
export default function RoomPanel({id,snapshot,save,action,outline}:{id:string;snapshot:Snapshot;save:(s:RoomSettings)=>Promise<void>;action:(type:string,data:Record<string,unknown>)=>void;outline:()=>Promise<CompanyOutline>}){
 const [value,setValue]=useState(snapshot.roomSettings[id]||roomDefaults[id]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[company,setCompany]=useState<CompanyOutline>([]);
 useEffect(()=>{let here=true;outline().then(c=>{if(here)setCompany(c);}).catch(()=>{/* The room keeps the department it has. */});return()=>{here=false;};},[outline]);
 const known=company.some(d=>d.name===value.department||d.roles.some(r=>roleInDepartment(d.name,r)===value.department)),inside=snapshot.players.filter(p=>p.department===value.department||roleInDepartment(p.department,p.title??'')===value.department);
 return <><span className="eyebrow">ROOM MANAGEMENT</span><h2>{value.name}</h2><form className="admin-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await save(value);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
  <label>Room name<input maxLength={48} required value={value.name} onChange={e=>setValue({...value,name:e.target.value})}/></label><label>Short label<input maxLength={48} required value={value.label} onChange={e=>setValue({...value,label:e.target.value})}/></label>
  <label>Belongs to<select value={value.department} onChange={e=>setValue({...value,department:e.target.value})}>{!known&&<option value={value.department}>{value.department} (nobody yet)</option>}{company.map(d=><optgroup key={d.name} label={d.name}><option value={d.name}>{d.name}: everyone</option>{d.roles.map(r=><option key={r} value={roleInDepartment(d.name,r)}>{r}</option>)}</optgroup>)}</select></label>
  <label>Room access<select value={value.access} onChange={e=>setValue({...value,access:e.target.value as RoomSettings['access']})}><option value="team">All approved teammates</option><option value="department" disabled={!known&&value.access!=='department'}>Only who it belongs to, and administrators</option></select></label>
  <label>Voice behavior<select value={value.voice} onChange={e=>setValue({...value,voice:e.target.value as RoomSettings['voice']})}><option value="private">{allRooms().find(r=>r.id===id)?.enclosed?'Private when every door is closed':'Shared proximity audio'}</option><option value="muted">Voice disabled</option></select></label>
  {error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>{busy?'Saving…':'Save room'}</button></form>
  {snapshot.doors[id]&&<button className="button" onClick={()=>action(snapshot.doors[id].closed?'door:open':'door:close',{room:id})}>{snapshot.doors[id].closed?'Open door':'Close door'}</button>}
  <h3>On this floor now</h3>{inside.length?<ul>{inside.map(p=><li key={p.id}>{p.name}{p.title?` · ${p.title}`:''}</li>)}</ul>:<p className="muted">Nobody at the moment.</p>}<p className="muted">Renaming keeps the same secure voice-room identity. Access changes apply to new entry; people already inside can leave.</p></>;
}
