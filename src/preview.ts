import {floorConfig,floorRooms,floorCanStand,floorRoomAt} from '../shared/building';
import { OfficeEngine } from '../shared/engine';
import { DEFAULT_AVATAR, ACTIVITIES, ROOMS, entrance, type Avatar, type MoveInput, type Player } from '../shared/world';
export const PREVIEW_ID='you-preview';
export class LocalPreview {
 engine=new OfficeEngine(true);
 constructor(avatar?:Avatar,options?:{floor?:import('../shared/building').FloorId;room?:string;crowd?:boolean;activity?:string;at?:string;time?:string;/** A row of people with different looks in front of you, to check the characters. */lineup?:boolean;/** Every floor open, as for someone signed in. Without it this is a visitor: the lobby only. */member?:boolean;/** Who that someone is: their role, department and permissions. */as?:Partial<Player>;/** The showroom: nothing this device remembers from an earlier preview. */fresh?:boolean}){
  // preview-time=HH:MM starts the office clock at that time of day (it then runs on in real time), to see any part of the staff's day.
  {const m=/^(\d{1,2}):(\d{2})$/.exec(options?.time??'');if(m){const start=Number(m[1])*60+Number(m[2]),from=Date.now();this.engine.npcs.clock=()=>(start+(Date.now()-from)/60000)%1440;}}
if(!options?.fresh)try{this.engine.roomSettings=JSON.parse(localStorage.getItem('ooooffice.rooms')||'{}');}catch{};this.engine.add(PREVIEW_ID,PREVIEW_ID,'You',avatar||DEFAULT_AVATAR,'member','Visitor');if(options?.member)this.admit(options.as);else Object.assign(this.me,{approved:false,floors:[]});this.engine.liftRefused=()=>{this.askedForLift=true;};
  const actors:Partial<Player>[]=[{id:'demo-1',name:'Alex · demo',x:-10,z:7,rotation:1.2,avatar:{...DEFAULT_AVATAR,skin:'#a56f50',shirt:'#cc9f79',style:'bun'}},{id:'demo-2',name:'Sam · demo',x:-17,z:3.5,rotation:.5,avatar:{...DEFAULT_AVATAR,shirt:'#8c9fba',hair:'#d4bd86',style:'bob'}},{id:'demo-3',name:'Jules · demo',x:-3,z:1.5,rotation:2.4,avatar:{...DEFAULT_AVATAR,shirt:'#bba3c7',accessory:'glasses'}}];
  for(const a of actors){const p=this.engine.add(a.id!,a.id!,a.name!,a.avatar!,'member','Demo');Object.assign(p,a);}
  if(!options?.fresh)try{this.engine.inventory=localStorage.getItem('ooooffice.inventory')||'';}catch{/* Preview also works when browser storage is unavailable. */}if(!options?.room&&!options?.activity&&!options?.crowd)this.engine.lobby(this.me);
  if(options?.floor){Object.assign(this.me,{floor:options.floor,...floorConfig(options.floor).spawn,rotation:options.floor==='1'?Math.PI/2:Math.PI,room:`${options.floor}:hallway`});}
  if(options?.room){const r=floorRooms(this.me.floor).find(r=>r.id===options.room);if(r){const e=entrance(r);const candidates=r.id==='it-common'?[{x:r.x,z:r.z+7}]:r.id==='lounge'?[{x:r.x+2,z:r.z+7.6}]:r.id==='smoking'?[{x:r.x-5.5,z:r.z}]:[{x:e.x,z:e.z+(r.side==='south'?-1.2:1.2)}];if(r.side==='east'||r.side==='west')candidates.splice(0,candidates.length,{x:e.x+(r.side==='east'?-1.2:1.2),z:e.z});const point=candidates.find(p=>floorCanStand(p,this.me.floor));if(point)Object.assign(this.me,point,{room:floorRoomAt(point,this.me.floor),rotation:r.id==='it-common'?Math.PI:r.side==='north'?0:r.side==='west'?Math.PI/2:r.side==='east'?-Math.PI/2:Math.PI});}}
  if(options?.activity){const a=ACTIVITIES.find(a=>a.id===options.activity);if(a){for(const dx of[0,.8,-.8,1.5,-1.5]){const point={x:a.position.x+dx,z:a.position.z};if(floorCanStand(point,this.me.floor)&&floorRoomAt(point,this.me.floor)===a.room){Object.assign(this.me,point,{room:a.room});break;}}}}
  // Development-only visual QA: ?preview-at=x,z,yawDegrees places you at an exact standable point.
  if(options?.at){const [x,z,yaw]=options.at.split(',').map(Number);const point={x,z};if(Number.isFinite(x)&&Number.isFinite(z)&&floorCanStand(point,this.me.floor))Object.assign(this.me,point,{room:floorRoomAt(point,this.me.floor),rotation:Number.isFinite(yaw)?yaw*Math.PI/180:this.me.rotation});}
  if(options?.lineup){const me=this.me,fx=Math.sin(me.rotation),fz=Math.cos(me.rotation),looks:Partial<Avatar>[]=[{style:'crop',skin:'#c68e68',shirt:'#4f6d7a',top:'polo'},{style:'bob',skin:'#d9a685',hair:'#5a3a2a',shirt:'#c98b7f',bottom:'jeans',cosmetics:{bottomStyle:'skirt',shoeStyle:'heels'}},{style:'curls',skin:'#8f5b3e',shirt:'#e0d9c8',top:'buttondown',accessory:'glasses',shoes:'office'},{style:'ponytail',skin:'#e0b090',hair:'#a8743c',shirt:'#7c6a9a',top:'hoodie',bottom:'shorts'},{style:'quiff',skin:'#b87d57',shirt:'#6d8f73',cosmetics:{outerwear:'blazer',facialHair:'beard'}},{style:'crop',skin:'#cf9a78',hair:'#1f1a18',shirt:'#d2a24c',cosmetics:{hairstyle:'long',topStyle:'sweater',headAccessory:'beanie'}}];
   looks.forEach((look,i)=>{const side=(i-2.5)*.95,name=['Miguel','Andrea','Noel','Tina','Paolo','Bea'][i],p=this.engine.add(`look-${i}`,`look-${i}`,`${name} · demo`,{...DEFAULT_AVATAR,...look},'member','Demo');Object.assign(p,{floor:me.floor,x:me.x+fx*2.8+fz*side,z:me.z+fz*2.8-fx*side,rotation:me.rotation+Math.PI,room:me.room});});}
  if(options?.crowd){for(let i=0;i<400&&this.engine.players.size<50;i++){const q={x:this.me.x+(i%20-10)*.72,z:this.me.z+(Math.floor(i/20)-10)*.72};if(!floorCanStand(q,'3')||floorRoomAt(q,'3')!=='lounge')continue;const id=`crowd-${i}`,p=this.engine.add(id,id,`Demo ${i}`,{...DEFAULT_AVATAR,shirt:['#7c8871','#8c9fba','#cc9f79','#bba3c7'][i%4]},'member','Demo');Object.assign(p,q,{room:'lounge'});}}

 }
 /** Set when a visitor walks into the lift; the page answers with the company picker. */
 askedForLift=false;
 admit(as:Partial<Player>={role:'owner',department:'Team'}){Object.assign(this.me,as,{approved:true});}
 get me(){return this.engine.players.get(PREVIEW_ID)!;}
 get snapshot(){return this.engine.snapshotFor(PREVIEW_ID);}
 step(dt:number,input:MoveInput){this.engine.input(PREVIEW_ID,input);this.engine.tick(dt);return this.me;}
 action(type:string,d:Record<string,unknown>){return this.engine.action(PREVIEW_ID,type,d);}
}
