import test from 'node:test';
import assert from 'node:assert/strict';
import {LOBBY_FURNITURE,LOBBY_SEATS,LOBBY_LAYOUT} from '../shared/lobby';
import {floorCanStand,floorConfig,floorRoomAt} from '../shared/building';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR,SPRINT_SPEED,stepPlayer,newDoors,newLocks,type Vec} from '../shared/world';
import {LocalPreview} from '../src/preview';

let reachable:Vec[]|undefined;
function lobbyReachable(){
 if(reachable)return reachable;
 const start=floorConfig('G').spawn,step=.25,seen=new Set(['0,0']),grid=[[0,0]];
 const point=([ix,iz]:number[])=>({x:start.x+ix*step,z:start.z+iz*step});
 for(let i=0;i<grid.length;i++)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const cell=[grid[i][0]+dx,grid[i][1]+dz],key=cell.join(',');
  if(!seen.has(key)&&floorCanStand(point(cell),'G')){seen.add(key);grid.push(cell);}
 }
 return reachable=grid.map(point);
}
function approach(p:Vec,distance=1.25){return lobbyReachable().find(v=>Math.hypot(v.x-p.x,v.z-p.z)<distance);}

test('hotel lobby keeps the center route clear from arrival to elevator and furniture inside the building',()=>{
 const {spawn,landing,bounds}=floorConfig('G');
 for(let i=0;i<=120;i++)for(const x of[-.6,0,.6]){
  const z=spawn.z+(landing.z-spawn.z)*i/120;
  assert.ok(floorCanStand({x,z},'G'),`central path ${x},${z}`);
 }
 for(const f of LOBBY_FURNITURE){
  assert.ok(Math.abs(f.x-bounds.x)+f.w/2<=bounds.w/2+.001,`${f.id} exceeds side walls`);
  assert.ok(Math.abs(f.z-bounds.z)+f.d/2<=bounds.d/2+.001,`${f.id} exceeds front/rear walls`);
 }
 const reception=LOBBY_FURNITURE.find(f=>f.kind==='reception')!,back=bounds.z-bounds.d/2;
 assert.ok(reception.z-reception.d/2-back<.12,'reception has no rear passage');
 assert.ok(LOBBY_FURNITURE.find(f=>f.kind==='cocktailBar')!.x>0,'bar is left in arrival view');
 assert.ok(LOBBY_FURNITURE.find(f=>f.kind==='aquarium')!.x<0,'aquarium is right in arrival view');
});

test('people start with room for the camera behind them, clear of the entrance and the security gate',()=>{
 const {spawn}=floorConfig('G'),gate=LOBBY_LAYOUT.securityCheck;
 for(let back=0;back<=3.5;back+=.1)for(const x of[-.4,0,.4])assert.ok(floorCanStand({x:spawn.x+x,z:spawn.z+back},'G'),`${back.toFixed(1)} m behind the start is blocked`);
 assert.ok(gate.z-(spawn.z+3.5)>.2,'the camera starts in front of the gate, not inside it');
});

test('hotel seats, reception, bar, aquarium, coffee and elevator all have connected approaches',()=>{
 const reception=LOBBY_FURNITURE.find(f=>f.kind==='reception')!,bar=LOBBY_FURNITURE.find(f=>f.kind==='cocktailBar')!,aquarium=LOBBY_FURNITURE.find(f=>f.kind==='aquarium')!;
 const coffee=LOBBY_FURNITURE.find(f=>/coffee/i.test(f.kind));assert.ok(coffee,'coffee station');
 for(const s of LOBBY_SEATS)assert.ok(approach(s),s.id);
 for(const [label,p] of [
  ['reception',{x:reception.x,z:reception.z+reception.d/2+.5}],
    ['aquarium',{x:aquarium.x+aquarium.w/2+.5,z:aquarium.z}],
  ['coffee',LOBBY_LAYOUT.coffee],
  ['elevator',LOBBY_LAYOUT.landing],
 ] as const)assert.ok(approach(p,.4),label);
 assert.ok(lobbyReachable().some(p=>p.x<bar.x-bar.w/2&&p.x>bar.x-bar.w/2-1&&Math.abs(p.z-bar.z)<bar.d/2),'bar counter approach');
});

test('unoccupied hotel benches and bar stools can be reached, used and exited',()=>{
 const e=new OfficeEngine(true),p=e.add('visitor','visitor','Visitor',DEFAULT_AVATAR,'owner','Team');
 const reserved=new Set(e.npcs.states.flatMap(n=>n.seat?[n.seat]:[]));
 for(const s of LOBBY_SEATS.filter(s=>!reserved.has(s.id))){
  const pos=approach(s);assert.ok(pos,s.id);
  Object.assign(p,{floor:'G',...pos,room:'G:hallway',y:0,seat:null,bed:null});
  e.action(p.id,'seat',{id:s.id});assert.equal(p.seat,s.id);
  e.action(p.id,'stand',{});assert.equal(p.seat,null,s.id);
  assert.ok(floorCanStand(p,'G'),s.id);assert.equal(floorRoomAt(p,'G'),'G:hallway');
 }
});

test('the two seated bar guests reserve their stools against player claims',()=>{
 const e=new OfficeEngine(true),p=e.add('visitor','visitor','Visitor',DEFAULT_AVATAR,'owner','Team');
 const guests=e.npcs.states.filter(n=>n.floor==='G'&&n.seat);
 assert.deepEqual(guests.map(n=>n.seat).sort(),['lobby-stool--7.8-seat','lobby-stool--5.2-seat'].sort());
 for(const guest of guests){
  const s=LOBBY_SEATS.find(s=>s.id===guest.seat);assert.ok(s,guest.name);
  const pos=approach(s);assert.ok(pos,s.id);
  Object.assign(p,{floor:'G',...pos,room:'G:hallway',y:0,seat:null,bed:null});
  e.action(p.id,'seat',{id:s.id});assert.equal(p.seat,null,guest.name);
  assert.equal(guest.x,s.x);assert.equal(guest.z,s.z);assert.equal(guest.y,s.y);
 }
});

test('no-login lobby preview starts clear and uses the shared faster sprint speed',()=>{
 const preview=new LocalPreview(DEFAULT_AVATAR,{floor:'G'});assert.equal(preview.me.floor,'G');assert.ok(floorCanStand(preview.me,'G'));
 const before=preview.me.z;stepPlayer(preview.me,{x:0,z:-1,sprint:true},.1,newLocks(),newDoors());assert.ok(Math.abs(before-preview.me.z-SPRINT_SPEED*.1)<1e-8);
});
