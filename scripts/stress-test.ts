// Stress test: a full office (50 people, the server's limit) on a local server with cloud services off.
// Twelve people hold a meeting behind a closed, locked door on floor 4, twenty sit in a town hall in the IT
// auditorium, others play games, walk, sprint, chat and ride the lift, and one misbehaving client floods the
// server. It measures how steady the updates stay for everyone, how long a step takes to show, the server's
// CPU and memory, and the data each person receives. Run: npm run stresstest (STRESS_SECONDS=90 by default).
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Client,type Room} from 'colyseus.js';
import {applyPatch,type Patch} from '../shared/sync.js';
import {PROTOCOL_VERSION,ACTIVITIES,doorRects,type Snapshot,type ChatMessage} from '../shared/world.js';
import {floorSeats,floorConfig,type FloorId} from '../shared/building.js';
import {HOME_COMPANY} from '../shared/companies';

const port=2583,key=randomBytes(24).toString('hex'),url=`http://127.0.0.1:${port}`,seconds=Number(process.env.STRESS_SECONDS||90);
const child=spawn(process.execPath,[...(process.env.STRESS_PROFILE?['--cpu-prof','--cpu-prof-dir='+process.env.STRESS_PROFILE]:[]),'--import','tsx','server/index.ts'],{env:{...process.env,NODE_ENV:'test',ENABLE_LOAD_TEST:'true',LOAD_TEST_KEY:key,PORT:String(port),SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',LIVEKIT_URL:'',LIVEKIT_API_KEY:'',LIVEKIT_API_SECRET:''},stdio:['ignore','pipe','pipe']});
let serverErrors='',stopping=false;child.stderr.on('data',b=>serverErrors+=String(b).slice(0,2000));child.on('exit',code=>{if(!stopping)serverErrors+=`\nServer exited (${code}).`;});
const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms)),step=(s:string)=>{if(process.env.STRESS_DEBUG)console.error(new Date().toISOString().slice(11,19),s);};
const N=50,ABUSER=49,rooms:Room[]=[],states=new Map<number,Snapshot>(),gaps=new Map<number,number[]>(),lastPatch=new Map<number,number>(),bytes=new Map<number,number>(),chats=new Map<number,ChatMessage[]>();
const disconnects:number[]=[];let measuring=false;
const pct=(xs:number[],q:number)=>{if(!xs.length)return 0;const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(q*s.length))];};
const me=(i:number)=>states.get(i)?.players.find(p=>p.id===rooms[i].sessionId);
const metrics=async()=>{let m:any;rooms[0].onMessage('test:metrics',x=>m=x);rooms[0].send('test:metrics');for(let i=0;i<40&&!m;i++)await pause(25);return m;};
const report:any={kind:'stress-50',seconds,passed:false,checks:[],findings:[]};

// Who does what.
const meeting=floorSeats('4').filter(s=>s.room==='sales-meeting-small').slice(0,12);
const townHall=floorSeats('1').filter(s=>s.room==='it-auditorium').slice(0,20);
const plan:{floor:FloorId;x:number;z:number;seat?:string;role:string}[]=[];
meeting.forEach(s=>plan.push({floor:'4',x:s.x,z:s.z,seat:s.id,role:'meeting'}));
townHall.forEach(s=>plan.push({floor:'1',x:s.x,z:s.z,seat:s.id,role:'town hall'}));
const knockAt=doorRects('sales-meeting-small')[0];plan.push({floor:'4',x:knockAt.x,z:knockAt.z+1.4,role:'knocker'});
const pool=ACTIVITIES.find(a=>a.kind==='pool'&&a.room==='lounge')!,chess=ACTIVITIES.find(a=>a.kind==='chess'&&a.room==='lounge')!;
plan.push({floor:'3',x:pool.position.x+1.6,z:pool.position.z,role:'pool'},{floor:'3',x:pool.position.x-1.6,z:pool.position.z,role:'pool'});
plan.push({floor:'3',x:chess.position.x+1,z:chess.position.z,role:'chess'},{floor:'3',x:chess.position.x-1,z:chess.position.z,role:'chess'});
const walkFloors:FloorId[]=['2','3','4','G','1','2','4','3','4','2'];
for(const f of walkFloors){const s=floorConfig(f).spawn;plan.push({floor:f,x:s.x,z:s.z,role:'walker'});}
while(plan.length<ABUSER){const s=floorConfig('G').landing;plan.push({floor:'G',x:s.x,z:s.z,role:'lift'});}
plan.push({floor:'3',x:floorConfig('3').spawn.x,z:floorConfig('3').spawn.z,role:'flooder'});

