import test from 'node:test';
import assert from 'node:assert/strict';
import {floorStep,floorAreas,floorCanStand,floorConfig,floorFurniture,floorGroundHeight,floorSeats,floorBeds,floorRooms,floorAuditorium,roomFloor,type FloorId} from '../shared/building';
import {SALES_ROOMS,SALES_HALL,SALES_STREETS} from '../shared/sales-plan';
import {PRODUCTION,QA_LAYOUT} from '../shared/sales-floor';
import {auditoriumSpec} from '../shared/department-interiors';
import {ACTIVITIES,DEFAULT_AVATAR,doorRects,makePlayer,type Rect} from '../shared/world';
const DEFAULT_PLAYER=()=>makePlayer('t','T',DEFAULT_AVATAR);
import {OfficeEngine} from '../shared/engine';

const room=(id:string)=>SALES_ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));
const mine=(id:string,kind?:string)=>floorFurniture('4').filter(f=>f.room===id&&(!kind||f.kind===kind));
const seats=(id:string)=>floorSeats('4').filter(s=>s.room===id);
const area=(r:Rect)=>r.w*r.d;

/** Walking distance (m) from the lift to every standable spot, on a 0.5 m grid. */
function walk(){const start=floorConfig('4').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,dist=new Map([[key(start.x,start.z),0]]),q=[{...start}];
 for(let i=0;i<q.length;i++){const d=dist.get(key(q[i].x,q[i].z))!;for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz},k=key(p.x,p.z);if(!dist.has(k)&&floorCanStand(p,'4')&&floorGroundHeight(p,'4')-floorGroundHeight(q[i],'4')<=.301){dist.set(k,d+step);q.push(p);}}}
 return (x:number,z:number)=>{let best=Infinity;for(let dx=-1;dx<=1;dx+=.5)for(let dz=-1;dz<=1;dz+=.5)best=Math.min(best,dist.get(key(Math.round((x+dx)*2)/2,Math.round((z+dz)*2)/2))??Infinity);return best;};}
/** Where you step into a room: its door, or the middle of each opening. */
function entrances(r:(typeof SALES_ROOMS)[number]){const out:{x:number;z:number}[]=[],e=edges(r);
 if(r.enclosed)for(const offset of [r.doorOffset??0,...(r.extraDoors??[])])out.push(r.side==='north'?{x:r.x+offset,z:e.z0}:{x:r.x+offset,z:e.z1});
 for(const o of r.openings??[])out.push(o.side==='north'?{x:r.x+o.offset,z:e.z0}:o.side==='south'?{x:r.x+o.offset,z:e.z1}:o.side==='west'?{x:e.x0,z:r.z+o.offset}:{x:e.x1,z:r.z+o.offset});
 return out;}

test('Chatting & Sales is a compact grid: rooms on streets that loop, no long corridor, lockers behind the lift hall',()=>{
 const areas=floorAreas('4');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 const b=floorConfig('4').bounds;assert.ok(Math.max(b.w,b.d)<=125&&Math.max(b.w,b.d)/Math.min(b.w,b.d)<1.1,`${b.w} x ${b.d}: close to square`);
 // Every room's entrance opens onto a street or the open floor joined to them.
 const streets=Object.values(SALES_STREETS);for(const r of SALES_ROOMS.filter(r=>r.enclosed||r.walled))for(const p of entrances(r))assert.ok([...streets,SALES_HALL].some(s=>Math.abs(p.x-s.x)<=s.w/2+.01&&Math.abs(p.z-s.z)<=s.d/2+.01),`${r.id} at ${p.x},${p.z}`);
 // The streets form loops: the west, centre and east streets all join the north and south streets.
 for(const v of [SALES_STREETS.west,SALES_STREETS.centre,SALES_STREETS.east])for(const h of [SALES_STREETS.north,SALES_STREETS.south])assert.ok(Math.abs(Math.abs(v.z-h.z)-(v.d+h.d)/2)<.01&&Math.abs(v.x-h.x)<=h.w/2);
 // The hall street runs straight from the lift to the Production Floor's west entrance.
 const prod=room('sales-production'),hall=SALES_STREETS.hall;assert.equal(edges(hall).x0,edges(SALES_STREETS.west).x1);assert.ok(Math.abs(prod.z+(prod.openings!.find(o=>o.side==='west'&&o.offset===0)!.offset)-hall.z)<.01);
 // The Production Floor can be entered from all four sides.
 assert.deepEqual([...new Set(prod.openings!.map(o=>o.side))].sort(),['east','north','south','west']);
 // QA and the pantry, in the middle of the floor, are walk-through rooms: one open entrance on each wall, no door.
 for(const id of ['sales-qa','sales-pantry']){const r=room(id);assert.equal(r.enclosed,false);assert.deepEqual(r.openings!.map(o=>o.side).sort(),['east','north','south','west'],`${id}: one entrance on each wall`);}
 const lockers=edges(room('sales-lockers')),lift=edges(SALES_HALL);assert.deepEqual([lockers.x0,lockers.x1,lockers.z0],[lift.x0,lift.x1,lift.z1]);
 for(const r of SALES_ROOMS)assert.equal(roomFloor(r.id),'4');assert.ok(floorConfig('4').prepared);
});

