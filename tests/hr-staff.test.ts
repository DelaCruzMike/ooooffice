import test from 'node:test';
import assert from 'node:assert/strict';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR} from '../shared/world';
import {floorSeats,floorRoomAt,floorCanStand,floorConfig} from '../shared/building';
import {OFFICE_SHIFT,officePhase,STAFF,LINES,staffLine,greeting} from '../shared/staff';
import {npcDepartment} from '../shared/npcs';

const OFFICE=['Daisy','RJ','Ding Dong','Adrian','Marie','Dee','Larz','Edward','Cheska'];
const at=(h:number,m=0)=>h*60+m;
function floorTwo(minutes:number,watch=true){const e=new OfficeEngine();let clock=minutes;e.npcs.clock=()=>clock;
 if(watch){const p=e.add('v','v','Visitor',DEFAULT_AVATAR,'owner','HR');Object.assign(p,{floor:'2',floors:['2'],...floorConfig('2').spawn,room:'2:hallway'});}
 return {e,set:(m:number)=>{clock=m;},staff:(name:string)=>e.npcs.states.find(n=>n.name===name)!,run:(ticks:number)=>{for(let i=0;i<ticks;i++)e.npcs.tick(.25,e.doors,[...e.players.values()]);}};}

test('office hours: 8 working hours, a 1-hour lunch in the middle and two 15-minute breaks',()=>{
 const minutes=Array.from({length:24*60},(_,m)=>officePhase(m)),count=(p:string)=>minutes.filter(x=>x===p).length;
 assert.equal(count('work'),8*60-30);assert.equal(count('break'),30);assert.equal(count('lunch'),60);
 assert.equal(officePhase(at(8,30)),'off');assert.equal(officePhase(at(9,30)),'work');assert.equal(officePhase(at(10,35)),'break');assert.equal(officePhase(at(13,30)),'lunch');assert.equal(officePhase(at(15,40)),'break');assert.equal(officePhase(at(18,5)),'off');
 const lunch=(OFFICE_SHIFT.lunch+OFFICE_SHIFT.lunchLength/2-OFFICE_SHIFT.start)/(OFFICE_SHIFT.end-OFFICE_SHIFT.start);assert.ok(lunch>.4&&lunch<.6,'lunch falls in the middle of the day');
 // Everyone is staggered a little, so they never all get up at once.
 assert.ok(new Set(OFFICE.map(n=>STAFF[n].offset)).size>=6);
});

test('Administration & HR has its people: HR manager, two VPs, three HR staff and three recruiters, each at their own desk',()=>{
 const e=new OfficeEngine(),seats=floorSeats('2');
 for(const name of OFFICE){const n=e.npcs.states.find(n=>n.name===name);assert.ok(n,name);assert.equal(n.profile,'office');assert.ok(seats.some(s=>s.id===STAFF[name].desk),`${name} desk`);}
 assert.equal(new Set(OFFICE.map(n=>STAFF[n].desk)).size,OFFICE.length);
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.name==='Ding Dong')!),'Vice President · Administration & HR');
 assert.equal(npcDepartment(e.npcs.states.find(n=>n.name==='Cheska')!),'Recruitment · Administration & HR');
 for(const name of ['Chester','Jay-R','Raymond'])assert.equal(STAFF[name].base,'hr-security');for(const name of ['Ate Neko','Ate Minda','Joms','Lai'])assert.equal(STAFF[name].base,'hr-custodians');
});

test('at 9 the office staff come up in the lift and walk to their desks; by mid-morning everyone is at work',()=>{
 const f=floorTwo(at(8,45));f.run(4);assert.ok(OFFICE.every(name=>f.staff(name).away),'nobody in before 9');
 f.set(at(9,20));f.run(2);const arrived=OFFICE.map(name=>f.staff(name)).filter(n=>!n.away);assert.ok(arrived.length&&arrived.every(n=>Math.hypot(n.x-floorConfig('2').spawn.x,n.z-floorConfig('2').spawn.z)<2),'they step out of the lift');
 f.run(1600);
 for(const name of OFFICE){const n=f.staff(name);assert.ok(!n.away,name);assert.equal(n.seat,STAFF[name].desk,`${name} at ${n.x.toFixed(1)},${n.z.toFixed(1)}`);assert.ok(['type','read','phone','look'].includes(n.animation));}
 // Working means sitting at the desk, not wandering: nobody moves in another few minutes of work.
 const before=OFFICE.map(name=>({x:f.staff(name).x,z:f.staff(name).z}));f.set(at(9,40));f.run(400);OFFICE.forEach((name,i)=>assert.ok(Math.hypot(f.staff(name).x-before[i].x,f.staff(name).z-before[i].z)<.01,name));
});

