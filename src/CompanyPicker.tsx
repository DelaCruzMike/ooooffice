import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import {COMPANIES,companyName,type Company} from '../shared/companies';
import {PAGES} from './AccountPanel';
import {loadCompanies} from './network';
import './company.css';
/** The company's logo with its name written beside it; without a logo, its first letter. */
export function CompanyMark({company}:{company:Company}){return <span className="company-mark">{company.logo?<img src={import.meta.env.BASE_URL+company.logo} alt="" width={64} height={58}/>:<i style={{background:company.colour}} aria-hidden="true">{company.name[0][0]?.toUpperCase()}</i>}<strong>{company.name[0]} <span style={{color:company.colour}}>{company.name[1]}</span></strong></span>;}
export const GoogleG=()=><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/></svg>;
type Props={/** The Google account already signed in on this device. */account?:string;enter:(company:Company,otherAccount?:boolean)=>void;/** Local preview only: go in without an account. */skip?:(company:Company)=>void;/** Came with the link of this company, which may not be in the list yet. */invitedTo?:string;stay:()=>void};
/** Between the lobby (open to everyone) and the offices upstairs: pick your company, then log in to it. */
export function CompanyPicker({account,enter,skip,invitedTo,stay}:Props){const[list,setList]=useState<readonly Company[]>(COMPANIES),[company,setCompany]=useState<Company|null>(COMPANIES.find(c=>c.id===invitedTo)??null);
 useEffect(()=>{let here=true;void loadCompanies(invitedTo).then(all=>{if(!here)return;setList(all);const mine=all.find(c=>c.id===invitedTo);if(mine)setCompany(c=>c??mine);});return()=>{here=false;};},[invitedTo]);
 if(!company)return <div className="company-picker"><span className="eyebrow">GOING UPSTAIRS</span><h2>Which company are you with?</h2><p className="muted">The lobby is open to everyone. The offices upstairs are for company members.</p>
  <div className="company-list">{list.map(c=><button key={c.id} className="company-card" onClick={()=>setCompany(c)} aria-label={companyName(c)}><CompanyMark company={c}/><ArrowRight size={18}/></button>)}</div>
  <button className="text-button" onClick={stay}>Stay in the lobby</button></div>;
 return <div className="company-picker"><button className="text-button company-back" onClick={()=>setCompany(null)}><ArrowLeft size={15}/>All companies</button><div className="company-chosen"><CompanyMark company={company}/></div><h2>Log in to {companyName(company)}</h2>
  {account?<><p className="muted">You are signed in as {account}.</p><div className="company-actions"><button className="button primary" onClick={()=>enter(company)}>Enter the office<ArrowRight size={16}/></button><button className="button" onClick={()=>enter(company,true)}>Use another account</button></div></>
   :<><p className="muted">Use the Google account your company approved.</p><div className="company-actions"><button className="button google-button" onClick={()=>enter(company)}><GoogleG/>Continue with Google</button></div></>}
  <p className="fine-print">By going in you accept the <a href={PAGES.rules} target="_blank" rel="noopener">terms and community rules</a> and the <a href={PAGES.privacy} target="_blank" rel="noopener">privacy policy</a>.</p>
  {import.meta.env.DEV&&skip&&<button className="text-button" onClick={()=>skip(company)}>Local preview only: go in without logging in</button>}</div>;
}
