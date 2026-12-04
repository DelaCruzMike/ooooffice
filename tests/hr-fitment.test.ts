import test from 'node:test';
import assert from 'node:assert/strict';
import {floorAreas,floorCanStand,floorConfig,floorFurniture,floorGroundHeight,floorSeats,floorBeds,floorRooms,mayEnter,roomFloor} from '../shared/building';
import {HR_ROOMS,HR_HALL,HR_CORRIDOR} from '../shared/hr-plan';
import {FURNITURE,ACTIVITIES,DEFAULT_AVATAR,type Furniture,type Rect} from '../shared/world';
import {Elevator} from '../shared/elevator';
import {OfficeEngine} from '../shared/engine';

const room=(id:string)=>HR_ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));
const mine=(id:string,kind?:string)=>floorFurniture('2').filter(f=>f.room===id&&(!kind||f.kind===kind));
const touching=(f:Furniture)=>{const e=edges(room(f.room)),near=(a:number,b:number)=>Math.abs(a-b)<.03;return [near(f.x+f.w/2,e.x1-.09),near(f.x-f.w/2,e.x0+.09),near(f.z+f.d/2,e.z1-.09),near(f.z-f.d/2,e.z0+.09)].filter(Boolean).length;};
const relative=(id:string)=>mine(id).map(f=>`${f.kind}:${(f.x-room(id).x).toFixed(2)},${(f.z-room(id).z).toFixed(2)},${f.w}x${f.d},${(f.rotation||0).toFixed(2)}`).sort();

test('Admin & HR: rooms in two continuous rows on one corridor, all backing onto the facade, no Commons',()=>{
 const areas=floorAreas('2');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 for(const side of['south','north'] as const){const row=HR_ROOMS.filter(r=>r.enclosed&&r.side===side).sort((a,b)=>a.x-b.x);
  assert.equal(edges(row[0]).x0,edges(HR_HALL).x1,`${side} row starts at the lift hall`);assert.ok(edges(row.at(-1)!).x1<=edges(HR_CORRIDOR).x1,`${side} row stays within the corridor`);
  if(side==='south')assert.equal(edges(row.at(-1)!).x1,edges(HR_CORRIDOR).x1,'the north row runs to the end of the corridor');
  for(let i=1;i<row.length;i++)assert.equal(edges(row[i]).x0,edges(row[i-1]).x1,row[i].id);
  for(const r of row)assert.equal(side==='south'?edges(r).z1:edges(r).z0,side==='south'?edges(HR_CORRIDOR).z0:edges(HR_CORRIDOR).z1,`${r.id} opens onto the corridor`);}
 assert.equal(edges(room('hr-veranda')).x0,edges(HR_CORRIDOR).x1,'veranda closes the far end of the corridor');
 assert.ok(!HR_ROOMS.some(r=>r.roomType==='lounge'),'no Commons on this floor');assert.equal(ACTIVITIES.filter(a=>roomFloor(a.room)==='2').length,0);
 for(const r of HR_ROOMS)assert.equal(roomFloor(r.id),'2');assert.equal(roomFloor('2:hallway'),'2');
});

test('every standable spot on the Admin & HR floor is reachable from the elevator',()=>{
 const start=floorConfig('2').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'2')&&floorGroundHeight(p,'2')-floorGroundHeight(q[i],'2')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 const b=floorConfig('2').bounds,unreachable:string[]=[];
 for(let x=start.x-Math.ceil((start.x-(b.x-b.w/2))/step)*step;x<b.x+b.w/2;x+=step)for(let z=start.z-Math.ceil((start.z-(b.z-b.d/2))/step)*step;z<b.z+b.d/2;z+=step)if(floorCanStand({x,z},'2')&&!seen.has(key(x,z)))unreachable.push(key(x,z));
 assert.deepEqual(unreachable,[]);
});

test('the lift hall matches the other department floors and the floor is open to its members',()=>{
 const f=floorConfig('2');assert.ok(f.prepared);assert.deepEqual(f.landing,floorConfig('3').landing);assert.ok(floorCanStand(new Elevator(new Map()).exitPosition('2'),'2'));
 assert.ok(floorFurniture('2').some(x=>x.kind==='liftCore'));assert.ok(floorFurniture('2').some(x=>x.kind==='locker'&&x.room==='2:hallway'),'wall lockers outside the lift');
 const e=new OfficeEngine(),p=e.add('a','a','A',DEFAULT_AVATAR,'member','HR');p.floors=['2'];assert.ok(mayEnter(p,'2'));
});

test('HR Manager, VP RJ and VP Ding Dong are identical manager suites in the department manager layout',()=>{
 const [a,...rest]=['hr-manager','hr-vp-rj','hr-vp-dingdong'];for(const id of rest)assert.deepEqual(relative(id),relative(a),id);
 for(const id of [a,...rest]){const r=room(id);assert.deepEqual([r.w,r.d],[9,10]);assert.equal(mine(id,'executive').length,1);assert.equal(floorSeats('2').filter(s=>s.room===id).length,3);
  const aquarium=mine(id,'aquarium')[0];assert.ok(Math.abs(aquarium.x+aquarium.w/2-(r.x+r.w/2-.09))<.03&&aquarium.d>aquarium.w,'aquarium along the left wall');
  for(const p of [...mine(id,'planter'),...mine(id,'bin')])assert.equal(touching(p),2,`${p.id} in a corner`);}
 // Same pieces, in the same places, as the Social Media department manager (minus his motorcycle).
 const sm=FURNITURE.filter(f=>f.room==='operations'&&['executive','bookshelf','aquarium'].includes(f.kind)).map(f=>f.kind).sort();assert.deepEqual(mine(a).filter(f=>['executive','bookshelf','aquarium'].includes(f.kind)).map(f=>f.kind).sort(),sm);
});

