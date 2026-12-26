import {useState} from 'react';
import {RotateCw} from 'lucide-react';
import {goSideways} from './device';
/** Phones run in landscape only. Android can be turned by the button; on an iPhone the person turns it, so say what may be in the way. */
export function TurnPhone({canTurn}:{canTurn:boolean}){const[stuck,setStuck]=useState(false);
 return <div className="turn-phone" role="dialog" aria-modal="true" aria-label="Turn your phone sideways">
  <span className="brand"><span className="brand-mark"><i/><i/><i/><i/></span><span>ooo<span className="brand-light">office</span><span className="brand-dot">.</span></span></span>
  <span className="turn-picture" aria-hidden="true"><i/></span>
  <h1>Turn your phone sideways.</h1><p>Ooooffice runs in landscape, so you can see the whole room.</p>
  {canTurn&&<button className="button primary" onClick={()=>void goSideways().then(ok=>setStuck(!ok))}><RotateCw size={17}/>Open in landscape</button>}
  {(!canTurn||stuck)&&<small>{canTurn?'Your phone did not turn by itself. Switch on Auto-rotate in its quick settings, then turn it.':'Nothing happening? Open Control Centre, switch off the rotation lock, then turn your phone.'}</small>}
 </div>;}
