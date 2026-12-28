import {useState} from 'react';
import {Copy} from 'lucide-react';
import {HOME_COMPANY} from '../shared/companies';
/** The site's address with something behind it. */
export const siteLink=(extra='')=>new URL(import.meta.env.BASE_URL,location.href).href.split(/[?#]/)[0]+extra;
/** What to send somebody who was given access. Their company's own link, so they do not have to look for it. */
export const invitation=(company:{id:string;name:string},email:string)=>`You are invited to ${company.name} on Ooooffice. Open ${company.id===HOME_COMPANY?`${siteLink()}, choose “Log in to your company”`:siteLink(`?company=${company.id}`)} and continue with Google as ${email}.`;
export function CopyButton({text,label,primary}:{text:string;label:string;primary?:boolean}){const[copied,setCopied]=useState(false);return <button type="button" className={`button ${primary?'primary':''}`} onClick={()=>void navigator.clipboard.writeText(text).then(()=>setCopied(true)).catch(()=>setCopied(false))}><Copy size={15}/>{copied?'Copied':label}</button>;}
export function Invitation({text,done}:{text:string;done:()=>void}){return <div className="admin-form"><p className="admin-label">Ooooffice does not send emails. Pass this on yourself:</p><p className="invitation">{text}</p><div className="admin-buttons"><CopyButton text={text} label="Copy the invitation" primary/><button className="button" onClick={done}>Done</button></div></div>;}
