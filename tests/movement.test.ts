import test from 'node:test';
import assert from 'node:assert/strict';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR,SPRINT_SPEED,entrance,type MoveInput,type Player} from '../shared/world';
import {allRooms,floorCanStand,floorConfig,floorRoomAt,type FloorId} from '../shared/building';
import {SnapshotDiffer,applyPatch} from '../shared/sync';
import {StepQueue,validStep} from '../shared/movement';
import {Prediction} from '../src/prediction';

/** One browser and one server with a phone-like connection between them (0.13-0.21 s each way, updates ten times a second). */
function link(fps:number,floor:FloorId,at:{x:number;z:number},seed=7){const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const e=new OfficeEngine(),s=e.add('a','a','a',DEFAULT_AVATAR,'owner','X');Object.assign(s,{floor,floors:['1','2','3','4'],...at,room:floorRoomAt(at,floor)});
 const c=new Prediction(),d=new SnapshotDiffer();let view=structuredClone(e.snapshotFor('a'));d.diff(view);c.update(view,'a',e.own('a'),true);
 const up:{at:number;m:string}[]=[],down:{at:number;m:string}[]=[];let t=0,tick=0,n=0,told='',lastUp=0,lastDown=0;
 return {e,s,c,get t(){return t;},frame(i:MoveInput){t+=1000/fps;const v=c.step(1/fps,i)!,m=c.take(t);if(m)up.push({at:lastUp=Math.max(lastUp,t+130+rnd()*80),m:JSON.stringify(m)});
  while(tick<=t){while(up.length&&up[0].at<=tick)e.input('a',JSON.parse(up.shift()!.m));e.tick(.05);tick+=50;if(++n%2===0){const own=e.own('a')!,p=d.diff(e.snapshotFor('a'))??{updates:[],motion:[],removed:[]};if(String(own)!==told){told=String(own);p.you=own;}down.push({at:lastDown=Math.max(lastDown,tick+130+rnd()*80),m:JSON.stringify(p)});}}
  while(down.length&&down[0].at<=t){const p=JSON.parse(down.shift()!.m);view=applyPatch(view,p);c.update(view,'a',p.you);}
  return v;}};}
/** Somewhere on this floor with nothing within two and a half metres. */
function openFloor(floor:FloorId){const b=floorConfig(floor).bounds;for(let x=b.x-b.w/2;x<b.x+b.w/2;x++)for(let z=b.z-b.d/2;z<b.z+b.d/2;z++){let ok=Boolean(floorRoomAt({x,z},floor));for(let r=0;r<=2.7&&ok;r+=.3)for(let a=0;a<6.3&&ok;a+=.25)ok=floorCanStand({x:x+Math.cos(a)*r,z:z+Math.sin(a)*r},floor);if(ok)return {x,z};}throw new Error('no open floor');}
const RUN=(t:number):MoveInput=>({x:Math.sin(t/250),z:Math.cos(t/250),sprint:true}),STILL:MoveInput={x:0,z:0};

test('stopping after a run: you stay exactly where you stopped, on slow and fast phones and computers',()=>{
 for(const fps of [14,30,60,120])for(let seed=1;seed<6;seed++){const o=openFloor('4'),l=link(fps,'4',{x:o.x-2.1,z:o.z},seed*97);let before:Player|undefined,rest:Player|undefined;
  while(l.t<1600){const v=l.frame(RUN(l.t));if(before)assert.ok(Math.hypot(v.x-before.x,v.z-before.z)<SPRINT_SPEED/fps*1.05,`${fps} fps: a sudden jump while running`);before=v;}
  const stop=l.t;while(l.t<4000){const v=l.frame(STILL);if(l.t-stop>2.5*1000/fps){rest??=v;assert.ok(Math.hypot(v.x-rest.x,v.z-rest.z)<.002,`${fps} fps: moved after stopping`);assert.equal(v.moving,false);}}
  assert.ok(Math.hypot(l.s.x-rest!.x,l.s.z-rest!.z)<.002,'the server has you in the same spot');assert.equal(l.s.moving,false);}
});

test('jumping while running: up and forward at once, and the server sees the same jump',()=>{
 const o=openFloor('4'),l=link(60,'4',{x:o.x-2.1,z:o.z});while(l.t<600)l.frame(RUN(l.t));l.c.jump();
 let top=0,way=0,seen=0,last=l.frame(RUN(l.t));const floorY=l.s.y;while(l.t<1600){const v=l.frame(RUN(l.t));top=Math.max(top,v.y-floorY);seen=Math.max(seen,l.s.y-floorY);if(v.y>floorY+.05){assert.equal(v.grounded,false);way+=Math.hypot(v.x-last.x,v.z-last.z);}last=v;}
 assert.ok(top>.6&&top<.9,`jumped ${top.toFixed(2)} m`);assert.ok(Math.abs(seen-top)<.08,`others saw ${seen.toFixed(2)} m`);assert.ok(way>3,`kept running: ${way.toFixed(1)} m in the air`);assert.ok(last.grounded);
 // Standing still works as before, and a second press in the air does nothing.
 while(l.t<2400)l.frame(STILL);l.c.jump();let v=l.frame(STILL),high=0;for(let i=0;i<20;i++){l.c.jump();v=l.frame(STILL);high=Math.max(high,v.y-floorY);}while(l.t<4000)v=l.frame(STILL);assert.ok(high<.9);assert.ok(v.grounded&&Math.abs(v.y-floorY)<.01);
});

