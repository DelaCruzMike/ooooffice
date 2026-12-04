import test from 'node:test';
import assert from 'node:assert/strict';
import {IT_ROOMS,NEW_FURNITURE,NEW_SEATS,IT_BEDS,floorConfig,floorCanStand,floorRoomAt,floorGroundHeight,resolveVoice} from '../shared/building';
import {ACTIVITIES,DEFAULT_AVATAR,entrance,stepPlayer,newLocks,newDoors,type ActivityGames} from '../shared/world';
import {OfficeEngine} from '../shared/engine';
import {LocalPreview} from '../src/preview';

const player=(e:OfficeEngine,id:string,floor:'1'|'3')=>Object.assign(e.add(id,id,id,DEFAULT_AVATAR,'owner','IT'),{floor});
test('new IT plan retains room identities, adjacent EAs, open commons and full-size amenities',()=>{
 assert.equal(IT_ROOMS.length,15);assert.equal(IT_ROOMS.find(r=>r.id==='it-common')!.enclosed,false);
 const krams=IT_ROOMS.find(r=>r.id==='it-krams')!,gus=IT_ROOMS.find(r=>r.id==='it-augustine')!;
 assert.equal(krams.x,gus.x);assert.equal(gus.z-krams.z-(krams.d+gus.d)/2,0);
 for(const id of ['it-manager','it-krams','it-augustine'])assert.equal(NEW_SEATS.filter(s=>s.room===id&&s.id.includes('-guest-')).length,2);
 assert.equal(NEW_FURNITURE.filter(f=>f.room==='it-pantry'&&f.kind==='canteen').length,6);
 assert.equal(NEW_SEATS.filter(s=>s.room==='it-pantry').length,24);
 assert.equal(NEW_SEATS.filter(s=>s.room==='it-meeting-small').length,8);
 assert.equal(NEW_SEATS.filter(s=>s.room==='it-auditorium').length,50);
 assert.equal(new Set(NEW_SEATS.filter(s=>s.room==='it-auditorium').map(s=>s.y)).size,5);
 assert.equal(NEW_SEATS.filter(s=>s.room==='it-cctv').length,2);
 const veranda=IT_ROOMS.find(r=>r.id==='it-veranda')!;assert.deepEqual([veranda.w,veranda.d],[6,18]);
 assert.ok(NEW_FURNITURE.some(f=>f.room==='it-veranda'&&f.kind==='ashtrayBin'));
 assert.ok(NEW_FURNITURE.some(f=>f.kind==='locker'&&Math.hypot(f.x-floorConfig('1').landing.x,f.z-floorConfig('1').landing.z)<8));
 for(const r of IT_ROOMS)assert.ok(NEW_FURNITURE.some(f=>f.room===r.id&&f.kind==='bin'),r.id);
});
test('every IT room, seat, bed and game has a walkable approach from the elevator',()=>{
 const start=floorConfig('1').spawn,step=.5,key=(x:number,z:number)=>`${x},${z}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'1')&&floorGroundHeight(p,'1')-floorGroundHeight(q[i],'1')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 for(const r of IT_ROOMS)assert.ok(q.some(p=>floorRoomAt(p,'1')===r.id),r.id);
 for(const s of NEW_SEATS)assert.ok(q.some(p=>floorRoomAt(p,'1')===s.room&&Math.hypot(p.x-s.x,p.z-s.z)<1.25),s.id);
 for(const b of IT_BEDS)assert.ok(q.some(p=>Math.hypot(p.x-b.exit.x,p.z-b.exit.z)<.4),b.id);
 for(const a of ACTIVITIES.filter(a=>a.room==='it-common'))assert.ok(q.some(p=>floorRoomAt(p,'1')===a.room&&Math.hypot(p.x-a.position.x,p.z-a.position.z)<.75),a.id);
});
test('every IT seat can be used and exited without trapping the player',()=>{
 const e=new OfficeEngine(true),p=player(e,'tester','1');for(const s of NEW_SEATS){Object.assign(p,{x:s.x,z:s.z,room:s.room,y:s.y,seat:null,bed:null});e.action(p.id,'seat',{id:s.id});assert.equal(p.seat,s.id);e.action(p.id,'stand',{});assert.equal(p.seat,null,s.id);assert.ok(floorCanStand(p,'1'),s.id);assert.equal(floorRoomAt(p,'1'),s.room);}
});
test('IT games use independent floor state, and remote game actions are rejected',()=>{
 const pick=(g:ActivityGames,kind:string,id:string)=>kind==='darts'?g.darts[id]:kind==='pool'?g.pool[id]:g[kind as 'chess'];
 for(const kind of ['pool','bowling','chess','connect4','darts']){const e=new OfficeEngine(true),it=player(e,'it','1'),sm=player(e,'social','3'),a=ACTIVITIES.find(a=>a.kind===kind&&a.room==='it-common')!,b=ACTIVITIES.find(a=>a.kind===kind&&a.room==='lounge')!;
  Object.assign(it,a.position,{room:a.room});Object.assign(sm,b.position,{room:b.room});e.action(it.id,'game:join',{activity:a.id,mode:'solo'});e.action(sm.id,'game:join',{activity:b.id,mode:'solo'});
  const ig=e.snapshotFor(it.id).games,sg=e.snapshotFor(sm.id).games;
  assert.deepEqual(pick(ig,kind,a.id).players,['it']);assert.deepEqual(pick(sg,kind,b.id).players,['social']);
  e.action(it.id,'game:join',{activity:b.id,mode:'solo'});assert.deepEqual(pick(e.games,kind,b.id).players,['social']);
  e.remove(it.id);assert.deepEqual(pick(e.games,kind,b.id).players,['social']);}
});
test('commons stay public and closed glass rooms block entry and isolate voice',()=>{
 const e=new OfficeEngine(),p=player(e,'a','1');p.room='it-common';assert.match(resolveVoice(p,e.doors),/^1:proximity/);assert.equal(e.doors['it-common'],undefined);
 for(const id of ['it-krams','it-pantry','it-meeting-small','it-cctv']){const r=IT_ROOMS.find(r=>r.id===id)!,entry=entrance(r),dx=r.side==='west'?1:r.side==='east'?-1:0,dz=r.side==='north'?1:r.side==='south'?-1:0;Object.assign(p,{x:entry.x-dx,z:entry.z-dz,room:'1:hallway'});const doors=newDoors();doors[id].closed=true;for(let i=0;i<20;i++)stepPlayer(p,{x:dx,z:dz},.05,newLocks(),doors);assert.notEqual(p.room,id);p.room=id;assert.match(resolveVoice(p,doors),/private/);}
});
test('direct IT preview requires no account and starts on a clear commons position',()=>{
 const preview=new LocalPreview(DEFAULT_AVATAR,{floor:'1',room:'it-common'});assert.equal(preview.me.floor,'1');assert.equal(preview.me.room,'it-common');assert.equal(preview.me.role,'owner');assert.ok(floorCanStand(preview.me,'1'));const before=preview.me.z;preview.step(.05,{x:0,z:1});assert.ok(preview.me.z>before);
});

test('occupants can leave a closed IT room and meeting locks do not trap them',()=>{const e=new OfficeEngine(),p=player(e,'inside','1'),r=IT_ROOMS.find(r=>r.id==='it-meeting-small')!,entry=entrance(r);Object.assign(p,{x:entry.x,z:entry.z+1,room:r.id});e.doors[r.id].closed=true;e.locks[r.id].locked=true;for(let i=0;i<20;i++){e.input(p.id,{x:0,z:-1});e.tick(.05);}assert.notEqual(p.room,r.id);assert.equal(e.doors[r.id].closed,false);});

 test('revision keeps touching cubicle rows and usable server workstation and storage aisle',()=>{for(const id of ['it-engineering','it-employees']){const desks=NEW_FURNITURE.filter(f=>f.room===id&&f.kind==='cubicle'&&f.rotation===0).sort((a,b)=>a.x-b.x);assert.equal(desks.length,7);for(let i=1;i<desks.length;i++)assert.equal(desks[i].x-desks[i-1].x,(desks[i].w+desks[i-1].w)/2);}assert.equal(NEW_SEATS.filter(s=>s.room==='it-server'&&s.kind==='desk').length,1);assert.equal(NEW_FURNITURE.filter(f=>f.room==='it-storage'&&f.kind==='stockShelf').length,11);const store=IT_ROOMS.find(r=>r.id==='it-storage')!;for(let z=store.z+1.5;z<store.z+4.6;z+=.25)assert.ok(floorCanStand({x:store.x,z},'1'));for(const side of[-1,1])for(let z=store.z-3.5;z<store.z+4.6;z+=.25)assert.ok(floorCanStand({x:store.x+side*1.7,z},'1'),`storage side aisle ${z}`);assert.equal(NEW_FURNITURE.filter(f=>f.kind==='lockerBench').length,2);assert.ok(NEW_FURNITURE.some(f=>f.kind==='bandCorner'));assert.ok(NEW_FURNITURE.some(f=>f.kind==='hyeriStandee'));});
