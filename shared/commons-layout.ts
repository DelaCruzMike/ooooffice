import type {Activity,Furniture,OfficeRoom,Seat} from './world.js';
import {IT_COMMONS} from './it-plan.js';

// Layouts first built for the IT floor and now shared by every department floor. Everything is relative to the
// room, so a floor only has to say which room is its Commons or meeting room.
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
const SOFA_SHIFT=2.5;
type Add=(kind:string,dx:number,dz:number,w:number,d:number,h:number,extra?:Partial<Furniture>)=>void;

/**
 * Commons: sofas in a U open toward the TV (the screen-facing sofa moves behind the coffee table), two pool tables
 * side by side in the middle, Connect Four beside the chess table, a TV stand, a dart stand, plants and a bin.
 */
export function arrangeCommons(r:OfficeRoom,furniture:Furniture[],seats:Seat[],add:Add){
 const mine=furniture.filter(f=>f.room===r.id),own=seats.filter(s=>s.room===r.id);
 const back=mine.find(f=>f.kind==='sofa'&&f.w>f.d)!,dz=r.z+IT_COMMONS.backSofa.z-back.z;back.z+=dz;back.w=6;for(const s of own.filter(s=>s.id.includes('-sofa-0-')))s.z+=dz;
 // The whole seating group (U of sofas and coffee table) sits 2.5 m nearer the TV.
 for(const f of mine.filter(f=>f.kind==='sofa'||f.kind==='table'))f.z-=SOFA_SHIFT;for(const s of own.filter(s=>s.id.includes('-sofa-')))s.z-=SOFA_SHIFT;
 // The shared standard keeps a single pool table; the second one is added here.
 Object.assign(mine.find(f=>f.kind==='billiards')!,{x:r.x+IT_COMMONS.poolTable.x,z:r.z+IT_COMMONS.poolTable.z,w:4,d:2.15});
 add('billiards',IT_COMMONS.secondPoolTable.x,IT_COMMONS.secondPoolTable.z,4,2.15,.95);
 const c4=mine.find(f=>f.kind==='connect4')!,cx=r.x+IT_COMMONS.connect4.x,cz=r.z+IT_COMMONS.connect4.z;Object.assign(c4,{x:cx,z:cz,w:1.2,d:1.9});
 own.filter(s=>s.id.includes('connect4')).forEach((s,i)=>Object.assign(s,{x:cx+(i?1.3:-1.3),z:cz,rotation:i?-Math.PI/2:Math.PI/2}));
 add('tvStand',-10,-8.55,5.4,.3,1.2,{solid:false});add('planter',-14,-8,.65,.65,1.2);add('planter',14,-8,.65,.65,1.2);add('bin',14,8,.6,.6,.8);add('dartStand',14.9,-6,.12,.8,2.4);
}

/** The Commons games that go with arrangeCommons: Connect Four beside chess, and both pool tables playable. */
export function arrangeCommonsGames(r:OfficeRoom,activities:Activity[],prefix:string){
 const c4=activities.find(a=>a.id===`${prefix}connect4-commons`)!,b={x:r.x+IT_COMMONS.connect4.x,z:r.z+IT_COMMONS.connect4.z};Object.assign(c4,{board:b,position:{x:b.x-1.3,z:b.z}});
 const pool=activities.find(a=>a.id===`${prefix}pool-commons`)!,t={x:r.x+IT_COMMONS.poolTable.x,z:r.z+IT_COMMONS.poolTable.z},t2={x:r.x+IT_COMMONS.secondPoolTable.x,z:r.z+IT_COMMONS.secondPoolTable.z};
 Object.assign(pool,{board:t,position:{x:t.x+2.7,z:t.z},name:'South table'});
 if(!activities.some(a=>a.id===`${prefix}pool-commons-2`))activities.splice(activities.indexOf(pool),0,{...pool,id:`${prefix}pool-commons-2`,board:t2,position:{x:t2.x+2.7,z:t2.z},name:'North table'});
}

/** Meeting room: a wide projection screen instead of the printed panel, and the cabinet in the back corner facing the table. */
export function arrangeMeeting(r:OfficeRoom,furniture:Furniture[]){const back=r.side==='north'?1:-1;
 for(const f of furniture.filter(f=>f.room===r.id)){
  if(f.kind==='cabinet')Object.assign(f,{x:r.x+flush(-r.w/2,.35),z:r.z+flush(back*r.d/2,.75),w:.7,d:1.5,rotation:Math.PI/2});
  if(f.kind==='screen')Object.assign(f,{id:f.id.replace('-screen-','-projectionScreen-'),kind:'projectionScreen',w:6,h:2.6});
 }}