try{
 for(let i=0;i<100;i++){try{if((await fetch(url+'/health')).ok)break;}catch{}await pause(100);}
 step('joining');
 const joinTimes:number[]=[];
 for(let i=0;i<N;i++){const token=key+':stress-'+i,t=performance.now();
  const result=await fetch(url+'/api/session',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({company:HOME_COMPANY})}).then(r=>r.json());
  const r=await new Client(url).joinById(result.roomId,{token,protocol:PROTOCOL_VERSION});joinTimes.push(performance.now()-t);rooms.push(r);
  r.onMessage('snapshot',(s:Snapshot)=>states.set(i,s));
  r.onMessage('patch',(p:Patch)=>{const s=states.get(i);if(s)states.set(i,applyPatch(s,p));const now=performance.now();if(measuring){const last=lastPatch.get(i);if(last)(gaps.get(i)??gaps.set(i,[]).get(i)!).push(now-last);bytes.set(i,(bytes.get(i)||0)+JSON.stringify(p).length);}lastPatch.set(i,now);});
  r.onMessage('chat',(m:ChatMessage)=>(chats.get(i)??chats.set(i,[]).get(i)!).push(m));
  for(const t of['heartbeat','door:requests','notice','voice:zone','removed'])r.onMessage(t,()=>{});
  r.onLeave(()=>{if(!stopping)disconnects.push(i);});
  r.send('sync');
 }
 report.join={meanMs:Math.round(joinTimes.reduce((a,b)=>a+b,0)/N),maxMs:Math.round(Math.max(...joinTimes))};
 // A 51st person is turned away cleanly.
 try{const token=key+':stress-extra',result=await fetch(url+'/api/session',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({company:HOME_COMPANY})}).then(r=>r.json());const extra=await new Client(url).joinById(result.roomId,{token,protocol:PROTOCOL_VERSION});await extra.leave();report.findings.push('A 51st person was let in (limit is 50).');}
 catch(e){report.checks.push(`A 51st person is refused: "${(e as Error).message}".`);}

 step('placing');
 // Everyone takes their place.
 plan.forEach((p,i)=>rooms[i].send('test:at',{floor:p.floor,x:p.x,z:p.z}));await pause(400);
 plan.forEach((p,i)=>{if(p.seat)rooms[i].send('seat',{id:p.seat});});await pause(600);
 const seated=plan.filter((p,i)=>p.seat&&me(i)?.seat===p.seat).length;assert.equal(seated,32,`${seated} of 32 seated`);report.checks.push('12 people seated in the floor 4 meeting room, 20 in the IT auditorium.');
 // The knocker asks to come in, the host lets them in, then the meeting closes and locks its door.
 step('doors');
 // Doors are closed by someone standing next to them: the host steps over, closes it, and later sits back down.
 const closeDoor=async(i:number,room:string,floor:FloorId)=>{const d=doorRects(room)[0],inside=doorRects(room)[0].z>plan[i].z?-1.2:1.2;rooms[i].send('test:at',{floor,x:d.x,z:d.z+inside});await pause(300);rooms[i].send('door:close',{room});await pause(900);rooms[i].send('test:at',{floor,x:plan[i].x,z:plan[i].z});await pause(300);rooms[i].send('seat',{id:plan[i].seat});await pause(300);};
 await closeDoor(0,'sales-meeting-small','4');assert.equal(states.get(5)!.doors['sales-meeting-small'].closed,true,'meeting door closed');
 const knocker=plan.findIndex(p=>p.role==='knocker');rooms[knocker].send('door:request',{room:'sales-meeting-small'});await pause(1200);
 let requests:any[]=[];rooms[0].onMessage('door:requests',r=>requests=r);await pause(700);
 assert.ok(requests.some(r=>r.visitor===rooms[knocker].sessionId),'the host sees the knock');
 rooms[0].send('door:admit',{room:'sales-meeting-small',request:requests[0].id});await pause(1200);
 assert.equal(states.get(knocker)!.doors['sales-meeting-small'].closed,false,'admitted: the door opens');
 rooms[knocker].send('test:at',{floor:'4',x:knockAt.x,z:knockAt.z+3});await pause(6000);
 await closeDoor(0,'sales-meeting-small','4');rooms[0].send('meeting',{room:'sales-meeting-small',locked:true});await closeDoor(12,'it-auditorium','1');await pause(800);
 assert.equal(states.get(15)!.doors['it-auditorium'].closed,true,'town hall door closed');
 assert.equal(states.get(5)!.locks['sales-meeting-small'].locked,true,'meeting locked');assert.equal(states.get(5)!.doors['sales-meeting-small'].closed,true,'meeting door closed');
 report.checks.push('Knock, admit, close and lock all work with the office full.');
 step('games');
 // Games start.
 const [p1,p2]=plan.map((p,i)=>p.role==='pool'?i:-1).filter(i=>i>=0),[c1,c2]=plan.map((p,i)=>p.role==='chess'?i:-1).filter(i=>i>=0);
 for(const i of[p1,p2])rooms[i].send('game:join',{activity:pool.id});for(const i of[c1,c2])rooms[i].send('game:join',{activity:chess.id});await pause(500);

 // Run: walkers walk and sprint in circles, meetings chat, the lift goes up and down, the flooder floods.
 const walkers=plan.map((p,i)=>p.role==='walker'?i:-1).filter(i=>i>=0),lifters=plan.map((p,i)=>p.role==='lift'?i:-1).filter(i=>i>=0);
 step('run');
 const before=await metrics();measuring=true;const started=Date.now();let tick=0,moves=0;const stepDelays:number[]=[];
 // Like the website: every 50 ms the steps just taken (shared/movement.ts); a jump travels in a step.
 const count=new Map<number,number>(),walk=(i:number,x:number,z:number,run=false,jump=false)=>{const n=(count.get(i)||0)+1;count.set(i,n+1);const step=(flags:number)=>[Math.round(x*1000),Math.round(z*1000),flags,null,250];rooms[i].send('input',{n,s:[step(Number(run)+(jump?2:0)),step(Number(run))]});};
 const timer=setInterval(()=>{tick++;walkers.forEach((i,k)=>{if(tick%40<30){const a=tick*.05+k;walk(i,Math.cos(a),Math.sin(a),k%2===0,tick%60===k);}else if(tick%40===30)walk(i,0,0);});
  if(tick%25===0){rooms[tick/25%12].send('chat',{zone:`4:room:sales-meeting-small`,text:`Meeting note ${tick}`,scope:'room'});rooms[12+tick/25%20].send('chat',{zone:`1:room:it-auditorium`,text:`Question ${tick}`,scope:'room'});}
  if(tick%150===10)lifters.forEach(i=>rooms[i].send('elevator:call'));if(tick%150===40)lifters.forEach(i=>rooms[i].send('elevator:enter'));if(tick%150===60)rooms[lifters[0]].send('elevator:select',{floor:['1','2','3','4'][tick/150%4|0]});if(tick%150===120)lifters.forEach(i=>rooms[i].send('elevator:exit'));
  if(tick%12===0&&tick%40<28)rooms[c1].send('game:chess',{activity:chess.id,from:'e2',to:'e4'});
 },50);
 // How long until a step shows up: a walker who has stopped starts again; measure until the server says they're moving.
 const probe=setInterval(()=>{const i=walkers[3];if(tick%40===34){const t=performance.now();walk(i,1,0);walk(i,1,0);const check=setInterval(()=>{if(me(i)?.moving){stepDelays.push(performance.now()-t);clearInterval(check);}else if(performance.now()-t>2000)clearInterval(check);},5);moves++;}},50);
 // The flooder: snapshots on repeat, nonsense input, oversized chat, unknown messages.
 const flood=setInterval(()=>{if(process.env.STRESS_FLOOD==='0')return;const r=rooms[ABUSER];for(let k=0;k<10;k++)r.send('sync');r.send('input',{x:NaN,z:Infinity});r.send('input','junk');r.send('input',{n:-1,s:'junk'});r.send('input',{n:tick,s:Array(5000).fill([1e9,NaN,99,'x',-1])});r.send('chat',{zone:'x',text:'x'.repeat(4000)});r.send('nope:'+tick,{});r.send('game:chess',{activity:'nope',from:{},to:[]});},50);
 const healthDelays:number[]=[];
 const heapSamples:number[]=[];
 while(Date.now()-started<seconds*1000){await pause(1000);const t=performance.now();await fetch(url+'/health');healthDelays.push(performance.now()-t);if((Date.now()-started)%20000<1000){const m=await metrics();if(m)heapSamples.push(Math.round(m.memory.heapUsed/2**20));}
  for(let i=0;i<N;i++){if(i===ABUSER)continue;const s=states.get(i),self=me(i);assert.ok(s&&self,`client ${i} has state`);assert.ok(s.players.every(p=>self.inElevator?p.inElevator:!p.inElevator&&p.floor===self.floor),`client ${i} only sees their own floor`);}
  for(let i=0;i<12;i++)assert.equal(me(i)?.seat,plan[i].seat,`meeting seat ${i} kept`);}
 clearInterval(timer);clearInterval(probe);clearInterval(flood);measuring=false;const after=await metrics();
 step('reconnect');
 // A meeting member's connection drops (Wi-Fi blip): they keep their seat, come back in the same place, and nobody
 // else ever sees them leave.
 {const i=7,token=rooms[i].reconnectionToken,seat=me(i)!.seat,watcher=3;let vanished=false;const look=setInterval(()=>{if(!states.get(watcher)!.players.some(p=>p.id===rooms[i].sessionId))vanished=true;},20);
  stopping=true;(rooms[i].connection as any).transport.ws.close();await pause(1500);
  const back=await new Client(url).reconnect(token);let fresh:Snapshot|undefined;back.onMessage('snapshot',(s:Snapshot)=>fresh=s);for(const t of['patch','heartbeat','door:requests','notice','voice:zone','chat'])back.onMessage(t,()=>{});await pause(800);stopping=false;clearInterval(look);
  assert.equal(back.sessionId,rooms[i].sessionId,'same session');assert.ok(fresh,'a fresh snapshot on return');assert.equal(fresh!.players.find(p=>p.id===back.sessionId)?.seat,seat,'still in their seat');assert.ok(!vanished,'never disappeared for others');rooms[i]=back;
  report.checks.push('A dropped connection comes back within seconds to the same seat; others never see them leave.');}
 step('report');
 // Chat stays in the room it was said in.
 const meetingChats=chats.get(3)?.filter(m=>m.text.startsWith('Meeting note')).length||0,leaked=[...chats].filter(([i])=>i>=12&&i<ABUSER).some(([,ms])=>ms.some(m=>m.text.startsWith('Meeting note')));
 assert.ok(meetingChats>10,'meeting chat arrives');assert.ok(!leaked,'meeting chat never reaches anyone outside');report.checks.push(`Meeting chat (${meetingChats} lines) reached only the meeting; town hall questions only the auditorium.`);
 const all=[...gaps].filter(([i])=>i!==ABUSER).flatMap(([,g])=>g),wall=(after.at-before.at)/1000,cpu=(after.cpu.user+after.cpu.system-before.cpu.user-before.cpu.system)/1e6;
 const perFloor:Record<string,number>={};for(const [i,b] of bytes)if(i!==ABUSER){const f=plan[i].floor;perFloor[f]=Math.max(perFloor[f]||0,Math.round(b/wall/1024*10)/10);}
 report.updates={medianGapMs:Math.round(pct(all,.5)),p95GapMs:Math.round(pct(all,.95)),p99GapMs:Math.round(pct(all,.99)),maxGapMs:Math.round(all.reduce((a,b)=>Math.max(a,b),0))};
 report.stepToScreenMs={median:Math.round(pct(stepDelays,.5)),max:Math.round(stepDelays.reduce((a,b)=>Math.max(a,b),0)),samples:stepDelays.length};
 report.server={cpuShareOfOneCore:Math.round(cpu/wall*1000)/1000,meanTickMs:Math.round((after.totalMs-before.totalMs)/Math.max(1,after.ticks-before.ticks)*100)/100,maxTickMs:Math.round(after.maxMs*10)/10,rssMB:{before:Math.round(before.memory.rss/2**20),after:Math.round(after.memory.rss/2**20)},heapMB:{before:Math.round(before.memory.heapUsed/2**20),after:Math.round(after.memory.heapUsed/2**20)},healthMs:{median:Math.round(pct(healthDelays,.5)),max:Math.round(healthDelays.reduce((a,b)=>Math.max(a,b),0))},heapEvery20sMB:heapSamples};
 report.downloadKBps={perPersonByFloorMax:perFloor,patchBytesPerPersonPerSecond:Math.round(((after.patchBytes-before.patchBytes)/(N*wall))/102.4)/10};
 const others=disconnects.filter(i=>i!==ABUSER);assert.equal(others.length,0,`disconnected: ${others}`);
 report.checks.push(`No one dropped; the flooder ${disconnects.includes(ABUSER)?'was disconnected':'stayed connected'} while everyone else kept getting updates.`);
 report.passed=true;
}catch(e){report.error=(e as Error).stack;report.serverErrors=serverErrors;process.exitCode=1;}
finally{stopping=true;await Promise.all(rooms.map(r=>Promise.race([r.leave().catch(()=>{}),pause(2000)])));child.kill('SIGTERM');await writeFile('stress-test-report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
 // Sockets that never finished leaving would keep the script alive.
 setTimeout(()=>process.exit(),500).unref?.();setTimeout(()=>process.exit(),1500);}
