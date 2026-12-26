import {useEffect,useState} from 'react';
/** Fingers rather than a mouse. The same condition as the touch controls in styles.css and phone.css. */
export const TOUCH_QUERY='(pointer:coarse),(max-width:900px)';
export const touchScreen=()=>matchMedia(TOUCH_QUERY).matches;

/**
 * How far the on-screen keyboard reaches up the page, as the CSS variable --keyboard. Phones slide the keyboard over
 * the page instead of shrinking it, so anything pinned to the bottom (the chat box) would be hidden underneath.
 */
export function useKeyboardInset(){useEffect(()=>{const view=window.visualViewport;if(!view)return;const update=()=>{if(view.scale>1.05)return;const covered=Math.max(0,Math.round(window.innerHeight-view.height-view.offsetTop)),open=covered>80;document.documentElement.style.setProperty('--keyboard',`${open?covered:0}px`);document.documentElement.classList.toggle('keyboard-open',open);};update();view.addEventListener('resize',update);view.addEventListener('scroll',update);return()=>{view.removeEventListener('resize',update);view.removeEventListener('scroll',update);};},[]);}

/** Keep the phone's screen on while you are in the shared office (it would otherwise lock and drop you out). */
export function useStayAwake(active:boolean){useEffect(()=>{if(!active||!('wakeLock' in navigator))return;let lock:WakeLockSentinel|null=null,done=false;const ask=()=>{if(document.visibilityState!=='visible'||done||lock&&!lock.released)return;navigator.wakeLock.request('screen').then(l=>{if(done)void l.release();else lock=l;}).catch(()=>{/* battery saver: the phone decides */});};ask();document.addEventListener('visibilitychange',ask);return()=>{done=true;document.removeEventListener('visibilitychange',ask);void lock?.release().catch(()=>{});};},[active]);}

type InstallPrompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let offered:InstallPrompt|null=null;const listeners=new Set<()=>void>();
if(typeof window!=='undefined'){window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();offered=e as InstallPrompt;listeners.forEach(f=>f());});window.addEventListener('appinstalled',()=>{offered=null;listeners.forEach(f=>f());});}
/** Adding Ooooffice to the home screen: 'ready' (the browser can do it), 'ios' (only through Safari's Share menu) or 'none'. */
export function useInstall(){const[,refresh]=useState(0);useEffect(()=>{const f=()=>refresh(n=>n+1);listeners.add(f);return()=>{listeners.delete(f);};},[]);
 const installed=matchMedia('(display-mode:standalone)').matches||(navigator as {standalone?:boolean}).standalone===true,ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 return {state:installed?'none' as const:offered?'ready' as const:ios?'ios' as const:'none' as const,install:async()=>{const p=offered;if(!p)return;await p.prompt();await p.userChoice.catch(()=>null);offered=null;listeners.forEach(f=>f());}};}
