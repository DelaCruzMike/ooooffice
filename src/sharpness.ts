// How finely the office is drawn on a phone or tablet: drawn pixels per CSS pixel. It starts at a middling sharpness and
// follows the frame rate, because phones range from very fast to very slow and a hot phone slows down as it goes.
const STEPS=[.8,1,1.25,1.5,1.75,2];
export type Sharpness={step:number;ceiling:number;good:number};
const highest=(max:number)=>{let best=0;STEPS.forEach((s,i)=>{if(s<=max+.001)best=i;});return best;};
/** `low` is the "Low graphics" setting; `pixelRatio` is the screen's own (nothing is gained by drawing finer than it). */
export function startSharpness(low:boolean,pixelRatio:number):Sharpness{const ceiling=highest(Math.min(low?1.5:2,Math.max(1,pixelRatio)));return {step:Math.min(ceiling,highest(low?1.25:1.5)),ceiling,good:0};}
/**
 * One reading of the frame rate, taken every couple of seconds. Below 25 it steps down and does not try that sharpness
 * again; several good readings in a row step it up. A phone holding a steady 30 (battery saver) is left alone.
 */
export function adjustSharpness(s:Sharpness,fps:number):Sharpness{
 if(fps<25)return s.step?{step:s.step-1,ceiling:s.step-1,good:0}:s;
 if(fps<50||s.step>=s.ceiling)return s.good?{...s,good:0}:s;
 return s.good>=2?{...s,step:s.step+1,good:0}:{...s,good:s.good+1};
}
export const drawnPixels=(s:Sharpness)=>STEPS[s.step];
/**
 * The camera's vertical angle. It is .98 (56°) on a wide screen; on an upright phone that would show a slice barely 35°
 * across, so the view opens up until about 50° fits across.
 */
export function viewAngle(aspect:number){return Math.max(.98,Math.min(1.36,2*Math.atan(Math.tan(.44)/Math.max(.2,aspect))));}
