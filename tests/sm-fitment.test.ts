import test from 'node:test';
import assert from 'node:assert/strict';
import {LIFT,floorAreas,floorCanStand,floorConfig,floorFurniture,floorSeats,floorWalls,floorGroundHeight,floorRooms,IT_ROOMS,NEW_FURNITURE} from '../shared/building';
import {SM_CORRIDORS,SM_HALL,SM_WALKWAYS} from '../shared/sm-plan';
import {ACTIVITIES,ROOMS,FURNITURE,SEATS,type Furniture,type Rect} from '../shared/world';
import {Elevator} from '../shared/elevator';

const room=(id:string)=>ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));
const mine=(id:string,kind:string)=>FURNITURE.filter(f=>f.room===id&&f.kind===kind);
/** The wall a piece is flush against (0.09 m wall half-thickness), or '' when it stands free. */
function wallOf(f:Furniture){const r=room(f.room),e=edges(r),near=(a:number,b:number)=>Math.abs(a-b)<.03;
 return near(f.x+f.w/2,e.x1-.09)?'+x':near(f.x-f.w/2,e.x0+.09)?'-x':near(f.z+f.d/2,e.z1-.09)?'+z':near(f.z-f.d/2,e.z0+.09)?'-z':'';}
const touching=(f:Furniture)=>{const r=room(f.room),e=edges(r),near=(a:number,b:number)=>Math.abs(a-b)<.03;return [near(f.x+f.w/2,e.x1-.09),near(f.x-f.w/2,e.x0+.09),near(f.z+f.d/2,e.z1-.09),near(f.z-f.d/2,e.z0+.09)].filter(Boolean).length;};

test('floor 3 rooms share walls in continuous rows with no gaps between them',()=>{
 const areas=floorAreas('3');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 for(const side of['south','north'] as const){const row=ROOMS.filter(r=>r.enclosed&&r.side===side&&!['sleeping'].includes(r.id)).sort((a,b)=>a.x-b.x);
  // The south row starts at the lift hall's facade; the north row ends at the veranda's outer edge.
  if(side==='north')assert.equal(edges(row[0]).x0,edges(SM_HALL).x0,'south row starts at the facade');else assert.equal(edges(row.at(-1)!).x1,edges(room('smoking')).x1,'north row ends at the building edge');
  for(let i=1;i<row.length;i++)assert.equal(edges(row[i]).x0,edges(row[i-1]).x1,row[i].id);
  const corridor=SM_CORRIDORS[side==='south'?0:1];for(const r of row)assert.equal(side==='south'?edges(r).z1:edges(r).z0,side==='south'?edges(corridor).z0:edges(corridor).z1,`${r.id} opens onto its corridor`);}
 // Middle band: lift hall, sleeping quarters, walkway, Commons, walkway, veranda, side by side between the corridors.
 const band=[SM_HALL,room('sleeping'),SM_WALKWAYS[0],room('lounge'),SM_WALKWAYS[1],room('smoking')];for(let i=1;i<band.length;i++)assert.equal(edges(band[i]).x0,edges(band[i-1]).x1);
 // As on the IT floor, the Commons keeps a 3 m walkway between it and its neighbours, with no wall in between.
 assert.ok(edges(room('lounge')).x0-edges(room('sleeping')).x1>=3);assert.ok(edges(room('smoking')).x0-edges(room('lounge')).x1>=3);
 for(const x of[edges(room('lounge')).x0,edges(room('lounge')).x1])assert.ok(!floorWalls('3').some(w=>w.d>w.w&&Math.abs(w.x-x)<.2&&Math.abs(w.z)<9),`no wall on the Commons edge at x=${x}`);
 for(const r of band)assert.deepEqual([edges(r).z0,edges(r).z1],[-9,9]);
 const area=areas.reduce((n,a)=>n+a.w*a.d,0);assert.ok(area<3000,`walkable area ${area}`);
});

