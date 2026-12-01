import test from 'node:test';
import assert from 'node:assert/strict';
import {NpcSystem,npcDepartment,type NpcState} from '../shared/npcs';
import {floorCanStand} from '../shared/building';
import {LOBBY_LAYOUT,LOBBY_SEATS} from '../shared/lobby';
import {makePlayer,newDoors} from '../shared/world';

function lobbyGuest(){return {...makePlayer('guest','Guest'),floor:'G' as const,room:'G:hallway',x:0,z:4};}

test('lobby staff animate their jobs while both bar guests keep their reserved seats',()=>{
 const system=new NpcSystem(),guest=lobbyGuest(),doors=newDoors();
 const reception=system.states.filter(n=>n.profile==='receptionist');
 const bartender=system.states.find(n=>n.profile==='bartender')!;
 const barGuests=system.states.filter(n=>n.seat);
 assert.equal(reception.length,3);assert.equal(barGuests.length,2);
 assert.equal(new Set(barGuests.map(n=>n.seat)).size,2);
 assert.equal(npcDepartment(bartender),'Bartender · Lobby');
 const phases=new Map<string,Set<NpcState['animation']>>();let servingMessage=false;
 for(let tick=0;tick<600;tick++){
  system.tick(.05,doors,[guest]);
  for(const npc of [...reception,bartender,...barGuests]){
   if(!phases.has(npc.id))phases.set(npc.id,new Set());phases.get(npc.id)!.add(npc.animation);
  }
  servingMessage ||= bartender.animation==='serve'&&Boolean(bartender.bubble);
  for(const npc of barGuests){const seat=LOBBY_SEATS.find(s=>s.id===npc.seat)!;
   assert.ok(seat);assert.equal(npc.x,seat.x);assert.equal(npc.z,seat.z);assert.equal(npc.y,seat.y);assert.equal(npc.rotation,seat.rotation);
  }
 }
 assert.deepEqual(phases.get(bartender.id),new Set(['shake','serve','look']));assert.ok(servingMessage);
 for(const npc of reception)assert.deepEqual(phases.get(npc.id),new Set(['type','look','chat']));
 for(const npc of barGuests)assert.deepEqual(phases.get(npc.id),new Set(['chat','coffee']));
});

test('entrance security approaches around the scanner post, checks the visitor and returns',()=>{
 const system=new NpcSystem(),guest=lobbyGuest(),doors=newDoors();
 const guard=system.states.find(n=>n.profile==='lobby-security')!;
 for(let tick=0;tick<20;tick++)system.tick(.05,doors,[guest]);
 assert.equal(String(guard.animation),'look');assert.equal(guard.x,LOBBY_LAYOUT.security.x);
 Object.assign(guest,LOBBY_LAYOUT.securityCheck);
 let checked=false,returned=false,checkTicks=0;
 for(let tick=0;tick<230;tick++){
  system.tick(.05,doors,[guest]);
  assert.ok(floorCanStand(guard,'G',.28),`Guard crossed an obstacle at ${guard.x}, ${guard.z}`);
  if(guard.animation==='check'){checked=true;checkTicks++;assert.ok(Math.hypot(guard.x-guest.x,guard.z-guest.z)<1.1);}
  if(checked&&guard.animation==='look'&&Math.hypot(guard.x-LOBBY_LAYOUT.security.x,guard.z-LOBBY_LAYOUT.security.z)<.01)returned=true;
 }
 assert.ok(checked);assert.ok(checkTicks>=85&&checkTicks<=95,'Pat-down should last about 4.5 seconds');assert.ok(returned);
 assert.equal(guard.floor,'G');
});

test('the entrance guard returns safely if a visitor walks away during screening',()=>{
 const system=new NpcSystem(),guest=lobbyGuest(),doors=newDoors();Object.assign(guest,LOBBY_LAYOUT.securityCheck);
 const guard=system.states.find(n=>n.profile==='lobby-security')!;
 for(let tick=0;tick<25;tick++)system.tick(.05,doors,[guest]);
 guest.z=5;
 for(let tick=0;tick<100;tick++){system.tick(.05,doors,[guest]);assert.ok(floorCanStand(guard,'G',.28));}
 assert.equal(guard.animation,'look');assert.equal(guard.x,LOBBY_LAYOUT.security.x);assert.equal(guard.z,LOBBY_LAYOUT.security.z);
});
