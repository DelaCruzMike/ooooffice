import test from 'node:test';
import assert from 'node:assert/strict';
import {floorAreas,floorCanStand,floorConfig,floorFurniture,floorGroundHeight,floorSeats,floorBeds,floorRooms,roomFloor} from '../shared/building';
import {SALES_ROOMS,SALES_HALL,SALES_CORRIDOR,SALES_WALKWAY} from '../shared/sales-plan';
import {ACTIVITIES,DEFAULT_AVATAR,type Rect} from '../shared/world';
import {OfficeEngine} from '../shared/engine';

const room=(id:string)=>SALES_ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));
const mine=(id:string,kind?:string)=>floorFurniture('4').filter(f=>f.room===id&&(!kind||f.kind===kind));
const seats=(id:string)=>floorSeats('4').filter(s=>s.room===id);

test('Chatting & Sales: continuous rows on one corridor, all backing onto the facade',()=>{
 const areas=floorAreas('4');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 const north=[room('sales-common'),SALES_WALKWAY,room('sales-production')],south=SALES_ROOMS.filter(r=>r.side==='north').sort((a,b)=>a.x-b.x);
 for(const row of[north,south]){assert.equal(edges(row[0]).x0,edges(SALES_HALL).x1);for(let i=1;i<row.length;i++)assert.equal(edges(row[i]).x0,edges(row[i-1]).x1);assert.equal(edges(row.at(-1)!).x1,edges(SALES_CORRIDOR).x1,'each row runs to the end of the corridor');}
 for(const r of north)assert.equal(edges(r).z1,edges(SALES_CORRIDOR).z0);for(const r of south)assert.equal(edges(r).z0,edges(SALES_CORRIDOR).z1);
 for(const r of SALES_ROOMS)assert.equal(roomFloor(r.id),'4');assert.ok(floorConfig('4').prepared);
});

test('the veranda and the Commons sit in diagonally opposite corners of the floor',()=>{
 const b=floorConfig('4').bounds,v=edges(room('sales-veranda')),c=edges(room('sales-common'));
 assert.equal(v.x1,b.x+b.w/2,'veranda on the east edge');assert.ok(v.z0>0,'veranda south of the corridor');
 assert.equal(c.x0,edges(SALES_HALL).x1,'Commons at the west end');assert.ok(c.z1<=0,'Commons north of the corridor');
 assert.ok(Math.abs(room('sales-veranda').x-room('sales-common').x)>70,'far apart, not beside each other');
 // A 3 m walkway keeps the Commons off the production floor, as on the other floors.
 assert.equal(SALES_WALKWAY.w,3);
});

test('every standable spot on the Chatting & Sales floor is reachable from the elevator',()=>{
 const start=floorConfig('4').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'4')&&floorGroundHeight(p,'4')-floorGroundHeight(q[i],'4')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 const b=floorConfig('4').bounds,unreachable:string[]=[];
 for(let x=start.x-Math.ceil((start.x-(b.x-b.w/2))/step)*step;x<b.x+b.w/2;x+=step)for(let z=start.z-Math.ceil((start.z-(b.z-b.d/2))/step)*step;z<b.z+b.d/2;z+=step)if(floorCanStand({x,z},'4')&&!seen.has(key(x,z)))unreachable.push(key(x,z));
 assert.deepEqual(unreachable,[]);
 // Every agent seat can be reached: some standable spot within arm's reach of it was visited.
 const visited=new Set(q.map(p=>key(p.x,p.z)));for(const s of seats('sales-production').concat(seats('sales-qa'))){const near=[[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5]].some(([dx,dz])=>visited.has(key(Math.round((s.x+dx)*2)/2,Math.round((s.z+dz)*2)/2)));assert.ok(near||floorCanStand(s,'4'),s.id);}
});