test('every standable spot on floor 3 is reachable from the elevator: no sealed dead space',()=>{
 const start=floorConfig('3').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'3')&&floorGroundHeight(p,'3')-floorGroundHeight(q[i],'3')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 const b=floorConfig('3').bounds,unreachable:string[]=[];
 for(let x=start.x-Math.ceil((start.x-(b.x-b.w/2))/step)*step;x<b.x+b.w/2;x+=step)for(let z=start.z-Math.ceil((start.z-(b.z-b.d/2))/step)*step;z<b.z+b.d/2;z+=step)if(floorCanStand({x,z},'3')&&!seen.has(key(x,z)))unreachable.push(key(x,z));
 assert.deepEqual(unreachable,[]);
 // Every seat and game spot is reachable too (seats are entered from the nearest reachable point).
 for(const a of ACTIVITIES.filter(a=>a.room==='lounge'||floorRooms('3').some(r=>r.id===a.room)))assert.ok(floorCanStand(a.position,'3'),a.id);
});

test('floor 3 uses the lobby elevator standard, lined up with the IT floor shaft, with no floor label on the panel',()=>{
 const locker=floorFurniture('3').find(f=>f.kind==='locker'&&f.room==='3:hallway')!;assert.ok(locker,'wall lockers outside the lift');assert.ok(Math.abs(locker.x-locker.w/2-(SM_HALL.x-SM_HALL.w/2))<.1,'lockers against the wall');
 const f=floorConfig('3'),it=floorConfig('1');assert.equal(f.landing.x-f.liftWall!.x,LIFT.setback);assert.deepEqual(f.landing,it.landing,'same shaft as floor 1');
 assert.ok(floorFurniture('3').some(x=>x.kind==='liftCore'));assert.ok(floorCanStand(f.spawn,'3'));assert.ok(floorCanStand(new Elevator(new Map()).exitPosition('3'),'3'));
});

test('workrooms are cut to their desks; CDT and QA are a single row against the back wall',()=>{
 for(const id of['cdt','qa']){const r=room(id);assert.deepEqual([r.w,r.d],[16,5]);for(const d of mine(id,'cubicle'))assert.ok(edges(r).z1-.09-(d.z+d.d/2)<.25,`${id} desks hug the back wall`);}
 for(const id of['poster','editor','csr','social','operations'])assert.ok(room(id).w*room(id).d<=160,id);
 assert.deepEqual([room('pantry').w,room('pantry').d],[12.5,10]);assert.equal(SEATS.filter(s=>s.room==='pantry').length,24);
});

test('cabinets stand flush in a corner with their fronts facing into the room',()=>{
 for(const id of['social','csr','editor','poster','cdt','qa']){const [c]=mine(id,'cabinet'),r=room(id),dir={x:Math.sin(c.rotation||0),z:Math.cos(c.rotation||0)};
  assert.ok(dir.x*(r.x-c.x)+dir.z*(r.z-c.z)>0,`${id} cabinet faces the room`);assert.equal(touching(c),2,`${id} cabinet tucked into a corner`);}
 // Plants are never inside a cabinet; plants and bins in the offices sit in corners or right beside the cabinet.
 for(const id of['operations','social','csr','editor','poster','cdt','qa']){const cabinets=mine(id,'cabinet');
  for(const p of [...mine(id,'planter'),...mine(id,'bin')]){assert.ok(!cabinets.some(c=>overlap(c,p)>0),`${p.id} clear of the cabinet`);assert.ok(touching(p)>=1,`${p.id} against a wall`);}}
});

