import {useEffect,useState} from 'react';
declare global{/** Which build this is; filled in by vite.config.ts. */const __BUILD__:string;}
/**
 * New versions announce themselves. Every release publishes version.json next to the website: which build is live, and
 * the number of the Android installation file (0 when there is none). An open office compares it with its own.
 */
export type Release={build:string;apk:number};
export type Update={kind:'website'|'app';id:string};
export function readRelease(v:unknown):Release|null{const r=v as Partial<Release>|null;return r&&typeof r==='object'&&typeof r.build==='string'&&r.build?{build:r.build,apk:Number.isInteger(r.apk)&&r.apk!>0?r.apk!:0}:null;}
/** The website first: reloading takes seconds, and the newer website may know more about the app. `app` is 0 outside the installation file. */
export function findUpdate(mine:{build:string;app:number},live:Release|null):Update|null{if(!live)return null;if(live.build!==mine.build)return {kind:'website',id:live.build};return mine.app>0&&live.apk>mine.app?{kind:'app',id:`app-${live.apk}`}:null;}

/** The installation file opens the website with its own number (?app=3). Kept for this visit, and taken out of the address. */
const KEY='ooooffice.app-file';
export function appFileVersion(){try{const url=new URL(location.href),given=Number(url.searchParams.get('app'));if(url.searchParams.has('app')){url.searchParams.delete('app');history.replaceState(null,'',url.pathname+url.search+url.hash);}if(Number.isInteger(given)&&given>0){sessionStorage.setItem(KEY,String(given));return given;}return Number(sessionStorage.getItem(KEY))||0;}catch{return 0;}}

const MINUTE=60000;
/** `waiting`: the office could not be joined, often because a release is just coming out, so look more often. */
export function useUpdate(waiting:boolean){
 const[found,setFound]=useState<Update|null>(null),[later,setLater]=useState(''),[app]=useState(appFileVersion);
 useEffect(()=>{
  if(import.meta.env.DEV){const show=new URLSearchParams(location.search).get('preview-update');if(show==='website'||show==='app')setFound({kind:show,id:'preview'});return;}
  let done=false;const look=async()=>{if(document.visibilityState!=='visible')return;try{const r=await fetch(`version.json?t=${Date.now()}`,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(r.ok&&!done)setFound(findUpdate({build:__BUILD__,app},readRelease(await r.json())));}catch{/* offline, or in the middle of a release: next time */}};
  void look();const timer=setInterval(()=>void look(),waiting?15000:5*MINUTE);document.addEventListener('visibilitychange',look);
  return()=>{done=true;clearInterval(timer);document.removeEventListener('visibilitychange',look);};
 },[waiting,app]);
 // Somebody who cannot get in may well need the update they put off earlier.
 useEffect(()=>{if(waiting)setLater('');},[waiting]);
 return {update:found&&later!==found.id?found:null,later:()=>{if(found)setLater(found.id);}};
}
