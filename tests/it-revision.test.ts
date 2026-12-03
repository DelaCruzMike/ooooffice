import test from 'node:test';
import assert from 'node:assert/strict';
import {IT_ROOMS,NEW_FURNITURE,NEW_SEATS,floorCanStand,floorConfig,floorRoomAt,floorWalls,liftFacing,type FloorId} from '../shared/building';
import {ACTIVITIES,newDoors,type Furniture} from '../shared/world';

const room=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
/** Convert a point in the lift's own frame (+z out of the doors, +x to the car's right) to floor coordinates. */
const liftPoint=(floor:FloorId,x:number,z:number)=>{const l=floorConfig(floor).landing;return liftFacing(floor)==='east'?{x:l.x+z,z:l.z-x}:{x:l.x+x,z:l.z+z};};

test('nobody can stand inside the elevator surround on any floor; the doorway stays open',()=>{
 for(const floor of ['G','1','2','4'] as FloorId[]){
  for(const side of[-1,1])for(const z of[-.3,0,.3])assert.equal(floorCanStand(liftPoint(floor,side*2,z),floor),false,`${floor} surround ${side} ${z}`);
  assert.ok(floorCanStand(liftPoint(floor,0,0),floor),`${floor} doorway`);assert.ok(floorCanStand(liftPoint(floor,0,1),floor),`${floor} landing apron`);
 }
});

test('the Commons is open again, with a walkway at least three people wide to every office',()=>{
 const c=room('it-common'),gap=(a:number,b:number)=>Math.abs(a-b);
 assert.equal(c.enclosed,false);assert.ok(!c.walled);assert.equal(newDoors()['it-common'],undefined);
 for(const id of ['it-manager','it-lead'])assert.ok(gap(c.x-c.w/2,room(id).x+room(id).w/2)>=2.4,id);
 for(const id of ['it-krams','it-augustine'])assert.ok(gap(room(id).x-room(id).w/2,c.x+c.w/2)>=2.4,id);
 // No walls anywhere along the Commons edges: you can step straight in from the walkways and corridors.
 for(let t=-.45;t<=.45;t+=.15){for(const p of [{x:c.x+t*c.w,z:c.z-c.d/2},{x:c.x+t*c.w,z:c.z+c.d/2},{x:c.x-c.w/2,z:c.z+t*c.d},{x:c.x+c.w/2,z:c.z+t*c.d}])
  assert.ok(!floorWalls('1').some(w=>Math.abs(w.x-p.x)<=w.w/2&&Math.abs(w.z-p.z)<=w.d/2),`wall at ${p.x},${p.z}`);}
});

test('the manager and lead engineer face their doors; visitors enter behind the EA guest chairs',()=>{
 // Desks sit on the room's centre line facing the door wall; the manager's door is dead ahead, the lead's
 // door stays beside the sound lab, a couple of metres off the line.
 for(const id of ['it-manager','it-lead']){const r=room(id),seat=NEW_SEATS.find(s=>s.room===id&&s.kind==='desk')!,door={x:r.x+r.w/2,z:r.z+(r.doorOffset??0)};
  assert.equal(seat.z,r.z,`${id} desk is centred`);assert.ok(Math.abs(seat.rotation-Math.PI/2)<1e-9,`${id} faces the door wall`);assert.ok(Math.abs(door.z-seat.z)<=(id==='it-manager'?0:2.5),`${id} door near the desk axis`);
  assert.ok(NEW_FURNITURE.some(f=>f.room===id&&f.kind==='bookshelf'&&Math.abs(f.z-r.z)<.01),`${id} bookshelf centred behind the desk`);}
 const lead=room('it-lead'),bin=NEW_FURNITURE.find(f=>f.room==='it-lead'&&f.kind==='bin')!;assert.ok(Math.abs(bin.x-bin.w/2-(lead.x-lead.w/2+.09))<.02&&Math.abs(bin.z-bin.d/2-(lead.z-lead.d/2+.09))<.02,'lead bin tucked in the corner');
 for(const id of ['it-krams','it-augustine']){const r=room(id),door={x:r.x-r.w/2,z:r.z+(r.doorOffset??0)},seat=NEW_SEATS.find(s=>s.room===id&&s.kind==='desk')!,guests=NEW_SEATS.filter(s=>s.room===id&&s.id.includes('guest'));
  for(const g of guests)assert.ok(Math.hypot(g.x-door.x,g.z-door.z)<Math.hypot(seat.x-door.x,seat.z-door.z),`${id}: guests sit between the door and the desk`);
  assert.ok(Math.abs(seat.z-door.z)>2,`${id}: the door is not beside the desk`);}
 const lab=NEW_FURNITURE.find(f=>f.kind==='bandCorner')!;for(const s of NEW_SEATS.filter(s=>s.room==='it-lead'))assert.ok(Math.max(Math.abs(s.x-lab.x)-lab.w/2,Math.abs(s.z-lab.z)-lab.d/2)>=2,`${s.id} has room around the sound lab`);
});