test('boards, screens and shelves are on the walls that were asked for',()=>{
 // South-row rooms face south from the door, so their left wall is -x; north-row rooms face north, so left is +x.
 for(const id of['cdt','qa']){assert.equal(wallOf(mine(id,'bulletin')[0]),'-x',`${id} bulletin on the left wall`);assert.equal(wallOf(mine(id,'whiteboard')[0]),'+x',`${id} whiteboard on the right wall`);}
 for(const id of['csr','editor'])assert.equal(wallOf(mine(id,'bulletin')[0]),'-x',`${id} bulletin on the right wall`);
 for(const id of['social','csr'])assert.equal(wallOf(mine(id,'whiteboard')[0]),'-z',`${id} whiteboard on the back wall`);
 assert.equal(wallOf(mine('poster','whiteboard')[0]),'+z');assert.equal(wallOf(mine('editor','editWall')[0]),'-z','editors get a big screen on the back wall');
 assert.equal(wallOf(mine('social','bookshelf')[0]),'+x','SMM bookshelf on the left wall');
 const aquarium=mine('operations','aquarium')[0];assert.equal(wallOf(aquarium),'+x','aquarium on the left wall');assert.ok(aquarium.d>aquarium.w,'parallel to the wall');
});

test('the floor 3 Commons, meeting room and auditorium match the IT floor',()=>{
 const relative=(r:Rect,list:Furniture[],flipZ=false)=>list.filter(f=>!['bin','planter'].includes(f.kind)).map(f=>`${f.kind}:${(f.x-r.x).toFixed(2)},${((flipZ?-1:1)*(f.z-r.z)).toFixed(2)},${f.w}x${f.d}`).sort();
 const it=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
 assert.deepEqual(relative(room('lounge'),FURNITURE.filter(f=>f.room==='lounge')),relative(it('it-common'),NEW_FURNITURE.filter(f=>f.room==='it-common')));
 assert.deepEqual(relative(room('meeting'),FURNITURE.filter(f=>f.room==='meeting')),relative(it('it-auditorium'),NEW_FURNITURE.filter(f=>f.room==='it-auditorium')));
 // The IT meeting room opens north and this one south, so it is the mirror image front to back.
 assert.deepEqual(relative(room('meeting-small'),FURNITURE.filter(f=>f.room==='meeting-small'),true),relative(it('it-meeting-small'),NEW_FURNITURE.filter(f=>f.room==='it-meeting-small')).map(s=>s.replace(/:(-?[\d.]+),(-?[\d.]+),/,(_,x,z)=>`:${x},${z},`)).sort().map(s=>s));
 const pools=ACTIVITIES.filter(a=>a.room==='lounge'&&a.kind==='pool');assert.deepEqual(pools.map(a=>a.id).sort(),['pool-commons','pool-commons-2']);for(const a of pools)assert.ok(floorCanStand(a.position,'3'),a.id);
});

test('the veranda has more tables, round tables for groups, a doorway to the Commons and a guardrail on the building edge',()=>{
 const v=room('smoking');assert.ok(mine('smoking','outdoorTable').length>=6);assert.equal(mine('smoking','roundTable').length,2);
 for(const t of mine('smoking','roundTable'))assert.equal(floorSeats('3').filter(s=>s.room==='smoking'&&Math.hypot(s.x-t.x,s.z-t.z)<1.4).length,4,'four chairs round each');
 assert.ok(floorCanStand({x:v.x-v.w/2,z:v.z},'3'),'doorway from the Commons');assert.equal(floorCanStand({x:v.x-v.w/2,z:v.z+4},'3'),false,'glass either side of it');
 for(const z of[v.z-6,v.z,v.z+6])assert.equal(floorCanStand({x:v.x+v.w/2,z},'3'),false,'guardrail along the edge');
 // Walled on both long sides: the only way in is the doorway from the Commons walkway.
 for(const x of[v.x-5,v.x,v.x+5])for(const z of[v.z-v.d/2,v.z+v.d/2])assert.equal(floorCanStand({x,z},'3'),false,`wall at ${x},${z}`);
 assert.ok(floorWalls('3').some(w=>Math.abs(w.x-(v.x+v.w/2))<.01));
});
