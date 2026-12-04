import test from 'node:test';
import assert from 'node:assert/strict';
import {floorAreas,floorCanStand,floorConfig,floorFurniture,floorGroundHeight,floorSeats,floorBeds,floorRooms,floorAuditorium,roomFloor,type FloorId} from '../shared/building';
import {SALES_ROOMS,SALES_HALL,SALES_CORRIDOR,SALES_WALKWAY} from '../shared/sales-plan';
import {PRODUCTION,QA_LAYOUT} from '../shared/sales-floor';
import {auditoriumSpec} from '../shared/department-interiors';
import {ACTIVITIES,DEFAULT_AVATAR,type Rect} from '../shared/world';
import {OfficeEngine} from '../shared/engine';

const room=(id:string)=>SALES_ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));
const mine=(id:string,kind?:string)=>floorFurniture('4').filter(f=>f.room===id&&(!kind||f.kind===kind));
const seats=(id:string)=>floorSeats('4').filter(s=>s.room===id);
const area=(r:Rect)=>r.w*r.d;

test('Chatting & Sales: continuous rows on one corridor, all backing onto the facade, lockers behind the lift hall',()=>{
 const areas=floorAreas('4');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 const north=[room('sales-common'),SALES_WALKWAY,room('sales-production'),room('sales-meeting-small')],south=SALES_ROOMS.filter(r=>r.side==='north'&&r.id!=='sales-lockers').sort((a,b)=>a.x-b.x);
 for(const row of[north,south]){assert.equal(edges(row[0]).x0,edges(SALES_HALL).x1);for(let i=1;i<row.length;i++)assert.equal(edges(row[i]).x0,edges(row[i-1]).x1);assert.equal(edges(row.at(-1)!).x1,edges(SALES_CORRIDOR).x1,'each row runs to the end of the corridor');}
 for(const r of north)assert.equal(edges(r).z1,edges(SALES_CORRIDOR).z0);for(const r of south)assert.equal(edges(r).z0,edges(SALES_CORRIDOR).z1);
 // The locker room carries the lift hall on south, as long as the QA room beside it.
 const lockers=edges(room('sales-lockers')),hall=edges(SALES_HALL);assert.deepEqual([lockers.x0,lockers.x1,lockers.z0],[hall.x0,hall.x1,hall.z1]);assert.equal(lockers.z1,edges(room('sales-qa')).z1);
 for(const r of SALES_ROOMS)assert.equal(roomFloor(r.id),'4');assert.ok(floorConfig('4').prepared);
});

test('the veranda and the Commons sit in diagonally opposite corners of the floor',()=>{
 const b=floorConfig('4').bounds,v=edges(room('sales-veranda')),c=edges(room('sales-common'));
 assert.equal(v.x1,b.x+b.w/2,'veranda on the east edge');assert.ok(v.z0>0,'veranda south of the corridor');
 assert.equal(c.x0,edges(SALES_HALL).x1,'Commons at the west end');assert.ok(c.z1<=0,'Commons north of the corridor');
 assert.ok(Math.abs(room('sales-veranda').x-room('sales-common').x)>100,'far apart, not beside each other');
 assert.equal(SALES_WALKWAY.w,3,'a 3 m walkway keeps the Commons off the production floor');
});

test('every standable spot on the Chatting & Sales floor is reachable from the elevator',()=>{
 const start=floorConfig('4').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'4')&&floorGroundHeight(p,'4')-floorGroundHeight(q[i],'4')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 const b=floorConfig('4').bounds,unreachable:string[]=[];
 for(let x=start.x-Math.ceil((start.x-(b.x-b.w/2))/step)*step;x<b.x+b.w/2;x+=step)for(let z=start.z-Math.ceil((start.z-(b.z-b.d/2))/step)*step;z<b.z+b.d/2;z+=step)if(floorCanStand({x,z},'4')&&!seen.has(key(x,z)))unreachable.push(key(x,z));
 assert.deepEqual(unreachable,[]);
 // Every seat can be reached: a visited spot within 1.5 m of it (you can sit from up to 2.2 m away).
 const visited=new Set(q.map(p=>key(p.x,p.z))),ring=[-1.5,-1,-.5,0,.5,1,1.5];
 for(const s of floorSeats('4')){const cx=Math.round(s.x*2)/2,cz=Math.round(s.z*2)/2;assert.ok(ring.some(dx=>ring.some(dz=>visited.has(key(cx+dx,cz+dz)))),s.id);}
});

