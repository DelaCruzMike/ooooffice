import test from 'node:test';
import assert from 'node:assert/strict';
import {IT_ROOMS,IT_HALL,IT_CORRIDORS,LIFT,floorAreas,floorCanStand,floorConfig,floorFurniture,floorGroundHeight,floorOutline,floorWalls,isExteriorWall,type FloorId} from '../shared/building';
import {DEPARTMENT_INTERIOR_FORMATS} from '../shared/department-interiors';
import {DEFAULT_AVATAR,type Rect} from '../shared/world';
import {Elevator} from '../shared/elevator';
import {OfficeEngine} from '../shared/engine';

const room=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
const edges=(r:Rect)=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(edges(a).x1,edges(b).x1)-Math.max(edges(a).x0,edges(b).x0))*Math.max(0,Math.min(edges(a).z1,edges(b).z1)-Math.max(edges(a).z0,edges(b).z0));

test('IT rooms are cut to their furniture and the floor is far smaller than before',()=>{
 for(const [format,id] of [['common','it-common'],['pantry','it-pantry'],['sleeping','it-sleeping'],['meeting','it-meeting-small'],['auditorium','it-auditorium']] as const){
  const spec=DEPARTMENT_INTERIOR_FORMATS[format],r=room(id);assert.deepEqual([r.w,r.d],[spec.minWidth,spec.minDepth],id);
 }
 // The manager suite is the shared standard plus the cats' corner; workrooms are the desk rows plus walkways.
 assert.ok(room('it-manager').w<=DEPARTMENT_INTERIOR_FORMATS.manager.minWidth+2&&room('it-manager').d===DEPARTMENT_INTERIOR_FORMATS.manager.minDepth);
 for(const id of ['it-engineering','it-employees'])assert.ok(room(id).w<=14+3.5&&room(id).d<=10,id);
 for(const id of ['it-krams','it-augustine','it-lead','it-server','it-storage','it-cctv'])assert.ok(room(id).w*room(id).d<=100,id);
 const area=floorAreas('1').reduce((n,a)=>n+a.w*a.d,0);assert.ok(area<3200,`walkable area ${area}`);
});

test('IT areas never overlap and neighbouring rooms share walls with no gap',()=>{
 const areas=floorAreas('1');for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.equal(overlap(areas[i],areas[j]),0,`${i}/${j}`);
 const manager=edges(room('it-manager')),lead=edges(room('it-lead'));assert.equal(lead.z0,manager.z1);assert.deepEqual([lead.x0,lead.x1],[manager.x0,manager.x1]);
 // North and south blocks are continuous rows from one end of their corridor to the other.
 for(const [side,corridor] of [['south',IT_CORRIDORS[0]],['north',IT_CORRIDORS[1]]] as const){
  const row=IT_ROOMS.filter(r=>r.side===side&&r.enclosed&&Math.abs((side==='south'?edges(r).z1:edges(r).z0)-(side==='south'?edges(corridor).z0:edges(corridor).z1))<1e-6).sort((a,b)=>a.x-b.x);
  // Rows run from the corridor's west end to the veranda, which closes the corridor's east end.
  assert.equal(edges(row[0]).x0,edges(corridor).x0);assert.equal(edges(row.at(-1)!).x1,edges(room('it-veranda')).x0);assert.equal(edges(corridor).x1,edges(room('it-veranda')).x1);
  for(let i=1;i<row.length;i++)assert.equal(edges(row[i]).x0,edges(row[i-1]).x1,row[i].id);
 }
 assert.equal(edges(IT_HALL).x1,edges(room('it-manager')).x0);
});

test('every standable spot on the IT floor is reachable from the elevator: no sealed dead space',()=>{
 const start=floorConfig('1').spawn,step=.5,key=(x:number,z:number)=>`${x.toFixed(2)},${z.toFixed(2)}`,seen=new Set([key(start.x,start.z)]),q=[{...start}];
 for(let i=0;i<q.length;i++)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const p={x:q[i].x+dx,z:q[i].z+dz};if(!seen.has(key(p.x,p.z))&&floorCanStand(p,'1')&&floorGroundHeight(p,'1')-floorGroundHeight(q[i],'1')<=.301){seen.add(key(p.x,p.z));q.push(p);}}
 const b=floorConfig('1').bounds;const unreachable:string[]=[];
 for(let x=start.x-Math.ceil((start.x-(b.x-b.w/2))/step)*step;x<b.x+b.w/2;x+=step)for(let z=start.z-Math.ceil((start.z-(b.z-b.d/2))/step)*step;z<b.z+b.d/2;z+=step)if(floorCanStand({x,z},'1')&&!seen.has(key(x,z)))unreachable.push(key(x,z));
 assert.deepEqual(unreachable,[]);
});

