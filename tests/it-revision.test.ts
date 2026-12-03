import test from 'node:test';
import assert from 'node:assert/strict';
import {IT_ROOMS,NEW_FURNITURE,floorCanStand,floorConfig,floorRoomAt,floorWalls,liftFacing,type FloorId} from '../shared/building';
import {newDoors,type Furniture} from '../shared/world';

const room=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
/** Convert a point in the lift's own frame (+z out of the doors, +x to the car's right) to floor coordinates. */
const liftPoint=(floor:FloorId,x:number,z:number)=>{const l=floorConfig(floor).landing;return liftFacing(floor)==='east'?{x:l.x+z,z:l.z-x}:{x:l.x+x,z:l.z+z};};

test('nobody can stand inside the elevator surround on any floor; the doorway stays open',()=>{
 for(const floor of ['G','1','2','4'] as FloorId[]){
  for(const side of[-1,1])for(const z of[-.3,0,.3])assert.equal(floorCanStand(liftPoint(floor,side*2,z),floor),false,`${floor} surround ${side} ${z}`);
  assert.ok(floorCanStand(liftPoint(floor,0,0),floor),`${floor} doorway`);assert.ok(floorCanStand(liftPoint(floor,0,1),floor),`${floor} landing apron`);
 }
});

test('the Commons sits behind glass with a walkway at least three people wide to every office',()=>{
 const c=room('it-common'),gap=(a:number,b:number)=>Math.abs(a-b);
 assert.equal(c.enclosed,false);assert.ok(c.walled);assert.equal(newDoors()['it-common'],undefined);
 for(const id of ['it-manager','it-lead'])assert.ok(gap(c.x-c.w/2,room(id).x+room(id).w/2)>=2.4,id);
 for(const id of ['it-krams','it-augustine'])assert.ok(gap(room(id).x-room(id).w/2,c.x+c.w/2)>=2.4,id);
 // Walls stand on all four sides, and every opening can be walked through.
 const walls=floorWalls('1');for(const [x,z] of [[c.x-6,c.z-c.d/2],[c.x-6,c.z+c.d/2],[c.x-c.w/2,c.z+3],[c.x+c.w/2,c.z-3]])assert.ok(walls.some(w=>Math.abs(w.x-x)<=w.w/2+.01&&Math.abs(w.z-z)<=w.d/2+.01),`wall at ${x},${z}`);
 for(const o of c.openings!){const horizontal=o.side==='north'||o.side==='south',edge=o.side==='north'?c.z-c.d/2:o.side==='south'?c.z+c.d/2:o.side==='west'?c.x-c.w/2:c.x+c.w/2,inward=o.side==='north'||o.side==='west'?1:-1;
  for(const step of[-.6,0,.6]){const p=horizontal?{x:c.x+o.offset,z:edge+step*inward}:{x:edge+step*inward,z:c.z+o.offset};assert.ok(floorCanStand(p,'1'),`${o.side} opening ${step}`);}}
});

test('the veranda is an open-air pass-through between the north and south corridors',()=>{
 const v=room('it-veranda');assert.equal(newDoors()['it-veranda'],undefined);
 for(const z of[v.z-v.d/2-.6,v.z-v.d/2,v.z-v.d/2+.6,v.z+v.d/2-.6,v.z+v.d/2,v.z+v.d/2+.6])assert.ok(floorCanStand({x:v.x,z},'1'),`pathway ${z}`);
 assert.equal(floorRoomAt({x:v.x,z:v.z+v.d/2+1},'1'),'1:hallway');assert.ok(floorCanStand({x:room('it-meeting-small').x,z:v.z+v.d/2+1.5},'1'));
});

test('cabinets and printers stand against a wall with their fronts facing into the room',()=>{
 const pieces=NEW_FURNITURE.filter(f=>['cabinet','printer'].includes(f.kind)&&f.room.startsWith('it-'));assert.ok(pieces.length>=9);
 const front=(f:Furniture)=>({x:Math.sin(f.rotation||0),z:Math.cos(f.rotation||0)});
 for(const f of pieces){const r=room(f.room),dir=front(f);
  assert.ok(dir.x*(r.x-f.x)+dir.z*(r.z-f.z)>0,`${f.id} faces the room`);
  const back=Math.abs(dir.x)>.5?Math.abs(f.x-Math.sign(dir.x)*f.w/2-(r.x-Math.sign(dir.x)*(r.w/2-.09))):Math.abs(f.z-Math.sign(dir.z)*f.d/2-(r.z-Math.sign(dir.z)*(r.d/2-.09)));
  assert.ok(back<.02,`${f.id} back is flush (${back.toFixed(3)} m)`);
 }
 // Workroom cabinets and printers sit tight in the corners: no gap behind or beside them.
 for(const f of pieces.filter(f=>['it-engineering','it-employees'].includes(f.room))){const r=room(f.room);assert.ok(Math.abs(Math.abs(f.x-r.x)+f.w/2-(r.w/2-.09))<.02,`${f.id} side is flush`);}
});

test('workrooms carry a big team bulletin board and the meeting room a projection screen',()=>{
 for(const id of ['it-engineering','it-employees']){assert.ok(NEW_FURNITURE.some(f=>f.room===id&&f.kind==='bulletin'&&f.w>=6),id);assert.ok(!NEW_FURNITURE.some(f=>f.room===id&&f.kind==='tv'),id);}
 assert.ok(NEW_FURNITURE.some(f=>f.room==='it-meeting-small'&&f.kind==='projectionScreen'&&f.w>=6));assert.ok(!NEW_FURNITURE.some(f=>f.room==='it-meeting-small'&&f.kind==='screen'));
});
