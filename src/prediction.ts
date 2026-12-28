import {JUMP,RUN,seconds,takeStep,type Own,type Step,type Steps,type Surroundings} from '../shared/movement';
import type {MoveInput,Player,Snapshot} from '../shared/world';
/** A finished step: what went to the server, and where it left you here. */
type Taken={n:number;step:Step;x:number;z:number;y:number};
const STEP=1/30,CLOSE=.03,STANDING:Step=[0,0,0,null,0];
/**
 * Your own character on screen (see shared/movement.ts). It moves the moment you do. When the server's answer for a step
 * comes back it is compared with where that step left you here: normally the same, and nothing happens. If the server
 * decided otherwise (a door that had just closed), the steps after it are walked again from the server's spot, and the
 * picture glides over there instead of jumping.
 */
export class Prediction{
 private p:Player|null=null;private around:Surroundings={locks:{},doors:{},roomSettings:{}};
 private held:Step=[...STANDING];private open=0;private quiet=true;
 private n=0;private waiting:Taken[]=[];private last:Taken|null=null;private out:Step[]=[];private sentAt=0;
 private glide={x:0,y:0,z:0};/** The height you were last drawn walking on, for a smooth way up and down stairs. */private ground:number|null=null;
 reset(){this.p=null;this.ground=null;this.waiting=[];this.last=null;this.out=[];this.glide={x:0,y:0,z:0};this.held=[...STANDING];this.open=0;this.quiet=true;}
 /** News from the server. `fresh`: a complete picture (just joined or reconnected), so nothing older counts any more. */
 update(s:Snapshot,id:string,own?:Own,fresh=false){
  const now=s.players.find(p=>p.id===id);if(!now){this.reset();return;}this.around={locks:s.locks,doors:s.doors,roomSettings:s.roomSettings};
  const old=this.p,moved=!old||old.floor!==now.floor||old.inElevator!==now.inElevator||old.seat!==now.seat||old.bed!==now.bed;
  if(fresh){this.waiting=[];this.last=null;this.out=[];}
  if(old&&!moved){const{x,z,y,vy,rotation,grounded,moving,room}=old;this.p={...now,x,z,y,vy,rotation,grounded,moving,room};}
  else{this.p={...now};this.held=[...STANDING];this.open=0;this.quiet=true;this.glide={x:0,y:0,z:0};this.ground=null;if(own)this.place(own);}
  if(!own)return;
  while(this.waiting.length&&this.waiting[0].n<=own[0])this.last=this.waiting.shift()!;
  if(moved||fresh){this.again();return;}
  // Where that same step left you here. Nothing on its way: where you are now.
  const here=this.last?.n===own[0]?this.last:this.waiting.length?null:this.p!;
  if(here&&Math.abs(here.x-own[1]/1000)<CLOSE&&Math.abs(here.z-own[2]/1000)<CLOSE&&Math.abs(here.y-own[3]/1000)<CLOSE*2)return;
  const before=this.shown();this.place(own);this.again();const after=this.shown();
  this.glide={x:this.glide.x+before.x-after.x,y:this.glide.y+before.y-after.y,z:this.glide.z+before.z-after.z};
  if(Math.hypot(this.glide.x,this.glide.z)>3)this.glide={x:0,y:0,z:0};this.ground=null;
 }
 private place(own:Own){Object.assign(this.p!,{x:own[1]/1000,z:own[2]/1000,y:own[3]/1000,vy:own[4]/1000,grounded:own[5]===1});this.last={n:own[0],step:STANDING,x:own[1]/1000,z:own[2]/1000,y:own[3]/1000};}
 /** Walks the steps the server has not answered yet once more. */
 private again(){const p=this.p!;for(const t of this.waiting){if(!p.seat&&!p.bed)takeStep(p,t.step,this.around);t.x=p.x;t.z=p.z;t.y=p.y;}}
 private shown(){const v={...this.p!};if(this.open>0&&!this.quiet)takeStep(v,[this.held[0],this.held[1],this.held[2],this.held[3],Math.max(1,Math.round(this.open*10000))],this.around);return v;}
 private finish(){const p=this.p!,step:Step=[this.held[0],this.held[1],this.held[2],this.held[3],Math.min(1000,Math.max(1,Math.round(this.open*10000)))];
  this.open=Math.max(0,this.open-seconds(step));takeStep(p,step,this.around);this.waiting.push({n:++this.n,step,x:p.x,z:p.z,y:p.y});if(this.waiting.length>300)this.waiting.shift();this.out.push(step);
  this.held[2]&=~JUMP;this.quiet=!step[0]&&!step[1]&&p.grounded&&!p.moving;}
 /** Jumps at once, also while walking or running. */
 jump(){const p=this.p;if(!p||p.seat||p.bed||p.inElevator||!p.grounded||this.held[2]&JUMP)return;if(this.open>0&&!this.quiet)this.finish();this.quiet=false;this.held[2]|=JUMP;}
 /** Every drawn frame: `dt` seconds with this input. Gives back your character as it should be drawn. */
 step(dt:number,input:MoveInput):Player|undefined{/* A slow phone: two short steps instead of one long one. */if(dt>.045){this.step(dt/2,input);dt/=2;}const p=this.p;if(!p)return;if(p.seat||p.bed){this.open=0;this.quiet=true;return p;}
  const next:Step=[Math.round(input.x*1000),Math.round(input.z*1000),input.sprint?RUN:0,Number.isFinite(input.heading)?Math.round(Math.atan2(Math.sin(input.heading!),Math.cos(input.heading!))*1000):null,0];
  const still=!next[0]&&!next[1],turned=still&&next[3]!==null&&Math.abs(next[3]-(this.held[3]??1e6))>20;
  if(this.quiet&&still&&!turned)this.open=0;
  else if(this.quiet&&still){/* Only looking around (first person): ten times a second is plenty. */this.open+=dt;if(this.open>.1){this.held=next;this.open=Math.min(this.open,.1);this.finish();}}
  else{
   if(this.quiet){this.held=[next[0],next[1],next[2]|this.held[2]&JUMP,next[3],0];this.quiet=false;this.open=0;}
   if(this.open+dt>.1)this.finish();this.open+=Math.min(.1,dt);
   const other=still!==(!this.held[0]&&!this.held[1])||(next[2]&RUN)!==(this.held[2]&RUN)||Math.abs(next[0]-this.held[0])+Math.abs(next[1]-this.held[1])>200;
   if(this.open>=STEP||other){this.finish();if(!(this.quiet&&still))this.quiet=false;this.held=next;}
  }
  const fade=Math.exp(-dt*11);for(const k of['x','y','z'] as const)this.glide[k]=Math.abs(this.glide[k])<.002?0:this.glide[k]*fade;
  const v=this.shown(),rise=v.grounded&&this.ground!==null?v.y-this.ground:0;if(Math.abs(rise)<.45)this.glide.y-=rise;this.ground=v.grounded?v.y:null;
  if(this.quiet&&next[3]!==null)v.rotation=next[3]/1000;return {...v,x:v.x+this.glide.x,y:Math.max(v.y+this.glide.y,v.y-.5),z:v.z+this.glide.z};}
 /** The steps to send now, if any: about twenty times a second, and at once when you stop. */
 take(now:number):Steps|null{if(!this.out.length||now-this.sentAt<45&&!this.quiet)return null;this.sentAt=now;const s=this.out;this.out=[];return {n:this.n-s.length+1,s};}
}