test('IT walls are not doubled and the facade is glazed except the lift core',()=>{
 const walls=floorWalls('1');
 for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){const a=walls[i],b=walls[j],h=a.w>=a.d;if((b.w>=b.d)!==h||(h?Math.abs(a.z-b.z):Math.abs(a.x-b.x))>.01)continue;
  const shared=h?Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2):Math.min(a.z+a.d/2,b.z+b.d/2)-Math.max(a.z-a.d/2,b.z-b.d/2);assert.ok(shared<.05,`overlapping walls ${JSON.stringify(a)} ${JSON.stringify(b)}`);}
 const outline=floorOutline('1');assert.ok(outline.length>8);for(const w of walls.filter(w=>isExteriorWall('1',w)))assert.ok(outline.some(s=>Math.abs(s.x-w.x)<20&&Math.abs(s.z-w.z)<30));
 // Every room's back is the facade or another room: sample just behind the wall opposite each door.
 for(const r of IT_ROOMS.filter(r=>r.enclosed&&r.id!=='it-veranda')){const e=edges(r),behind=r.side==='south'?{x:r.x,z:e.z0-.3}:r.side==='north'?{x:r.x,z:e.z1+.3}:r.side==='east'?{x:e.x0-.3,z:r.z}:{x:e.x1+.3,z:r.z};
  const inArea=floorAreas('1').some(a=>Math.abs(behind.x-a.x)<a.w/2&&Math.abs(behind.z-a.z)<a.d/2);assert.ok(inArea||!floorCanStand(behind,'1'),r.id);}
});

test('every floor uses the lobby elevator standard with a solid shell behind open doors',()=>{
 const elevator=new Elevator(new Map());
 for(const floor of ['1','2','4'] as FloorId[]){const f=floorConfig(floor);
  assert.ok(floorFurniture(floor).some(x=>x.kind==='liftCore'),floor);
  assert.ok(floorCanStand(f.landing,floor),`${floor} landing`);assert.ok(floorCanStand(elevator.exitPosition(floor),floor),`${floor} exit`);assert.ok(floorCanStand(f.spawn,floor),`${floor} spawn`);
 }
 // Every department floor has the same lift hall, so the landings line up in one shaft.
 for(const floor of ['1','2','3','4'] as FloorId[]){const f=floorConfig(floor);assert.equal(f.landing.x-f.liftWall!.x,LIFT.setback,floor);assert.deepEqual(f.landing,floorConfig('1').landing,floor);}
});

test('NPCs repel like magnets: two staff dropped on one spot ease apart and stay valid',()=>{
 const e=new OfficeEngine(),p=e.add('a','a','a',DEFAULT_AVATAR,'owner','IT');Object.assign(p,{floor:'1',x:-28,z:0,room:'1:hallway'});
 const [jay,minda]=['Jay-R','Ate Minda'].map(name=>e.npcs.states.find(n=>n.name===name)!);Object.assign(jay,{floor:'1',x:0,z:7});Object.assign(minda,{floor:'1',x:0,z:7});
 for(let i=0;i<40;i++)e.npcs.tick(.05,e.doors,[...e.players.values()]);
 assert.ok(Math.hypot(jay.x-minda.x,jay.z-minda.z)>=.95,`${Math.hypot(jay.x-minda.x,jay.z-minda.z)}`);for(const n of [jay,minda])assert.ok(floorCanStand(n,'1'),n.name);
 // Fixed-post staff hold their station; the visitor who walks into them is the one who moves.
 const desk=e.npcs.states.find(n=>n.name==='Mara')!,visitor=e.npcs.states.find(n=>n.name==='Sam')!,post={x:desk.x,z:desk.z};p.floor='G';Object.assign(p,{x:0,z:10});
 Object.assign(visitor,{x:desk.x-.7,z:desk.z+.5});for(let i=0;i<40;i++)e.npcs.tick(.05,e.doors,[...e.players.values()]);
 assert.deepEqual({x:desk.x,z:desk.z},post);assert.ok(Math.hypot(visitor.x-desk.x,visitor.z-desk.z)>.9);
});

test('over a long run no two NPCs on a floor ever share a spot',()=>{
 const e=new OfficeEngine();e.npcs.clock=()=>10*60;for(const [id,floor,x,z] of [['g','G',0,13],['it','1',-28,0],['sm','3',-35,12]] as const){const p=e.add(id,id,id,DEFAULT_AVATAR,'owner','IT');Object.assign(p,{floor,x,z,floors:['1','3']});}
 let closest=Infinity;
 for(let i=0;i<2400;i++){e.npcs.tick(.05,e.doors,[...e.players.values()]);if(i<20||i%10)continue;const s=e.npcs.states;
  for(let a=0;a<s.length;a++)for(let b=a+1;b<s.length;b++)if(s[a].floor===s[b].floor&&!s[a].away&&!s[b].away)closest=Math.min(closest,Math.hypot(s[a].x-s[b].x,s[a].z-s[b].z));}
 assert.ok(closest>=.5,`closest pair ${closest.toFixed(2)} m`);
});
