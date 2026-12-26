import {useEffect,useState} from 'react';
import {Check,Flag} from 'lucide-react';
import {REPORT_REASONS,type Report} from '../shared/reports';
import type {ChatMessage} from '../shared/world';
import './safety.css';
/** Who or what is being reported. `person` is their seat in the office, `account` their account id. */
export type Reporting={person?:string;account:string;name:string;message?:ChatMessage};
export function ReportPanel({about,hidden,send,done}:{about:Reporting;hidden:boolean;send:(d:Record<string,unknown>)=>Promise<unknown>;done:(hide:boolean)=>void}){
 const[reason,setReason]=useState(''),[details,setDetails]=useState(''),[hide,setHide]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(){setBusy(true);setError('');try{await send({...(about.message?{message:about.message.id}:{person:about.person}),reason,details});done(hide);}catch(e){setError((e as Error).message);setBusy(false);}}
 return <form className="report-panel" onSubmit={e=>{e.preventDefault();void submit();}}><span className="eyebrow">TELL THE ADMINISTRATORS</span><h2>{about.message?`Report a message from ${about.name}`:`Report ${about.name}`}</h2>
  {about.message&&<blockquote>{about.message.text}</blockquote>}
  <fieldset><legend>What is wrong?</legend>{REPORT_REASONS.map(r=><label key={r}><input type="radio" name="reason" required checked={reason===r} onChange={()=>setReason(r)}/>{r}</label>)}</fieldset>
  <label><span>Anything they should know? <small>(optional)</small></span><textarea maxLength={1000} rows={3} value={details} onChange={e=>setDetails(e.target.value)}/></label>
  {!hidden&&<label className="check-line"><input type="checkbox" checked={hide} onChange={e=>setHide(e.target.checked)}/>Also hide {about.name} from me: no messages, no voice</label>}
  {error&&<p role="alert" className="inline-error">{error}</p>}
  <button className="button primary" disabled={busy||!reason}><Flag size={15}/>{busy?'Sending…':'Send report'}</button><p className="muted">Your office’s administrators see your name and this report. {about.name} does not.</p></form>;
}
/** For administrators: reports nobody has dealt with yet. */
export function ReportsList({load,close}:{load:()=>Promise<{reports:Report[]}>;close:(id:number)=>Promise<unknown>}){
 const[reports,setReports]=useState<Report[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(0);
 const refresh=()=>load().then(d=>{setReports(d.reports);setError('');}).catch(e=>setError((e as Error).message));
 useEffect(()=>{void refresh();},[]);
 return <section className="reports-list"><h3>Reports</h3>{error&&<p role="alert" className="inline-error">{error}</p>}{reports?.length===0&&<p className="muted">Nothing to look at.</p>}
  {reports?.map(r=><article key={r.id}><header><strong>{r.aboutName||'A former teammate'}</strong><span>{r.reason}</span></header>{r.message&&<blockquote>{r.message}</blockquote>}{r.details&&<p>{r.details}</p>}<small>Reported by {r.byName||'a former teammate'}, {new Date(r.at).toLocaleString([],{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</small><button className="button small" disabled={busy===r.id} onClick={async()=>{setBusy(r.id);try{await close(r.id);}catch(e){setError((e as Error).message);}await refresh();setBusy(0);}}><Check size={14}/>Mark as handled</button></article>)}</section>;
}
