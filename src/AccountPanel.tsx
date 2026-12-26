import {useState} from 'react';
import {GoogleG} from './CompanyPicker';
import './safety.css';
/** Pages that also work on their own, outside the office (public/*.html). */
export const PAGES={app:import.meta.env.BASE_URL+'app.html',privacy:import.meta.env.BASE_URL+'privacy.html',rules:import.meta.env.BASE_URL+'terms.html'};
export function LegalLinks({remove}:{remove:()=>void}){return <p className="legal-links"><a href={PAGES.app} target="_blank" rel="noopener">Get the app</a><a href={PAGES.privacy} target="_blank" rel="noopener">Privacy policy</a><a href={PAGES.rules} target="_blank" rel="noopener">Terms and community rules</a><button onClick={remove}>Delete my account</button></p>;}
/** Deleting your own account. Reached from Settings and from public/delete-account.html (ooooffice.org/#delete-account). */
export function AccountPanel({account,logIn,remove,stay}:{account?:string;logIn:()=>void;remove:()=>Promise<unknown>;stay:()=>void}){
 const[sure,setSure]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function go(){setBusy(true);setError('');try{await remove();}catch(e){setError((e as Error).message);setBusy(false);}}
 return <div className="account-panel"><span className="eyebrow">YOUR ACCOUNT</span><h2>Delete my account</h2>
  {!account?<><p className="muted">Log in first, so only you can delete your account.</p><div className="company-actions"><button className="button google-button" onClick={logIn}><GoogleG/>Continue with Google</button></div></>
  :<><p>This deletes the Ooooffice account of <strong>{account}</strong>, right away and for good:</p><ul><li>your sign-in, your name and your character</li><li>your place in the company: role, department and floors</li></ul>
   <p>Tasks you worked on belong to your company and stay, without your name or email address. Your Google account is not touched.</p>
   <label className="check-line"><input type="checkbox" checked={sure} onChange={e=>setSure(e.target.checked)}/>I understand that this cannot be undone</label>
   {error&&<p role="alert" className="inline-error">{error}</p>}
   <div className="company-actions"><button className="button danger" disabled={!sure||busy} onClick={()=>void go()}>{busy?'Deleting…':'Delete my account'}</button><button className="button" disabled={busy} onClick={stay}>Keep my account</button></div></>}</div>;
}
