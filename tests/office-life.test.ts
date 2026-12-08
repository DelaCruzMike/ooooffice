import test from 'node:test';import assert from 'node:assert/strict';
import {OfficeEngine} from '../shared/engine';import {chatZone,canReceiveChat,cleanChat} from '../shared/chat';
import {IT_ROOMS,NEW_FURNITURE,IT_BEDS,floorCanStand,floorRoomAt,floorConfig,resolveVoice} from '../shared/building';
import {DEFAULT_AVATAR,entrance,PROTOCOL_VERSION} from '../shared/world';import {pathfind,npcDepartment} from '../shared/npcs';
function player(e:OfficeEngine,id:string,floor:'G'|'1'|'3'='1',room='1:hallway'){const p=e.add(id,id,id,DEFAULT_AVATAR,'owner','IT');Object.assign(p,{floor,room,x:-24,z:0});return p;}
test('expanded IT has fifteen locations and two distinct fourteen-cubicle rooms',()=>{assert.equal(IT_ROOMS.length,15);for(const room of ['it-engineering','it-employees'])assert.equal(NEW_FURNITURE.filter(f=>f.room===room&&f.kind==='cubicle').length,14);assert.equal(IT_ROOMS.find(r=>r.id==='it-veranda')!.w,6);assert.equal(PROTOCOL_VERSION,14);});
test('all IT bed exits are walkable and rest can be exited without becoming trapped',()=>{const e=new OfficeEngine(),p=player(e,'a','1','it-sleeping');for(const b of IT_BEDS){assert.ok(floorCanStand(b.exit,'1'),b.id);Object.assign(p,b.exit);e.action('a','bed',{id:b.id});assert.equal(p.bed,b.id);e.action('a','stand',{});assert.equal(p.bed,null);assert.ok(floorCanStand(p,'1'));}});
test('automatic chat routing separates rooms, floors and cabin; stale submissions rejected',()=>{const e=new OfficeEngine(),a=player(e,'a','1','it-pantry'),b=player(e,'b','1','it-pantry'),c=player(e,'c','3','pantry');const m=e.action(a.id,'chat',{zone:chatZone(a).id,text:'Hello pantry'})!;assert.ok(m);assert.ok(canReceiveChat(b,m));assert.equal(canReceiveChat(c,m),false);b.room='1:hallway';assert.equal(canReceiveChat(b,m),false);a.inElevator=true;assert.equal(e.action(a.id,'chat',{zone:m.zone,text:'stale'}),null);assert.equal(chatZone(a).id,'cabin:main');assert.equal(cleanChat('\0 hello \u0001'),'hello');});
test('chat rejects omitted zones and enforces rate/length while retaining text as plain data',()=>{const e=new OfficeEngine(),p=player(e,'a');assert.equal(e.action('a','chat',{text:'missing zone'}),null);const m=e.action('a','chat',{zone:chatZone(p).id,text:'<script>alert(1)</script>'+'x'.repeat(600)})!;assert.equal(m.text.length,500);assert.equal(e.action('a','chat',{zone:m.zone,text:'spam'}),null);assert.equal('messages' in e.snapshot(),false);});
test('new rooms use door privacy and veranda stays within safety bounds',()=>{const e=new OfficeEngine(),p=player(e,'a');for(const id of ['it-pantry','it-sleeping','it-employees']){p.room=id;e.doors[id].closed=true;assert.match(resolveVoice(p,e.doors),/private/);}const r=IT_ROOMS.find(r=>r.id==='it-veranda')!;assert.equal(floorCanStand({x:r.x+r.w/2,z:r.z},'1'),false);assert.equal(pathfind({x:-24,z:0},{x:r.x,z:r.z},'1',e.doors,false,'guard').length,0);});
test('staff identities stay unique through schedules and NPCs respect restricted rooms',()=>{const e=new OfficeEngine();player(e,'a','1');player(e,'b','3');for(let i=0;i<1400;i++)e.npcs.tick(.25,e.doors,[...e.players.values()]);const states=e.npcs.states;assert.equal(new Set(states.map(n=>n.name)).size,states.length);assert.equal(states.filter(n=>n.profile==='guard').length,4);assert.equal(states.filter(n=>n.profile==='custodian').length,5);assert.equal(states.filter(n=>n.name==='Joms').length,1);for(const n of states.filter(n=>n.floor==='1'&&n.profile!=='cat'))assert.ok(!['it-veranda','it-server','it-storage','it-manager'].includes(floorRoomAt(n,'1')),n.name);});

test('staff badges identify the current floor and distinguish every staff role',()=>{
 const e=new OfficeEngine();
 const guard=e.npcs.states.find(n=>n.name==='Jay-R')!;
 assert.equal(npcDepartment(guard),'Security · IT Department');
 guard.floor='3';assert.equal(npcDepartment(guard),'Security · Social Media / Marketing');
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.name==='Joms')!),'Custodian · Administration & HR');assert.equal(npcDepartment(e.npcs.states.find(n=>n.name==='Daisy')!),'HR Manager · Administration & HR');
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.name==='Ate Minda')!),'Custodian · IT Department');
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.profile==='receptionist')!),'Reception · Lobby');
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.profile==='ambient')!),'Visitor · Lobby');
});