test('lunch is in the pantry, the afternoon break on the veranda, and at 6 they leave by the lift',()=>{
 const f=floorTwo(at(10));f.run(4);f.set(at(13,25));f.run(1600);
 for(const name of OFFICE)assert.equal(floorRoomAt(f.staff(name),'2'),'hr-pantry',name);assert.ok(OFFICE.every(name=>f.staff(name).seat?.startsWith('hr-pantry')),'seated for lunch');
 f.set(at(15,42));f.run(1600);const onBreak=OFFICE.filter(name=>officePhase(at(15,42),STAFF[name].offset)==='break');assert.ok(onBreak.length>=5);
 for(const name of onBreak)assert.equal(floorRoomAt(f.staff(name),'2'),'hr-veranda',name);
 f.set(at(18,20));f.run(1600);for(const name of OFFICE)assert.equal(f.staff(name).away,true,name);
 assert.ok(!f.e.snapshotFor('v').npcs.some(n=>OFFICE.includes(n.name)),'off-shift staff are not in the snapshot');
});

test('with nobody on the floor the staff are simply where the schedule says',()=>{
 const f=floorTwo(at(11),false);f.run(1);for(const name of OFFICE)assert.equal(f.staff(name).seat,STAFF[name].desk,name);
 f.set(at(22));f.run(1);for(const name of OFFICE)assert.equal(f.staff(name).away,true,name);
});

test('guards keep the security room manned between patrols, custodians use their own room, and everyone stays in bounds',()=>{
 const e=new OfficeEngine();e.npcs.clock=()=>at(10);
 // Visitors on each floor, away from the lifts (staff only change floors where nobody sees them vanish or appear).
 for(const [id,floor] of [['a','1'],['b','2'],['c','3']] as const){const p=e.add(id,id,id,DEFAULT_AVATAR,'owner','HR'),b=floorConfig(floor).bounds;Object.assign(p,{floor,floors:['1','2','3'],x:b.x+b.w/2-3,z:b.z,room:`${floor}:hallway`});}
 const seen=new Map<string,Set<string>>();
 for(let i=0;i<8000;i++){e.npcs.tick(.25,e.doors,[...e.players.values()]);if(i%40)continue;
  for(const n of e.npcs.states.filter(n=>!n.away&&['guard','custodian'].includes(n.profile))){const room=floorRoomAt(n,n.floor);(seen.get(n.name)??seen.set(n.name,new Set()).get(n.name)!).add(`${n.floor}:${room}`);
   assert.ok(n.seat||floorCanStand(n,n.floor,.2),`${n.name} stands somewhere standable`);
   if(n.profile==='guard')assert.ok(room!=='hr-custodians',`${n.name} not in the custodians' room`);if(n.profile==='custodian')assert.ok(room!=='hr-security',`${n.name} not in the security room`);}}
 for(const name of ['Chester','Jay-R','Raymond'])assert.ok(seen.get(name)!.has('2:hr-security'),`${name} spends time in the security room`);
 for(const name of ['Ate Neko','Ate Minda','Joms','Lai'])assert.ok(seen.get(name)!.has('2:hr-custodians'),`${name} spends time in the custodians' room`);
 for(const name of ['Chester','Jay-R','Raymond'])assert.ok([...seen.get(name)!].some(k=>k.startsWith('1:')||k.startsWith('3:')),`${name} patrols other floors`);
});

test('talking to staff: they say their lines in turn, with a greeting for the time of day, and the bubble clears',()=>{
 const f=floorTwo(at(9,30));f.run(4);const daisy=f.staff('Daisy'),p=f.e.players.get('v')!;Object.assign(p,{x:daisy.x+1,z:daisy.z+1});
 f.e.action('v','npc:talk',{id:daisy.id});assert.equal(daisy.bubble,'Good morning! How can HR help you today?');
 f.e.npcs.talk(daisy,p);assert.equal(daisy.bubble,LINES.Daisy[1]);f.set(at(14,30));f.run(30);assert.equal(daisy.bubble,'','the bubble clears after a few seconds');
 for(let i=2;i<LINES.Daisy.length+1;i++)f.e.npcs.talk(daisy,p);assert.equal(daisy.bubble,'Good afternoon! How can HR help you today?','the lines go round again');
 // Too far away: nothing happens.
 const far=f.staff('Cheska');far.bubble='';f.e.action('v','npc:talk',{id:far.id});assert.equal(far.bubble,'');
 // Everyone on staff has something to say.
 for(const n of f.e.npcs.states.filter(n=>n.profile!=='cat'))assert.ok(staffLine(n.name,n.profile,0,at(10)).length>2,n.name);
 assert.equal(greeting(at(20)),'Good evening');
});