/** Desks grouped into rows by their shared partition (x) and band; rows run north-south, away from the entrance wall. */
function rows(id:string,kind:string,offset:number){const map=new Map<string,typeof desks>(),desks=mine(id,kind);
 for(const d of desks){const spine=Math.round((d.x+(d.rotation!>0?offset:-offset))*100),band=d.z<room(id).z-1&&id==='sales-production'?'n':'s',k=`${band}${spine}`;map.set(k,[...(map.get(k)??[]),d]);}return map;}

test('the Production Floor seats 520 agents on editor-size dual monitors, rows of 10 + 10 run away from the entrances, a raised team lead heads each row',()=>{
 const r=room('sales-production'),desks=mine(r.id,'callDesk');assert.ok(desks.length>=500,`${desks.length} desks`);assert.equal(desks.length,520);assert.ok(desks.every(d=>d.monitors===2));
 assert.equal(seats(r.id).filter(s=>!s.id.includes('-tl-')).length,520);
 const byRow=rows(r.id,'callDesk',PRODUCTION.desk.offset);assert.equal(byRow.size,26);
 for(const row of byRow.values()){assert.equal(row.length,20);assert.equal(row.filter(d=>d.rotation!>0).length,10,'10 a side, back to back');
  assert.ok(Math.max(...row.map(d=>d.z))-Math.min(...row.map(d=>d.z))>15,'the row runs north-south, perpendicular to the entrance wall');assert.ok(row.every(d=>d.d>d.w),'desks are turned along the row');}
 const leads=mine(r.id,'tlDesk');assert.equal(leads.length,26);
 for(const s of seats(r.id).filter(s=>s.id.includes('-tl-'))){const row=[...byRow.values()].find(row=>Math.abs((Math.min(...row.map(d=>d.x))+Math.max(...row.map(d=>d.x)))/2-s.x)<.1&&row.every(d=>d.z>s.z)&&Math.min(...row.map(d=>d.z))-s.z<3)!;
  assert.ok(row,`${s.id} heads a row`);assert.ok(Math.abs(Math.cos(s.rotation)-1)<1e-9,`${s.id} faces down its row`);assert.ok(s.y>.2,`${s.id} sits raised on a bar stool`);
  const desk=leads.find(d=>Math.abs(d.x-s.x)<.01&&d.z>s.z&&d.z<Math.min(...row.map(d=>d.z)))!;assert.ok(desk,`${s.id} desk joins the row`);assert.ok(Math.min(...row.map(d=>d.z-d.d/2))-(desk.z+desk.d/2)<.2,`${s.id} desk touches its row`);}
 // A 4 m aisle along the entrance wall stays clear of desks.
 assert.ok(desks.every(d=>edges(r).z1-(d.z+d.d/2)>=4));
});

test('QA has 100 four-monitor desks in five rows of 10 + 10 running away from the door, with a clear zone inside the door',()=>{
 const r=room('sales-qa'),desks=mine(r.id,'qaDesk');assert.equal(desks.length,100);assert.ok(desks.every(d=>d.monitors===4));assert.equal(seats(r.id).length,100);
 const byRow=rows(r.id,'qaDesk',QA_LAYOUT.desk.offset);assert.equal(byRow.size,5,'five rows');for(const row of byRow.values()){assert.equal(row.length,20);assert.ok(row.every(d=>d.d>d.w),'rows run away from the door wall');}
 assert.ok(Math.min(...desks.map(d=>d.z-d.d/2))-edges(r).z0>=5,'5 m clear inside the door');
 assert.ok(mine(r.id,'bulletin')[0].x<r.x&&mine(r.id,'whiteboard')[0].x>r.x,'bulletin left, whiteboard right as on the SM floor');
 assert.ok(mine(r.id,'planter').length>=10,'plenty of plants');assert.equal(mine(r.id,'bookshelf').length,2);assert.ok(mine(r.id,'cabinet').length>=4,'filing cabinets');
});