test('HR Employees duplicates Posters; the security room has its armory, control panel and CCTV',()=>{
 const hr=room('hr-employees');assert.deepEqual([hr.w,hr.d],[16,10]);assert.equal(mine('hr-employees','cubicle').length,14);assert.equal(floorSeats('2').filter(s=>s.room==='hr-employees'&&s.kind==='desk').length,14);
 const cabinet=mine('hr-employees','cabinet')[0],dir={x:Math.sin(cabinet.rotation||0),z:Math.cos(cabinet.rotation||0)};assert.ok(dir.x*(hr.x-cabinet.x)+dir.z*(hr.z-cabinet.z)>0);assert.equal(touching(cabinet),2);
 const sec=room('hr-security');for(const kind of['cctvWall','controlPanel','gunRack','weaponLocker','locker'])assert.equal(mine('hr-security',kind).length,1,kind);
 const cctv=mine('hr-security','cctvWall')[0];assert.ok(Math.abs(cctv.z+cctv.d/2-(sec.z+sec.d/2-.09))<.03,'CCTV wall on the back wall');
 for(const s of floorSeats('2').filter(s=>s.room==='hr-security'))assert.equal(s.rotation,0,'monitoring desks face the CCTV wall');
 for(const kind of['controlPanel','gunRack','weaponLocker'])assert.equal(touching(mine('hr-security',kind)[0])>=1,true,`${kind} against a wall`);
});

test('pantry, sleeping quarters, meeting room, auditorium and veranda come from the shared standards',()=>{
 assert.equal(floorSeats('2').filter(s=>s.room==='hr-pantry').length,24);assert.equal(floorBeds('2').length,20);
 assert.equal(floorSeats('2').filter(s=>s.room==='hr-meeting-small').length,8);assert.equal(floorSeats('2').filter(s=>s.room==='hr-auditorium').length,50);
 assert.ok(mine('hr-meeting-small','projectionScreen').length===1);assert.equal(mine('hr-veranda','roundTable').length,2);assert.ok(mine('hr-veranda','outdoorTable').length>=6);
 const aud=room('hr-auditorium');assert.equal(floorGroundHeight({x:aud.x-4.9,z:aud.z+.8},'2'),.5,'tiered seating');
 for(const r of floorRooms('2').filter(r=>r.enclosed))assert.ok(floorCanStand({x:r.x+(r.doorOffset??0),z:r.side==='south'?r.z+r.d/2+.6:r.z-r.d/2-.6},'2'),`${r.id} door reachable from the corridor`);
});

test('review round: reception corner, second lockers, security fixes, Recruitment and Custodians',()=>{
 const hall=floorFurniture('2').filter(f=>f.room==='2:hallway');
 assert.equal(hall.filter(f=>f.kind==='locker').length,2,'lockers on both sides of the lift');
 const east=hall.find(f=>f.kind==='locker'&&f.rotation===-Math.PI/2)!;assert.ok(Math.abs(east.x+east.w/2-(HR_HALL.x+HR_HALL.w/2-.09))<.05,'second lockers hug the security room wall');
 assert.equal(hall.filter(f=>f.kind==='sofa').length,2);assert.equal(hall.filter(f=>f.kind==='armchair').length,2);assert.ok(hall.some(f=>f.kind==='roundTable'));
 assert.equal(floorSeats('2').filter(s=>s.id.includes('reception')).length,6,'six places to sit in the receiving area');
 // Security: lockers on the wall to your left as you walk in (the room opens north, so that is -x); desks in the middle.
 const sec=room('hr-security'),locker=mine('hr-security','locker')[0];assert.ok(Math.abs(locker.x-locker.w/2-(sec.x-sec.w/2+.09))<.03);
 for(const d of mine('hr-security','cubicle'))assert.ok(Math.abs(d.z-sec.z)<1,'monitoring desks in the middle of the room');assert.equal(mine('hr-security','coffeeStation').length,1);
 const rec=room('hr-recruitment');assert.equal(mine('hr-recruitment','cubicle').length,7);assert.deepEqual([rec.w,rec.d],[16,5]);
 assert.ok(mine('hr-recruitment','bulletin')[0].x>rec.x&&mine('hr-recruitment','whiteboard')[0].x<rec.x,'bulletin left, whiteboard right (facing the back wall)');
 for(const kind of['keyBoard','storageBins','janitorCart','armchair'])assert.equal(mine('hr-custodians',kind).length,1,kind);assert.equal(mine('hr-custodians','cleaningShelf').length,2);
 assert.ok(floorSeats('2').some(s=>s.room==='hr-custodians'),'a chair to rest in');assert.deepEqual(room('hr-custodians').npcAccess,['custodian']);
});