test('when the server decides otherwise the picture glides to the right place instead of jumping',()=>{
 const o=openFloor('4'),l=link(60,'4',{x:o.x-2.1,z:o.z});while(l.t<800)l.frame(RUN(l.t));
 l.s.x-=1;let before=l.frame(STILL),big=0;while(l.t<2500){const v=l.frame(STILL);big=Math.max(big,Math.hypot(v.x-before.x,v.z-before.z));before=v;}
 assert.ok(big<.25,`largest hop ${big.toFixed(2)} m`);assert.ok(Math.hypot(l.s.x-before.x,l.s.z-before.z)<.01,'ends where the server has you');
});

test('a door that closes in front of you, and a chair, leave both sides agreeing',()=>{
 const room=allRooms().find(r=>r.id==='social')!,door=entrance(room),l=link(60,'3',{x:door.x,z:door.z+(room.side==='south'?1.6:-1.6)});const inward=Math.sign(room.z-l.s.z);
 l.e.doors.social.closed=true;const other=l.e.add('b','b','b',DEFAULT_AVATAR,'member','X');Object.assign(other,{floor:'3',room:'social',x:room.x,z:room.z});
 let v=l.frame(STILL);while(l.t<2500)v=l.frame({x:0,z:inward});assert.notEqual(l.s.room,'social');while(l.t<3500)v=l.frame(STILL);assert.ok(Math.hypot(l.s.x-v.x,l.s.z-v.z)<.01);
 l.s.seat='a-chair';while(l.t<4000)v=l.frame(STILL);const seated={x:v.x,z:v.z};while(l.t<4500)v=l.frame({x:0,z:-inward,sprint:true});assert.deepEqual({x:v.x,z:v.z},seated,'sitting people do not slide off');
});

test('nobody can walk faster than time passes, or send nonsense',()=>{
 const o=openFloor('4'),e=new OfficeEngine(),p=e.add('a','a','a',DEFAULT_AVATAR,'owner','X');Object.assign(p,{floor:'4',floors:['4'],x:o.x-2,z:o.z,room:floorRoomAt(o,'4')});
 let way=0,n=1,x=p.x,z=p.z;for(let t=0;t<40;t++){for(let k=0;k<4;k++){e.input('a',{n,s:Array.from({length:20},(_,i)=>[Math.round(Math.sin(t+i)*1000),Math.round(Math.cos(t+i)*1000),1,null,1000])});n+=20;}e.tick(.05);way+=Math.hypot(p.x-x,p.z-z);x=p.x;z=p.z;}
 assert.ok(way<=SPRINT_SPEED*(2+1.05),`${way.toFixed(1)} m in two seconds`);
 for(const bad of [null,[],[1,2,3],[2000,0,0,null,300],[0,0,4,null,300],[0,0,0,null,0],[0,0,0,null,-5],[0,0,0,null,1e9],[NaN,0,0,null,300],[.5,0,0,null,300],[0,0,0,'x',300],['0',0,0,null,300]])assert.equal(validStep(bad),false,JSON.stringify(bad));
 const q=new StepQueue(),s=[0,1000,0,null,333] as [number,number,number,null,number];q.add({n:1,s:[s,s]});q.add({n:1,s:[s,s]});q.add({n:-4,s:[s]});q.add({n:2.5,s:[s]});q.drop();assert.equal(q.ack,2,'steps count once');
 e.input('nobody',{n:1,s:[s]});assert.equal(e.steps.has('nobody'),false);
});

test('the lift: closed doors stop you on both sides, open doors let you walk in and out',()=>{
 const f=floorConfig('4'),l=link(60,'4',{x:f.landing.x+2,z:f.landing.z});l.e.elevator.state.floor='G';l.e.elevator.state.phase='idle';
 let v=l.frame(STILL);while(l.t<2000)v=l.frame({x:-1,z:0});assert.equal(l.s.inElevator,false);while(l.t<3000)v=l.frame(STILL);assert.ok(v.x>=f.landing.x+.69&&Math.abs(v.x-l.s.x)<.01,'stopped at the closed doors');
 l.e.elevator.state.floor='4';l.e.elevator.open();while(l.t<3700)l.frame(STILL);while(l.t<4300)v=l.frame({x:-1,z:0});assert.equal(l.s.inElevator,true);while(l.t<4900)v=l.frame(STILL);assert.equal(v.inElevator,true);
 const at=v.x;while(l.t<5300)v=l.frame({x:1,z:0});assert.ok(v.x>at+.2,'walking about in the lift');
 while(l.t<7200&&l.s.inElevator)v=l.frame({x:0,z:1});assert.equal(l.s.inElevator,false,'walked out');while(l.t<8000)v=l.frame(STILL);assert.equal(v.inElevator,false);assert.ok(Math.hypot(v.x-l.s.x,v.z-l.s.z)<.01);
});