test('pantry, sleeping quarters and auditorium are five times the standard, the veranda three times and the Commons triple; all boxy',()=>{
 for(const [id,old,times] of [['sales-pantry',13*10,5],['sales-sleeping',12*17,5],['sales-auditorium',20*14,5],['sales-veranda',14*18,3],['sales-common',30*18,3]] as const){const r=room(id);assert.ok(area(r)>=old*times,`${id} ${area(r)} m²`);if(id!=='sales-common')assert.ok(Math.max(r.w,r.d)/Math.min(r.w,r.d)<2,`${id} is not one long room`);}
 assert.equal(seats('sales-pantry').length,120);assert.equal(mine('sales-pantry','counter').length,5,'five sink and microwave counters');assert.equal(mine('sales-pantry','fridge').length,5);
 assert.equal(floorBeds('4').length,100);assert.ok(seats('sales-auditorium').length>=250);
 assert.equal(seats('sales-meeting-small').length,12,'the meeting room seats twelve');
 const m=room('sales-manager');assert.deepEqual([m.w,m.d],[9,10]);const desk=seats('sales-manager').find(s=>s.kind==='desk')!;assert.ok(Math.abs(Math.cos(desk.rotation)+1)<1e-9,'manager faces the door (north)');
 for(const r of floorRooms('4').filter(r=>r.enclosed)){const door=r.side==='north'?r.z-r.d/2-.6:r.z+r.d/2+.6;assert.ok(floorCanStand({x:r.x+(r.doorOffset??0),z:door},'4'),`${r.id} door reachable`);}
});

test('the Commons has three of everything, the bookshelf on the back wall, and every board plays on its own',()=>{
 const games=ACTIVITIES.filter(a=>a.room==='sales-common'),count=(kind:string)=>games.filter(a=>a.kind===kind).length;
 assert.deepEqual([count('pool'),count('bowling'),count('darts'),count('chess'),count('connect4')],[6,3,3,3,3]);for(const a of games)assert.ok(floorCanStand(a.position,'4'),a.id);
 assert.equal(mine('sales-common','tv').length,3);assert.equal(mine('sales-common','sofa').length,9);
 const r=room('sales-common');for(const shelf of mine('sales-common','bookshelf'))assert.ok(shelf.z-shelf.d/2-(r.z-r.d/2)<.2,'bookshelf against the back wall');
 // Floor 4 has its own game boards, and two Connect Four boards in the same room are separate games.
 const e=new OfficeEngine(true),[c1,c2]=games.filter(a=>a.kind==='connect4');
 for(const [id,a] of [['a',c1],['b',c2]] as const){const p=e.add(id,id,id,DEFAULT_AVATAR,'owner','Sales');Object.assign(p,{floor:'4',floors:['4'],...a.position,room:a.room});e.action(id,'game:join',{activity:a.id});}
 assert.deepEqual(e.salesGames.connect4[c1.id].players,['a']);assert.deepEqual(e.salesGames.connect4[c2.id].players,['b']);assert.deepEqual(e.snapshotFor('a').games.connect4[c2.id].players,['b']);
 assert.equal(e.games.connect4[c1.id],undefined,'not on the Social Media floor');
});

test('the locker room has lockers down both long walls and benches like a team changing room',()=>{
 const lockers=mine('sales-lockers','locker');assert.equal(lockers.length,2);assert.ok(lockers.every(l=>l.d>18));assert.ok(seats('sales-lockers').length>=40);
});

test('auditorium seating on every floor runs wall to wall and to the back wall: no gap beside or behind the rows',()=>{
 for(const floor of ['1','2','3','4'] as FloorId[]){const r=floorAuditorium(floor)!,spec=auditoriumSpec(r),top=(spec.rows-1)*spec.rise,h=(dx:number,dz:number)=>floorGroundHeight({x:r.x+dx,z:r.z+dz},floor);
  for(const dx of [-r.w/2+.3,r.w/2-.3,0])assert.equal(h(dx,r.d/2-.3),top,`${r.id}: no drop at the back (${dx})`);
  for(const sx of [-1,1])for(let row=1;row<spec.rows;row++)assert.equal(h(sx*(r.w/2-.3),spec.firstRow+row*spec.pitch),row*spec.rise,`${r.id}: no walkway beside row ${row}`);}
});
