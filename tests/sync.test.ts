import test from 'node:test';
import assert from 'node:assert/strict';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR,ACTIVITIES,type Snapshot} from '../shared/world';
import {floorConfig,roomFloor,type FloorId} from '../shared/building';
import {SnapshotDiffer,SerializeCache,applyPatch} from '../shared/sync';

// Positions travel rounded to the centimetre; everything else must arrive exactly.
const normal=(s:Snapshot)=>JSON.parse(JSON.stringify(s,(k,v)=>typeof v==='number'&&['x','z','y','vy','rotation'].includes(k)?Math.round(v*100)/100:v));
const byId=<T extends {id:string}>(xs:T[])=>[...xs].sort((a,b)=>a.id.localeCompare(b.id));
const same=(client:Snapshot,server:Snapshot)=>{const c=normal(client),s=normal(server);assert.deepEqual(byId(c.players),byId(s.players));assert.deepEqual(byId(c.npcs),byId(s.npcs));assert.deepEqual(c.games,s.games);for(const k of ['elevator','doors','locks','roomSettings','links','inventory'])assert.deepEqual(c[k],s[k],k);};

test('updates rebuild exactly what the server sees, through floor changes, games, staff and the lift',()=>{
 const e=new OfficeEngine();let clock=10*60;e.npcs.clock=()=>clock;
 const ids=['a','b','c'];for(const id of ids){const p=e.add(id,id,id,DEFAULT_AVATAR,'owner','HR');Object.assign(p,{floor:'3',floors:['1','2','3','4'],...floorConfig('3').spawn,room:'3:hallway'});}
 const differs=new Map(ids.map(id=>[id,new SnapshotDiffer()])),client=new Map<string,Snapshot>();
 for(const id of ids){const s=e.snapshotFor(id);differs.get(id)!.diff(s);client.set(id,structuredClone(s));}
 const route:FloorId[]=['3','1','4','2','G','3'],pool=ACTIVITIES.find(a=>a.kind==='pool'&&roomFloor(a.room)==='1')!;
 for(let t=0;t<600;t++){
  e.tick(.05);if(t%2===0)e.npcs.tick(.1,e.doors,[...e.players.values()]);clock+=.05;
  if(t%100===50){const f=route[(t/100|0)%route.length];const p=e.players.get('a')!;Object.assign(p,{floor:f,...floorConfig(f).spawn,room:`${f}:hallway`});}
  if(t===220){const b=e.players.get('b')!;Object.assign(b,{floor:'1',x:pool.position.x+1.5,z:pool.position.z,room:pool.room});e.action('b','game:join',{activity:pool.id});}
  if(t===300)e.players.get('c')!.inElevator=true;if(t===380)e.players.get('c')!.inElevator=false;
  e.input('b',{x:Math.cos(t/20),z:Math.sin(t/20)});
  if(t%2===0){const snapshot=e.snapshot(),cache=new SerializeCache(),views=new Map<string,Snapshot>();
   for(const id of ids){const k=e.audience(id);let view=views.get(k);if(!view)views.set(k,view=e.snapshotFor(id,snapshot));const patch=differs.get(id)!.diff(view,cache);if(patch)client.set(id,applyPatch(client.get(id)!,structuredClone(patch)));same(client.get(id)!,view);}}
 }
});

test('staff who only walk are sent as a short position, not their whole record; games only when they change',()=>{
 const e=new OfficeEngine();e.npcs.clock=()=>10*60;const p=e.add('a','a','a',DEFAULT_AVATAR,'owner','HR');Object.assign(p,{floor:'2',floors:['2'],...floorConfig('2').spawn,room:'2:hallway'});
 const differ=new SnapshotDiffer();differ.diff(e.snapshotFor('a'));
 let motion=0,updates=0,bytes=0,full=0;for(let t=0;t<200;t++){e.npcs.tick(.1,e.doors,[p]);const s=e.snapshotFor('a'),patch=differ.diff(s);if(patch?.npcs){motion+=patch.npcs.motion.length;updates+=patch.npcs.updates.length;}bytes+=patch?JSON.stringify(patch).length:0;full+=JSON.stringify(s.npcs).length;}
 assert.ok(motion>updates*3,`${motion} moves, ${updates} full records`);assert.ok(bytes<full/3,`${bytes} bytes sent instead of ${full}`);
 // Nothing about games on a floor without games; a pool table on floor 1 is sent once, then only when it changes.
 assert.deepEqual(e.snapshotFor('a').games,{connect4:{},darts:{},chess:{},pool:{},bowling:{}});
 Object.assign(p,{floor:'1',floors:['1'],...floorConfig('1').spawn,room:'1:hallway'});const first=differ.diff(e.snapshotFor('a'))!;assert.ok(first.games?.pool&&Object.keys(first.games.pool).length>0);
 assert.equal(differ.diff(e.snapshotFor('a'))?.games,undefined);
 Object.assign(p,{floor:'2',...floorConfig('2').spawn,room:'2:hallway'});assert.ok(differ.diff(e.snapshotFor('a'))!.gamesRemoved!.some(k=>k.startsWith('pool/')),'games out of view are dropped');
});

test('one snapshot per audience: people on the same floor share it, the lift and each floor differ',()=>{
 const e=new OfficeEngine(),add=(id:string,floor:FloorId)=>{const p=e.add(id,id,id,DEFAULT_AVATAR,'member','HR');Object.assign(p,{floor,floors:['1','2','3','4'],approved:true,...floorConfig(floor).spawn,room:`${floor}:hallway`});return p;};
 add('a','3');add('b','3');add('c','1');const d=add('d','3');d.inElevator=true;const v=add('v','4');v.floors=['3'];
 assert.equal(e.audience('a'),e.audience('b'));assert.notEqual(e.audience('a'),e.audience('c'));assert.notEqual(e.audience('a'),e.audience('d'));assert.equal(e.audience('v'),'none');
 const s=e.snapshot();assert.deepEqual(e.snapshotFor('a',s),e.snapshotFor('b',s));
});