test('every room is a short walk from the lift: the Production Floor within 50 m, nothing beyond 110 m',()=>{
 const at=walk(),far:Record<string,number>={};
 for(const r of SALES_ROOMS){const d=Math.min(...(r.enclosed||r.walled?entrances(r).map(p=>at(p.x,p.z)):[at(r.x-r.w/2+1,r.z+r.d/2-1),at(r.x,r.z+r.d/2-1)]));far[r.id]=d;assert.ok(d<=110,`${r.id}: ${d} m`);}
 assert.ok(far['sales-production']<=50,`production ${far['sales-production']} m`);assert.ok(far['sales-qa']<=60&&far['sales-pantry']<=60&&far['sales-lockers']<=15&&far['sales-common']<=60,JSON.stringify(far));
});

test('the veranda and the Commons sit in diagonally opposite corners of the floor',()=>{
 const b=floorConfig('4').bounds,v=edges(room('sales-veranda')),c=edges(room('sales-common'));
 assert.equal(v.x0,b.x-b.w/2,'veranda on the west edge');assert.ok(v.z0>=edges(SALES_STREETS.south).z1,'veranda in the south band');
 assert.equal(c.z0,b.z-b.d/2,'Commons on the north edge');assert.equal(c.x1,b.x+b.w/2,'Commons on the east edge');
 assert.ok(Math.hypot(room('sales-veranda').x-room('sales-common').x,room('sales-veranda').z-room('sales-common').z)>80,'far apart, not beside each other');
 assert.ok(SALES_STREETS.walkway.w>=3,'a walkway keeps the Commons off its neighbour');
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
 for(const r of floorRooms('4').filter(r=>r.enclosed))for(const offset of [r.doorOffset??0,...(r.extraDoors??[])]){const door=r.side==='north'?r.z-r.d/2-.6:r.z+r.d/2+.6;assert.ok(floorCanStand({x:r.x+offset,z:door},'4'),`${r.id} door at ${offset} reachable`);}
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

test('the auditorium has a door at each end of its front wall; both open and close together',()=>{
 const r=room('sales-auditorium'),rects=doorRects(r.id);assert.equal(rects.length,2);assert.ok(rects.every(d=>Math.abs(d.z-(r.z-r.d/2))<.01),'both on the front wall');assert.ok(rects[0].x<r.x&&rects[1].x>r.x,'one either side of the stage');
 // With the doors closed, someone outside cannot walk in through either one.
 for(const d of rects){const p={...DEFAULT_PLAYER(),floor:'4' as const,x:d.x,z:d.z-.8,room:'4:hallway'};floorStep(p,{x:0,z:1},.1,{[r.id]:{closed:true,until:0}});for(let i=0;i<10;i++)floorStep(p,{x:0,z:1},.1,{[r.id]:{closed:true,until:0}});assert.equal(p.room,'4:hallway',`blocked at ${d.x}`);
  const q={...DEFAULT_PLAYER(),floor:'4' as const,x:d.x,z:d.z-.8,room:'4:hallway'};for(let i=0;i<10;i++)floorStep(q,{x:0,z:1},.1,{});assert.equal(q.room,r.id,`open at ${d.x}`);}
});

test('floor 4 has its own security guard, custodian and musician, who roam the floor and stay on it',()=>{
 const e=new OfficeEngine(),p=e.add('v','v','V',DEFAULT_AVATAR,'owner','Sales');Object.assign(p,{floor:'4',floors:['4'],...floorConfig('4').spawn,room:'4:hallway'});
 const staff=e.npcs.states.filter(n=>n.floor==='4');assert.deepEqual(staff.map(n=>n.profile).sort(),['custodian','guard','musician']);
 assert.equal(new Set(e.npcs.states.map(n=>n.name)).size,e.npcs.states.length,'nobody appears twice in the building');
 const start=staff.map(n=>({x:n.x,z:n.z})),began=performance.now();for(let i=0;i<2400;i++)e.npcs.tick(.25,e.doors,[...e.players.values()]);
 assert.ok(performance.now()-began<8000,'roaming stays cheap on the big floor');
 for(const [i,n] of staff.entries()){assert.equal(n.floor,'4',`${n.name} stays on floor 4`);assert.ok(floorCanStand(n,'4',.2),`${n.name} is somewhere standable`);
  assert.ok(!['sales-veranda','sales-manager'].includes(floorRooms('4').find(r=>Math.abs(n.x-r.x)<r.w/2&&Math.abs(n.z-r.z)<r.d/2)?.id??''),`${n.name} keeps out of restricted rooms`);
  assert.ok(Math.hypot(n.x-start[i].x,n.z-start[i].z)>3,`${n.name} has wandered off`);}
});
