import {useEffect,useState} from 'react';
import {ExternalLink,Plus,Presentation} from 'lucide-react';
import {HOME_COMPANY,type CompanyEntry} from '../shared/companies';
import {CopyButton,Invitation,invitation,siteLink} from './Invitation';
import {Popup} from './Popup';
type Act=(d:Record<string,unknown>)=>Promise<CompanyEntry[]>;
/** For the owner of the app: the companies in the building. It shows who runs a company, never who works there. */
export function CompaniesPage({act,notice}:{act:Act;notice:(s:string)=>void}){
 const[list,setList]=useState<CompanyEntry[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[adding,setAdding]=useState(false),[owner,setOwner]=useState<CompanyEntry|null>(null),[invited,setInvited]=useState<{company:CompanyEntry;email:string}|null>(null);
 const run=async(d:Record<string,unknown>)=>{setBusy(true);setError('');try{const next=await act(d);setList(next);return next;}catch(e){setError((e as Error).message);return null;}finally{setBusy(false);}};
 useEffect(()=>{void run({});},[]);
 const close=()=>{setAdding(false);setOwner(null);setInvited(null);setError('');};
 return <><div className="admin-title"><div><h3>Companies</h3><p>Only you see this page. Every company has its own copy of the building: its people, conversations, tasks and settings stay with that company.</p></div><button className="button primary" onClick={()=>{setError('');setAdding(true);}}><Plus size={16}/>Add a company</button></div>
  <section className="admin-card admin-invite"><span className="admin-badge"><Presentation size={22}/></span><div><strong>Showroom</strong><p>The whole building with a made-up company, to show to somebody who is interested. No login, and nothing is kept.</p></div><span className="admin-act"><CopyButton text={siteLink('?showroom')} label="Copy the link"/><a className="button" href={siteLink('?showroom')} target="_blank" rel="noopener"><ExternalLink size={15}/>Open</a></span></section>
  {error&&!adding&&!owner&&<p role="alert" className="inline-error">{error}</p>}
  {list?<div className="admin-columns">{list.map(c=>{const home=c.id===HOME_COMPANY;return <section key={c.id} className="admin-card"><header><div><h4>{c.name}</h4><small>{c.people===1?'1 person':`${c.people} people`} with access</small></div><span className={`status ${c.listed?'on':'waits'}`}>{c.listed?'In the lobby':'Being set up'}</span></header>
   <p className="company-owners">{c.owners.length?`Run by ${c.owners.join(', ')}`:'Nobody runs this company yet.'}</p>
   {!home&&<><label className="permission"><input type="checkbox" checked={c.listed} disabled={busy} onChange={e=>void run({action:'list',id:c.id,listed:e.target.checked})}/><span><b>Show in the lobby</b><small>Until then its people get in with their own link only.</small></span></label><div className="admin-buttons"><button className="button" onClick={()=>{setError('');setOwner(c);}}>Invite an owner</button><CopyButton text={siteLink(`?company=${c.id}`)} label="Copy its link"/></div></>}</section>;})}</div>:!error&&<p className="muted">Loading…</p>}
  {(adding||owner)&&!invited&&<CompanyForm company={owner} busy={busy} error={error} close={close} save={async(name,email)=>{const next=await run(owner?{action:'owner',id:owner.id,owner:email}:{action:'add',name,owner:email}),company=next?.find(c=>owner?c.id===owner.id:c.name===name.trim().replace(/\s+/g,' '));if(company){setInvited({company,email});notice(owner?`${email} is an owner of ${company.name} now.`:`${company.name} has an office now.`);}}}/>}
  {invited&&<Popup title={`${invited.email} can come in`} close={close}><Invitation text={invitation(invited.company,invited.email)} done={close}/></Popup>}
 </>;
}
function CompanyForm({company,busy,error,close,save}:{company:CompanyEntry|null;busy:boolean;error:string;close:()=>void;save:(name:string,email:string)=>void}){
 const[name,setName]=useState(''),[email,setEmail]=useState('');
 return <Popup title={company?`Invite an owner to ${company.name}`:'Add a company'} about={company?undefined:'It starts with four departments and the usual roles. Its owner sets up the rest.'} close={close}><form className="admin-form" onSubmit={e=>{e.preventDefault();save(name,email.trim().toLowerCase());}}>
  {!company&&<label>Name of the company<input required maxLength={80} value={name} placeholder="For example: Sunny Side Agency" onChange={e=>setName(e.target.value)}/></label>}
  <label>Google email address of {company?'the new':'its first'} owner<input type="email" required value={email} placeholder="owner@example.com" onChange={e=>setEmail(e.target.value)}/></label>
  {error&&<p role="alert" className="inline-error">{error}</p>}<div className="admin-buttons"><button className="button primary" disabled={busy||!company&&!name.trim()}>{busy?'Saving…':company?'Invite':'Add the company'}</button></div></form></Popup>;
}
