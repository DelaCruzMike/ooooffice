import {jumpPlayer,stepPlayer,type Doors,type Locks,type MoveInput,type Player} from './world.js';
import {cabinStep,liftCrossing} from './elevator.js';
import type {RoomSettingsMap} from './room-settings.js';
import {mayManageFloor} from './building.js';
import {may} from './permissions.js';
import {roleInDepartment} from './company.js';
/**
 * Your own movement, in small steps. The browser takes a step, shows it at once and sends that same step; the server takes
 * exactly the same one. Both run `walk` below on the same numbers, so they end up in the same place and nobody has to be
 * pulled anywhere after stopping. The server still decides: it checks every step (walls, doors, rooms, the lift) and how
 * much time has really passed.
 */
/** x and z (×1000), flags (1 running, 2 jumps first), heading (×1000, or null), length in tenths of a millisecond. */
export type Step=[number,number,number,number|null,number];
/** Steps on their way to the server: `n` is the number of the first one. */
export type Steps={n:number;s:Step[]};
/** Where the server has you after your step number [0]: x, z, y and upward speed (×1000), on the ground (1 or 0). */
export type Own=[number,number,number,number,number,number];
export const RUN=1,JUMP=2,LONGEST_STEP=1000;
const whole=(v:unknown,limit:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&Math.abs(v)<=limit;
export const validStep=(s:unknown):s is Step=>Array.isArray(s)&&s.length===5&&whole(s[0],1000)&&whole(s[1],1000)&&whole(s[2],3)&&(s[2] as number)>=0&&(s[3]===null||whole(s[3],7000))&&whole(s[4],LONGEST_STEP)&&(s[4] as number)>0;
export const seconds=(s:Step)=>s[4]/10000;
export const inputOf=(s:Step):MoveInput=>({x:s[0]/1000,z:s[1]/1000,sprint:Boolean(s[2]&RUN),heading:s[3]===null?undefined:s[3]/1000});
export type Surroundings={locks:Locks;doors:Doors;roomSettings:RoomSettingsMap};
/** A room kept for one department, or one role in it, only lets them in, whoever manages the floor, and people who may go everywhere. */
export const roomOpenTo=(p:Player,room:string,settings:RoomSettingsMap)=>{const s=settings[room];return room===p.room||!s||s.access==='team'||s.department===p.department||s.department===roleInDepartment(p.department,p.title??'')||may(p,'every-floor')||mayManageFloor(p,p.floor);};
/**
 * One step. 'lift' means the step would lead through the lift doors: the person stays where they are and the server decides
 * whether they get in. `allowed` is the server's last word on entering a room; 'waiting' means ask again in a moment.
 */
export function walk(p:Player,input:MoveInput,dt:number,around:Surroundings,allowed:(p:Player,next:Player)=>boolean=()=>true):'ok'|'lift'|'refused'|'waiting'{
 if(p.inElevator){cabinStep(p,input,dt);return 'ok';}
 const next={...p};stepPlayer(next,input,dt,around.locks,around.doors);
 if(liftCrossing(p,next)){p.moving=false;return 'lift';}
 const open=roomOpenTo(p,next.room,around.roomSettings);
 if(open&&allowed(p,next)){Object.assign(p,next);return 'ok';}
 stepPlayer(p,{x:0,z:0},dt,around.locks,around.doors);p.moving=false;return open?'waiting':'refused';
}
export const takeStep=(p:Player,s:Step,around:Surroundings,allowed?:(p:Player,next:Player)=>boolean)=>{if(s[2]&JUMP&&!p.inElevator)jumpPlayer(p);return walk(p,inputOf(s),seconds(s),around,allowed);};

type Queue={list:{n:number;step:Step}[];/** Seconds waiting in the list. */time:number;/** Seconds this person may still walk: grows with the clock, so nobody walks faster than time passes. */budget:number;/** The last step that was dealt with, and the last one that came in. */ack:number;seen:number;/** Time that has passed but is not walked yet: shorter than the next step. */credit:number;/** How long the person has been standing still, waiting at a door, or without news. */idle:number;held:number;silent:number};
const LONGEST_WAIT=2,MOST_BUDGET=1,SMOOTHING=.08;
/** The server's side: the steps of one person that still have to be taken. */
export class StepQueue{
 private q:Queue={list:[],time:0,budget:.3,ack:0,seen:0,credit:0,idle:1,held:0,silent:0};
 /** Where others should see this person: a little into the next step, so an even walk also looks even. */
 ahead:{x:number;z:number;y:number}|null=null;
 get ack(){return this.q.ack;}
 add(data:Steps){const q=this.q;if(!whole(data.n,1e9)||data.n<1||data.s.length>60)return;
  data.s.forEach((step,i)=>{const n=data.n+i;if(n<=q.seen||!validStep(step))return;q.seen=n;q.list.push({n,step});q.time+=seconds(step);});
  while(q.list.length&&(q.time>LONGEST_WAIT||q.list.length>150))this.skip();}
 private skip(){const first=this.q.list.shift()!;this.q.time-=seconds(first.step);this.q.ack=first.n;}
 /** Everything that is waiting is dropped, for somebody who may not walk now. */
 drop(){while(this.q.list.length)this.skip();}
 /**
  * The steps for this tick, handed to `take` one at a time. A short reserve is kept while walking, so that others see an
  * even walk although the steps arrive in bunches. `take` may say 'waiting' (a door that is changing over): the same step is
  * tried again next time, for a second and a half at most.
  */
 run(p:Player,dt:number,take:(step:Step)=>'ok'|'lift'|'refused'|'waiting'|'stop',fall:(dt:number)=>void,peek:(p:Player,step:Step)=>void){const q=this.q;this.ahead=null;q.budget=Math.min(MOST_BUDGET,q.budget+dt);
  if(!q.list.length){q.credit=0;q.silent+=dt;q.idle+=dt;if(!p.grounded&&!p.inElevator&&q.silent>.3)fall(dt);if(q.silent>.4)p.moving=false;return;}
  q.silent=0;if(q.idle>0){if(q.time<.045&&q.idle<100){q.idle=100;return;}q.idle=0;}
  q.credit+=dt+Math.max(0,q.time-dt-SMOOTHING)*.25;
  for(let taken=0;q.list.length&&taken<12;taken++){const{n,step}=q.list[0],length=seconds(step);if(length>q.budget){q.credit=0;return;}if(length>q.credit+.001)break;
   const before={...p},result=take(step);
   if(result==='waiting'){q.held+=dt;if(q.held<1.5){Object.assign(p,before,{moving:false});q.credit=0;return;}}else q.held=0;
   q.list.shift();q.time=Math.max(0,q.time-length);q.budget-=length;q.credit=Math.max(0,q.credit-length);q.ack=n;if(result==='stop')return;}
  const next=q.list[0]?.step,part=Math.round(q.credit*10000);
  if(next&&part>5&&part<=next[4]&&!q.held&&!p.inElevator){const v={...p};peek(v,[next[0],next[1],next[2],next[3],part]);this.ahead={x:v.x,z:v.z,y:v.y};}
 }
}
export const ownPlace=(p:Player,ack:number):Own=>[ack,Math.round(p.x*1000),Math.round(p.z*1000),Math.round(p.y*1000),Math.round(p.vy*1000),p.grounded?1:0];
