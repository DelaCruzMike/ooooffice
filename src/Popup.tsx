import {useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
/** The windows that are open, the last one on top: only that one listens to the keys. */
const stack:object[]=[];
/** A window of its own on top of the admin console. Escape and Tab stay inside it. */
export function Popup({title,about,close,children}:{title:string;about?:ReactNode;close:()=>void;children:ReactNode}){
 const box=useRef<HTMLElement>(null),leave=useRef(close);leave.current=close;
 useEffect(()=>{
  const own={};stack.push(own);const before=document.activeElement as HTMLElement|null,items=()=>[...box.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')??[]].filter(e=>e.offsetParent!==null);
  (items().find(e=>!e.classList.contains('modal-close'))??items()[0])?.focus({preventScroll:true});
  const key=(e:KeyboardEvent)=>{if(stack.at(-1)!==own)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave.current();}if(e.key==='Tab'){e.stopImmediatePropagation();const a=items(),last=a[a.length-1];if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();a[0]?.focus();}}};
  document.addEventListener('keydown',key,true);return()=>{stack.splice(stack.indexOf(own),1);document.removeEventListener('keydown',key,true);if(before?.isConnected)before.focus({preventScroll:true});};
 },[]);
 return createPortal(<div className="admin-popup-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}><section ref={box} className="admin-popup" role="dialog" aria-modal="true" aria-label={title}><header><div><h3>{title}</h3>{about&&<p>{about}</p>}</div><button className="modal-close icon-button" aria-label="Close this window" onClick={close}><X size={18}/></button></header>{children}</section></div>,document.body);
}
