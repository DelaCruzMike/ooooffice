import {useState} from 'react';
import {Download,RefreshCw} from 'lucide-react';
import type {Update} from './app-update';
/** Pops up when a newer version is out (src/app-update.ts). `inside`: in the shared office, so updating leads back in. */
export function UpdateCard({update,inside,reload,later}:{update:Update;inside:boolean;reload:()=>void;later:()=>void}){
 const[fetched,setFetched]=useState(false),[busy,setBusy]=useState(false);
 return <div className="update-card" role="alertdialog" aria-labelledby="update-title" aria-describedby="update-text">
  <span className="update-mark" aria-hidden="true">{update.kind==='app'?<Download size={20}/>:<RefreshCw size={20}/>}</span>
  <div><strong id="update-title">{fetched?'Now open the file':'A new version is ready'}</strong>
   <p id="update-text">{fetched?'Tap the downloaded file, then Update. Open Ooooffice again afterwards; you stay logged in.':update.kind==='app'?'The Ooooffice app itself has an update. Download it and install it over the one you have.':inside?'Updating takes a few seconds and brings you back into the office.':'Updating takes a few seconds.'}</p></div>
  <div className="update-actions">{update.kind==='app'
   ?<a className="button primary small" href="ooooffice.apk" download onClick={()=>setFetched(true)}>{fetched?'Download again':'Download'}</a>
   :<button className="button primary small" disabled={busy} onClick={()=>{setBusy(true);reload();}}>{busy?'Updating…':'Update now'}</button>}
   <button className="button small" onClick={later}>{fetched?'Close':'Later'}</button></div>
 </div>;
}