test('IT Commons: U-shaped sofas toward the TV, two pool tables, Connect Four beside chess',()=>{
 const mine=NEW_FURNITURE.filter(f=>f.room==='it-common'),tv=mine.find(f=>f.kind==='tv')!,table=mine.find(f=>f.kind==='table')!,sofas=mine.filter(f=>f.kind==='sofa');
 const back=sofas.find(f=>f.w>f.d)!;assert.ok(back.z>table.z&&table.z>tv.z,'TV, table, then the back sofa');for(const side of sofas.filter(f=>f.d>f.w))assert.ok(Math.abs(side.x-table.x)<4.5&&side.z<back.z);
 // Like a pool hall: both tables run the same way, long sides facing each other across a walkway.
 // Zone plan: TV corner north-west, chess and Connect Four north-east, pool tables in the middle,
 // bowling along the south, darts in the south-west (north is -z).
 const c=room('it-common'),zone=(f:{x:number;z:number},west:boolean|null,north:boolean|null)=>(west===null||(f.x<c.x)===west)&&(north===null||(f.z<c.z)===north);
 assert.ok(zone(tv,true,true)&&sofas.every(s=>zone(s,true,true)),'TV and sofas in the north-west');
 for(const kind of ['chess','connect4'])assert.ok(zone(mine.find(f=>f.kind===kind)!,false,true),`${kind} in the north-east`);
 const lane=mine.find(f=>f.kind==='bowling')!;assert.ok(lane.w>lane.d&&lane.z>c.z+c.d/4,'bowling runs east-west along the south');
 const board=mine.find(f=>f.kind==='dartboard')!;assert.ok(zone(board,true,false)&&board.x<c.x-c.w/4,'darts in the south-west');
 const pools=mine.filter(f=>f.kind==='billiards').sort((a,b)=>a.x-b.x);assert.equal(pools.length,2);assert.equal(pools[0].z,pools[1].z,'tables level with each other');assert.ok(pools.every(p=>p.d>p.w),'long sides face each other');assert.ok(pools[0].x<c.x&&pools[1].x>c.x&&Math.abs(pools[0].z-c.z)<3,'pool tables mid-west and mid-east');
 const walkway=pools[1].x-pools[0].x-pools[0].w;assert.ok(walkway>=1.5&&walkway<=2.5,`walkway between tables ${walkway}`);
 for(const p of pools)for(const s of sofas)assert.ok(Math.abs(p.x-s.x)>=(p.w+s.w)/2||Math.abs(p.z-s.z)>=(p.d+s.d)/2,'pool tables clear of the sofas');assert.ok(pools.every(p=>p.x-p.w/2>tv.x+tv.w/2-.01),'pool tables do not block the TV');
 const playable=ACTIVITIES.find(a=>a.id==='it-pool-commons')!;assert.ok(pools.some(p=>p.x===playable.board.x&&p.z===playable.board.z),'the playable table is one of the two');assert.ok(floorCanStand(playable.position,'1'));
 // Connect Four sits in the chess table's row, turned the same way, right next to it.
 const chess=mine.find(f=>f.kind==='chess')!,c4=mine.find(f=>f.kind==='connect4')!;assert.equal(c4.x,chess.x,'same row as chess');assert.ok(Math.abs(c4.z-chess.z)-(c4.d+chess.d)/2<=1.2,'right beside the chess table');
 for(const id of ['chess','connect4'])for(const s of NEW_SEATS.filter(s=>s.room==='it-common'&&s.id.includes(id)))assert.ok(Math.abs(Math.abs(s.rotation)-Math.PI/2)<1e-9&&Math.abs(s.z-(id==='chess'?chess.z:c4.z))<1e-9,`${s.id} faces across the table like chess`);
 const game=ACTIVITIES.find(a=>a.id==='it-connect4-commons')!;assert.deepEqual(game.board,{x:c4.x,z:c4.z});assert.ok(floorCanStand(game.position,'1'));
});

test('the veranda is an open-air pass-through between the north and south corridors',()=>{
 const v=room('it-veranda');assert.equal(newDoors()['it-veranda'],undefined);assert.ok(!v.walled&&!v.enclosed,'open balcony');
 // Open along its whole north and south sides; only the building edge has a (guard)rail.
 for(const x of[v.x-1,v.x,v.x+1])for(const z of[v.z-v.d/2-.6,v.z-v.d/2,v.z-v.d/2+.6,v.z+v.d/2-.6,v.z+v.d/2,v.z+v.d/2+.6])assert.ok(floorCanStand({x,z},'1'),`open edge ${x},${z}`);
 for(const z of[v.z-6,v.z,v.z+6])assert.equal(floorCanStand({x:v.x+v.w/2,z},'1'),false,'guardrail along the edge');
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