test('the Production Floor seats at least 500 agents on dual monitors in rows of 20 + 20, with a team lead facing each row',()=>{
 const desks=mine('sales-production','callDesk');assert.ok(desks.length>=500,`${desks.length} desks`);assert.equal(desks.length,560);assert.ok(desks.every(d=>d.monitors===2));
 assert.equal(seats('sales-production').filter(s=>s.id.includes('-r')&&!s.id.includes('tl-')).length,560);
 // Rows: each shared partition line has 20 desks on each side.
 const rows=new Map<string,number>();for(const d of desks){const bank=d.x<room('sales-production').x?'w':'e',line=Math.round((d.z+(d.rotation?-.43:.43))*100);rows.set(`${bank}${line}`,(rows.get(`${bank}${line}`)||0)+1);}
 assert.equal(rows.size,14);for(const n of rows.values())assert.equal(n,40);
 const leads=mine('sales-production','tlDesk');assert.equal(leads.length,14);
 for(const s of seats('sales-production').filter(s=>s.id.includes('tl-'))){const dir={x:Math.sin(s.rotation),z:Math.cos(s.rotation)},row=desks.filter(d=>Math.abs(d.z-s.z)<1);
  const ahead=row.every(d=>(d.x-s.x)*dir.x>0);assert.ok(ahead,`${s.id} faces down its row`);assert.ok(Math.abs(dir.z)<1e-9);}
});

test('QA has 100 four-monitor desks in five rows of 10 + 10 back to back',()=>{
 const desks=mine('sales-qa','qaDesk');assert.equal(desks.length,100);assert.ok(desks.every(d=>d.monitors===4));assert.equal(seats('sales-qa').length,100);
 assert.equal(new Set(desks.map(d=>Math.round((d.z+(d.rotation?-.52:.52))*100))).size,5,'five rows');
 const r=room('sales-qa');assert.ok(mine('sales-qa','bulletin')[0].x<r.x&&mine('sales-qa','whiteboard')[0].x>r.x,'bulletin left, whiteboard right as on the SM floor');
});

test('manager, meeting room, pantry, sleeping quarters, auditorium and Commons come from the shared standards',()=>{
 const m=room('sales-manager');assert.deepEqual([m.w,m.d],[9,10]);const desk=seats('sales-manager').find(s=>s.kind==='desk')!;assert.ok(Math.abs(Math.cos(desk.rotation)+1)<1e-9,'manager faces the door (north)');
 const aquarium=mine('sales-manager','aquarium')[0];assert.ok(Math.abs(aquarium.x-aquarium.w/2-(m.x-m.w/2+.09))<.03,'aquarium along the left wall');
 assert.equal(seats('sales-pantry').length,24);assert.equal(floorBeds('4').length,20);assert.equal(seats('sales-meeting-small').length,8);assert.equal(seats('sales-auditorium').length,50);
 assert.equal(floorGroundHeight({x:room('sales-auditorium').x-4.9,z:room('sales-auditorium').z+.8},'4'),.5);
 const games=ACTIVITIES.filter(a=>a.room==='sales-common');assert.deepEqual(games.map(a=>a.kind).sort(),['bowling','chess','connect4','darts','pool','pool']);for(const a of games)assert.ok(floorCanStand(a.position,'4'),a.id);
 assert.equal(mine('sales-veranda','roundTable').length,2);
 // Floor 4 has its own game boards, separate from the other floors.
 const e=new OfficeEngine(true),p=e.add('a','a','A',DEFAULT_AVATAR,'owner','Sales'),c4=games.find(a=>a.kind==='connect4')!;Object.assign(p,{floor:'4',floors:['4'],...c4.position,room:c4.room});
 e.action('a','game:join',{activity:c4.id});assert.deepEqual(e.snapshotFor('a').games.connect4.players,['a']);assert.deepEqual(e.games.connect4.players,[]);assert.deepEqual(e.itGames.connect4.players,[]);
 for(const r of floorRooms('4').filter(r=>r.enclosed))assert.ok(floorCanStand({x:r.x+(r.doorOffset??0),z:r.z-r.d/2-.6},'4'),`${r.id} door reachable`);
});
