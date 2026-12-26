import type {MouseEvent,PointerEvent} from 'react';
/**
 * Browsers only make a "click" of the first finger on the screen. With a thumb on the walking stick, a tap of the other hand
 * is not a click at all. These two listen to the finger itself; mouse and keyboard keep using the click.
 */
const touched=new WeakMap<EventTarget,number>();
const click=(run:()=>void)=>(e:MouseEvent)=>{if(performance.now()-(touched.get(e.currentTarget)??-1e9)<900){touched.delete(e.currentTarget);return;}run();};
/** Reacts the moment a finger lands: jump, run, interact. */
export const press=(run:()=>void)=>({onPointerDown:(e:PointerEvent)=>{if(e.pointerType==='mouse')return;touched.set(e.currentTarget,performance.now());run();},onClick:click(run)});
/** Reacts when the finger is lifted again on the same button, and not when it was scrolling: buttons in a panel. */
export const tap=(run:()=>void)=>({onPointerUp:(e:PointerEvent)=>{if(e.pointerType==='mouse')return;const r=e.currentTarget.getBoundingClientRect(),m=18;touched.set(e.currentTarget,performance.now());if(e.clientX>r.left-m&&e.clientX<r.right+m&&e.clientY>r.top-m&&e.clientY<r.bottom+m)run();},onClick:click(run)});
