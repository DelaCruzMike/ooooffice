import {chatZone,cleanChat} from './chat.js';
import {Elevator} from './elevator.js';
import {NpcSystem} from './npcs.js';
import {allRooms,floorGroundHeight,floorBeds,floorCanStand,floorSeats,mayEnter,mayManageFloor,roomFloor,floorRoomAt,floorConfig,resolveVoice} from './building.js';
import {dartLanding,dartHit} from './aim.js';
import {cleanRoomSettings,type RoomSettingsMap} from './room-settings.js';
import {newPool,rackPool,poolSide,onEight,canPlaceCue,poolShotClock,POOL_SEATS,newBowling,rackPins,bowlingProgress,type PoolMode,type BowlingGame} from './sports.js';
import type {SportsPhysics} from './sports-physics.js';
import { Chess } from 'chess.js';
import {JUMP,StepQueue,inputOf,ownPlace,seconds,takeStep,walk,type Own,type Steps} from './movement.js';
import { ACTIVITIES,BEDS,SEATS,EMOTES,PROTOCOL_VERSION,makePlayer,stepPlayer,jumpPlayer,groundHeight,canStand,roomAt,newLocks,newGames,newDarts,activityDistance,newChess,newGame,dropDisc,cleanAvatar,type Avatar,type Player,type Vec,type ChatMessage,type WorkLink,type Snapshot,type Role,type MoveInput,type Activity,newDoors,doorRect,doorRects,inside,ROOMS,type EntryRequest } from './world.js';
/** Points for a dart at (x, y); see dartHit for the board geometry. */
export function dartScore(x:number,y:number){return dartHit(x,y).score;}
/**
 * Every action a player can send to the live server (handled by `OfficeEngine.action`). The server registers exactly
 * these; Colyseus disconnects a client that sends anything unregistered, so a new action must be added here.
 */
export const PLAYER_ACTIONS=['elevator:call','elevator:enter','elevator:exit','elevator:select','elevator:open','elevator:close','status','emote','jump','stand','seat','bed','meeting','npc:talk','game:join','game:drop','game:reset','game:leave','game:resign','game:dart','game:chess','game:start','game:shot','game:place','door:open','door:close','door:request','door:admit','door:dismiss','chat'] as const;
export type Place={floor:Player['floor'];x:number;z:number;rotation:number};
export class OfficeEngine {
 roomSettings:RoomSettingsMap={};inventory='';npcs=new NpcSystem();
 players=new Map<string,Player>();/** A direction that is held until the next one (local preview and load tests). */inputs=new Map<string,MoveInput & {at:number}>();/** The website sends the very steps it took (movement.ts). */steps=new Map<string,StepQueue>();locks=newLocks();doors=newDoors();requests=new Map<string,EntryRequest>();private requestAt=new Map<string,number>();private physics=new Map<string,SportsPhysics>();private physicsLoading=new Map<string,Promise<SportsPhysics>>();games=newGames('3');itGames=newGames('1');salesGames=newGames('4');
 private gamesFor(a:Activity){const floor=roomFloor(a.room);return floor==='1'?this.itGames:floor==='4'?this.salesGames:this.games;}links:WorkLink[]=[];
 private sports(a:Activity){const floor=roomFloor(a.room);let pending=this.physicsLoading.get(floor);if(!pending){pending=import('./sports-physics.js').then(async m=>{await m.initSports();const physics=new m.SportsPhysics();this.physics.set(floor,physics);return physics;});this.physicsLoading.set(floor,pending);}return pending;}
 elevator=new Elevator(this.players);
 /** A visitor walked up to the lift: it is for people a company has approved. */
 liftRefused?:(p:Player)=>void;
 private rate=new Map<string,{chat:number;emote:number;dart:number;talk?:number}>();
 constructor(public practice=false){}
 add(id:string,userId:string,name:string,avatar:Avatar,role:Role,department:string){if(this.players.size>=50)throw new Error('The office is full. Please try again shortly.');const p=makePlayer(id,name,avatar);Object.assign(p,{userId,role,department});this.players.set(id,p);return p;}
 remove(id:string){this.elevator.state.occupants=this.elevator.state.occupants.filter(x=>x!==id);this.leaveGames(id);this.players.delete(id);this.inputs.delete(id);this.steps.delete(id);this.rate.delete(id);for(const k of this.requestAt.keys())if(k.startsWith(id+':'))this.requestAt.delete(k);for(const[k,r]of this.requests)if(r.visitor===id)this.requests.delete(k);this.updateDoors();for(const lock of Object.values(this.locks))if(lock.host===id){lock.host=null;lock.locked=false;}}
 input(id:string,data:unknown){if(!data||typeof data!=='object')return;if(Array.isArray((data as Steps).s)){if(!this.players.has(id))return;let q=this.steps.get(id);if(!q)this.steps.set(id,q=new StepQueue());q.add(data as Steps);return;}const {x,z,sprint,heading}=data as MoveInput;if(!Number.isFinite(x)||!Number.isFinite(z))return;const len=Math.max(1,Math.hypot(x,z));this.inputs.set(id,{x:x/len,z:z/len,sprint:sprint===true,heading:Number.isFinite(heading)?Math.atan2(Math.sin(heading!),Math.cos(heading!)):undefined,at:Date.now()});}
 private updateDoors(){const now=Date.now();for(const[id,d]of Object.entries(this.doors)){const occupants=[...this.players.values()].filter(p=>p.room===id);if(!occupants.length){d.closed=false;d.until=0;for(const[k,r]of this.requests)if(r.room===id)this.requests.delete(k);}else if(d.until&&now>=d.until&&!this.thresholdOccupied(id)){d.closed=true;d.until=0;}}for(const[k,r]of this.requests)if(r.expires<=now||!this.players.has(r.visitor)||this.players.get(r.visitor)?.room===r.room)this.requests.delete(k);}
 private thresholdOccupied(room:string){return [...this.players.values()].some(p=>p.floor===roomFloor(room)&&doorRects(room).some(d=>inside(p,d,.4)));}
 requestsFor(id:string){const p=this.players.get(id);return p?[...this.requests.values()].filter(r=>roomFloor(r.room)===p.floor&&(r.visitor===id||mayManageFloor(p,p.floor)||p.room===r.room)).map(r=>({...r})):[];}
 private doorAction(p:Player,type:string,d:Record<string,unknown>){const room=String(d.room),door=this.doors[room],r=allRooms().find(r=>r.id===room);if(!door||!r)return;const admin=mayManageFloor(p,p.floor),occupant=p.room===room,near=doorRects(room).some(d=>inside(p,d,2));const authorized=admin||occupant;const locked=this.locks[room]?.locked;
 if(type==='door:request'&&!occupant&&near&&door.closed&&!locked){const key=p.id+':'+room,now=Date.now();if(this.requests.has(key)||now-(this.requestAt.get(key)||0)<10000)return;this.requestAt.set(key,now);this.requests.set(key,{id:key,room,visitor:p.id,name:p.name,expires:now+30000});}
 if(!authorized)return;
 if(type==='door:close'&&(near||admin)&&!this.thresholdOccupied(room)){door.closed=true;door.until=0;}
 if(type==='door:open'&&(near||admin)&&(!locked||occupant)){door.closed=false;door.until=0;}
 if(type==='door:admit'&&!locked){const request=this.requests.get(String(d.request));if(request?.room===room&&request.expires>Date.now()){door.closed=false;door.until=Date.now()+5000;this.requests.delete(request.id);}}
 if(type==='door:dismiss'){const request=this.requests.get(String(d.request));if(request?.room===room)this.requests.delete(request.id);}
 }
 tick(dt:number,approveTransition:(p:Player,next:Vec)=>boolean=()=>true){for(const physics of this.physics.values())physics.tick(dt);const now=Date.now();for(const set of[this.games,this.itGames,this.salesGames])for(const g of Object.values(set.pool))poolShotClock(g,now);this.updateDoors();this.elevator.tick(dt);this.npcs.tick(dt,this.doors,[...this.players.values()]);for(const p of this.players.values()){
  const queue=this.steps.get(p.id);
  if(!p.inElevator&&!mayEnter(p,p.floor)){p.moving=false;queue?.drop();continue;}
  const around={locks:this.locks,doors:this.doors,roomSettings:this.roomSettings},room=p.room;let away=false;
  const go=(i:MoveInput,length:number,jump=false)=>{
   if(jump&&!p.inElevator)jumpPlayer(p);const result=walk(p,i,length,around,approveTransition);
   if(p.inElevator){away=true;if(p.z>1.35&&i.z>0&&this.elevator.state.phase==='open'&&approveTransition(p,{...this.elevator.exitPosition(p.floor),inElevator:false} as Vec)){this.elevator.action(p,'elevator:exit',null);return 'stop' as const;}}
   if(result==='lift'){away=true;if(!p.approved){this.liftRefused?.(p);return result;}if(this.elevator.state.floor===p.floor&&this.elevator.state.phase==='open'&&approveTransition(p,{...p,inElevator:true} as Vec))this.elevator.action(p,'elevator:enter',null);p.moving=false;}
   return result;};
  if(queue)queue.run(p,dt,s=>go(inputOf(s),seconds(s),Boolean(s[2]&JUMP)),length=>{go({x:0,z:0},length);},(copy,s)=>{takeStep(copy,s,around);});
  else{const input=this.inputs.get(p.id);go(input&&Date.now()-input.at<600?input:{x:0,z:0}/* inputs arrive every 50 ms; allow for network hiccups before treating you as stopped */,dt);}
  if(away)continue;
  // Walking out of a closed room opens its door for a moment.
  if(p.room!==room&&this.doors[room]?.closed){this.doors[room].closed=false;this.doors[room].until=Date.now()+5000;}
  if(p.emote&&Date.now()-p.emoteAt>(['groove','shuffle','disco'].includes(p.emote)?6500:p.emote==='kiss'?2400:3200))p.emote='';
  for(const[room,lock]of Object.entries(this.locks))if(lock.host===p.id&&p.room!==room){lock.host=null;lock.locked=false;}
  for(const a of ACTIVITIES)if(this.isPlaying(p.id,a)&&!this.near(p,a,4.2))this.leaveGame(p.id,a);
 }}
 near(p:Player,a:Activity,distance=3.1){return p.floor===roomFloor(a.room)&&!p.inElevator&&p.room===a.room&&activityDistance(a,p)<distance;}
 private isPlaying(id:string,a:Activity){return (a.kind==='darts'?this.gamesFor(a).darts[a.id].players:a.kind==='chess'?this.gamesFor(a).chess[a.id].players:a.kind==='pool'?this.gamesFor(a).pool[a.id].players:a.kind==='bowling'?this.gamesFor(a).bowling[a.id].players:this.gamesFor(a).connect4[a.id].players).includes(id);}
 private leaveGame(id:string,a:Activity){if(!this.isPlaying(id,a))return;if(a.kind==='pool'){this.leavePool(id,a);return;}if(a.kind==='bowling'){const g=this.gamesFor(a).bowling[a.id],index=g.players.indexOf(id);if(index===g.turn){this.physics.get(roomFloor(a.room))?.stopBowling(a.id);if(g.phase==='rolling')g.phase='aim';g.pins=rackPins();}g.players.splice(index,1);if(index<g.turn)g.turn--;g.turn%=Math.max(1,g.players.length);if(!g.players.length)this.gamesFor(a).bowling[a.id]=newBowling();return;}if(a.kind==='darts')this.gamesFor(a).darts[a.id]=newDarts();else if(a.kind==='chess')this.gamesFor(a).chess[a.id]=newChess();else this.gamesFor(a).connect4[a.id]=newGame();}
 /** Leaving a rack in play forfeits it for your side; an empty table (or a solo rack) clears for the next players. */
 private leavePool(id:string,a:Activity){const games=this.gamesFor(a),g=games.pool[a.id],seat=g.players.indexOf(id);if(seat<0)return;this.physics.get(roomFloor(a.room))?.stopPool(a.id);
  if((g.phase==='aim'||g.phase==='rolling')&&g.mode!=='solo'){g.phase='finished';g.winner=1-poolSide(g,seat);g.inHand=null;g.turnAt=0;g.message=`${this.players.get(id)?.name||'A player'} left. Rack forfeited.`;}
  g.players[seat]='';g.confirm=g.confirm.filter(p=>p!==id);if(g.mode==='solo'||!g.players.some(p=>p&&!p.startsWith('guest-')))games.pool[a.id]=newPool();}
 private leaveGames(id:string){for(const a of ACTIVITIES)this.leaveGame(id,a);}
 private stand(p:Player){const bed=floorBeds(p.floor).find(b=>b.id===p.bed);const candidates:Vec[]=bed?[bed.exit]:[];
  for(const radius of [.4,.7,1,1.4,1.8,2.4,3])for(let angle=0;angle<Math.PI*2;angle+=Math.PI/8)candidates.push({x:p.x+Math.sin(angle)*radius,z:p.z+Math.cos(angle)*radius});
  const exit=candidates.find(q=>floorCanStand(q,p.floor)&&floorRoomAt(q,p.floor)===p.room&&(p.floor!=='3'||Math.abs(groundHeight(q)-groundHeight(p))<.35));if(!exit)return;
  Object.assign(p,exit,{y:p.floor==='3'?groundHeight(exit):floorGroundHeight(exit,p.floor),vy:0,grounded:true,seat:null,bed:null,emote:'',moving:false});
 }
 action(id:string,type:string,data:unknown):ChatMessage|null{
  const p=this.players.get(id);if(!p||(!p.inElevator&&!mayEnter(p,p.floor)))return null;if(type.startsWith('elevator:')){this.elevator.action(p,type,(data as {floor?:unknown})?.floor);return null;}const d=data&&typeof data==='object'?data as Record<string,unknown>:{};
  const rate=this.rate.get(id)||{chat:0,emote:0,dart:0};this.rate.set(id,rate);
  if(type==='room:settings'&&this.practice&&mayManageFloor(p,roomFloor(String(d.room)))&&allRooms().some(r=>r.id===d.room))this.roomSettings[String(d.room)]=cleanRoomSettings(String(d.room),d.settings);
  if(type.startsWith('door:')&&roomFloor(String(d.room))===p.floor)this.doorAction(p,type,d);
  if(type==='status'&&['available','busy','away'].includes(String(d.status)))p.status=d.status as Player['status'];
  if(type==='avatar')p.avatar=cleanAvatar(d.avatar);
  if(type==='jump')jumpPlayer(p);
  // Talk to a member of staff close by: they say their next line (everyone nearby sees the bubble).
  if(type==='npc:talk'&&!p.inElevator&&Date.now()-(rate.talk??0)>900){const n=this.npcs.states.find(n=>n.id===d.id&&n.floor===p.floor&&!n.away&&n.profile!=='cat'&&Math.hypot(n.x-p.x,n.z-p.z)<2.6);if(n){rate.talk=Date.now();this.npcs.talk(n,p);}}
  if(type==='emote'&&p.grounded&&!p.seat&&!p.bed&&(['',...EMOTES] as string[]).includes(String(d.emote))&&Date.now()-rate.emote>500){p.emote=d.emote as Player['emote'];p.emoteAt=Date.now();rate.emote=Date.now();}
  if(type==='stand'||((type==='seat'||type==='bed')&&(p.seat||p.bed)))this.stand(p);
  else if(type==='seat'&&p.grounded){const s=floorSeats(p.floor).find(s=>s.id===d.id);if(s&&s.room===p.room&&Math.hypot(s.x-p.x,s.z-p.z)<2.2&&!Array.from(this.players.values()).some(q=>q.seat===s.id)&&!this.npcs.states.some(n=>n.floor===p.floor&&n.seat===s.id)){this.leaveGames(id);Object.assign(p,{seat:s.id,x:s.x,z:s.z,y:s.y,rotation:s.rotation,vy:0,grounded:true,moving:false,emote:''});}}
  else if(type==='bed'&&p.grounded){const b=floorBeds(p.floor).find(b=>b.id===d.id);if(b&&b.room===p.room&&Math.hypot(b.exit.x-p.x,b.exit.z-p.z)<1.5&&!Array.from(this.players.values()).some(q=>q.bed===b.id)){this.leaveGames(id);Object.assign(p,{bed:b.id,x:b.x,z:b.z,y:b.y,rotation:b.rotation,vy:0,grounded:true,moving:false,emote:''});}}
  if(type==='meeting'&&!p.inElevator&&roomFloor(String(d.room||p.room))===p.floor){const room=String(d.room||p.room),lock=this.locks[room];if(lock){const admin=mayManageFloor(p,p.floor);if(!lock.host&&p.room===room)lock.host=id;if(admin||lock.host===id)lock.locked=d.locked===true;}}
  if(type.startsWith('game:')){
   const a=ACTIVITIES.find(a=>a.id===d.activity);if(!a||!this.near(p,a)||!p.grounded||p.bed)return null;
   if(a.kind==='pool'||a.kind==='bowling'){this.sportsAction(p,a,type,d);return null;}
   const game=a.kind==='darts'?this.gamesFor(a).darts[a.id]:a.kind==='chess'?this.gamesFor(a).chess[a.id]:this.gamesFor(a).connect4[a.id];
   if(type==='game:join'&&!game.players.includes(id)&&game.players.length<2){this.leaveGames(id);game.players.push(id);}
   if(type==='game:leave')this.leaveGame(id,a);
   if(type==='game:reset'&&game.players.includes(id)){
    const players=[...game.players];if(a.kind==='darts')this.gamesFor(a).darts[a.id]={...newDarts(),players};else if(a.kind==='chess')this.gamesFor(a).chess[a.id]={...newChess(),players:players.length===2?[players[1],players[0]]:players};/* colours swap each rematch */else this.gamesFor(a).connect4[a.id]={...newGame(3-this.gamesFor(a).connect4[a.id].first),players};
   }
   if(type==='game:drop'&&a.kind==='connect4'){const g=this.gamesFor(a).connect4[a.id],original=g.players;if(this.practice&&original[0]===id)g.players=[id,id];dropDisc(g,id,Number(d.column));g.players=original;}
   if(type==='game:chess'&&a.kind==='chess'){
    const g=this.gamesFor(a).chess[a.id],index=g.turn==='w'?0:1,allowed=this.practice&&g.players[0]===id||g.players.length===2&&g.players[index]===id;
    if(!g.result&&allowed&&typeof d.from==='string'&&typeof d.to==='string')try{const chess=new Chess();for(const san of g.history)chess.move(san);const m=chess.move({from:d.from,to:d.to,promotion:['q','r','b','n'].includes(String(d.promotion))?String(d.promotion):'q'});if(m){g.fen=chess.fen();g.turn=chess.turn();g.lastMove=m.san;g.history.push(m.san);if(chess.isCheckmate()){g.result='Checkmate';g.winner=g.players[index]||id;}else if(chess.isDraw()){g.result=chess.isStalemate()?'Stalemate':chess.isThreefoldRepetition()?'Draw by repetition':chess.isInsufficientMaterial()?'Draw: insufficient material':'Draw: fifty-move rule';g.winner=null;}else if(chess.isCheck())g.lastMove+=' · check';}}catch{ /* Illegal moves leave the board unchanged. */ }
   }
   if(type==='game:resign'&&a.kind==='chess'){const g=this.gamesFor(a).chess[a.id];if(!g.result&&g.players.includes(id)&&(this.practice||g.players.length===2)){const side=this.practice?g.turn:g.players[0]===id?'w':'b';g.result=`${side==='w'?'White':'Black'} resigned`;g.winner=g.players[side==='w'?1:0]||null;}}
   if(type==='game:dart'&&a.kind==='darts'){
    const power=d.power===undefined?.72:Number(d.power),timing=d.timing===undefined?0:Number(d.timing);if(!Number.isFinite(power)||power<.05||power>1||!Number.isFinite(timing)||Math.abs(timing)>1)return null;const landing=dartLanding(Number(d.x),Number(d.y),power,timing);const g=this.gamesFor(a).darts[a.id],x=landing.x,y=landing.y,allowed=this.practice&&g.players[0]===id||g.players.length===2&&g.players[g.turn]===id;
    if(allowed&&!g.winner&&Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=1.2&&Math.abs(y)<=1.2&&Date.now()-rate.dart>=350){rate.dart=Date.now();const score=dartScore(x,y);g.throws.push({x,y,score});g.throws=g.throws.slice(-3);const left=g.scores[g.turn]-score;g.darts++;
     if(left===0){g.scores[g.turn]=0;g.winner=id;}else if(left<0){g.scores[g.turn]=g.start;g.darts=3;}else g.scores[g.turn]=left;
     if(g.darts===3&&!g.winner){g.turn=g.players.length===1?0:1-g.turn;g.darts=0;g.start=g.scores[g.turn];}
    }
   }
  }
  if(type==='chat'){const zone=chatZone(p).id,text=cleanChat(d.text);if(d.zone!==zone||!text||Date.now()-rate.chat<800)return null;rate.chat=Date.now();return {zone,floor:p.floor,cabin:p.inElevator,id:crypto.randomUUID(),from:p.userId,author:p.name,text,room:p.room,scope:d.scope==='room'?'room':'office',at:Date.now()};}
  return null;
 }
 private sportsAction(p:Player,a:Activity,type:string,d:Record<string,unknown>){if(a.kind==='pool'){this.poolAction(p,a,type,d);return;}const g=this.gamesFor(a).bowling[a.id];
 if(type==='game:join'&&!g.players.includes(p.id)&&g.players.length<4&&g.phase==='lobby'){this.leaveGames(p.id);g.players.push(p.id);g.rolls[p.id]=[];return;}
 if(type==='game:leave'){this.leaveGame(p.id,a);return;}
 if(!g.players.includes(p.id))return;
 const allowed=this.practice&&g.players[0]===p.id||g.players[g.turn]===p.id;
 if(type==='game:reset'&&g.phase==='finished'){this.gamesFor(a).bowling[a.id]={...newBowling(),players:[...g.players],rolls:Object.fromEntries(g.players.map(id=>[id,[]]))};return;}
 if(type==='game:start'&&g.phase==='lobby'&&g.players[0]===p.id){g.phase='aim';g.message='Aim your first roll.';return;}
 if(!allowed||g.phase!=='aim'||type!=='game:shot')return;const angle=Number(d.angle),power=Number(d.power);if(!Number.isFinite(angle)||!Number.isFinite(power)||power<.05||power>1||Math.abs(angle)>Math.PI)return;
 const timing=Number(d.timing||0);if(!Number.isFinite(timing)||Math.abs(timing)>1)return;const x=Number(d.x),hook=Number(d.hook);if(!Number.isFinite(x)||!Number.isFinite(hook)||Math.abs(x)>.8||Math.abs(hook)>1||Math.abs(angle)>.2||bowlingProgress(g.rolls[p.id]||[]).done)return;g.phase='rolling';g.message='Setting up the game…';void this.sports(a).then(physics=>{if(this.gamesFor(a).bowling[a.id]!==g||g.phase!=='rolling')return;physics.startBowling(a.id,g,x,Math.max(-.24,Math.min(.24,angle+timing*.04)),power,hook);}).catch(()=>{g.phase='aim';g.message='Physics could not load. Retry or reload the page.';});
 }
 /**
  * Eight-ball at one table. The first player picks the mode and takes seat 1; others fill the open seats and the rack
  * starts when every seat is taken. In the local preview the host plays every seat (placeholders `guest-N`).
  */
 private poolAction(p:Player,a:Activity,type:string,d:Record<string,unknown>){const games=this.gamesFor(a),g=games.pool[a.id],now=Date.now();
 if(type==='game:leave'){this.leaveGame(p.id,a);return;}
 if(type==='game:join'){if(g.players.includes(p.id)||g.phase==='rolling')return;
  if(!g.players.some(Boolean)){const mode=d.mode as PoolMode;if(!Object.hasOwn(POOL_SEATS,String(mode)))return;this.leaveGames(p.id);const table=newPool(mode);table.players=Array.from({length:POOL_SEATS[mode]},(_,i)=>i===0?p.id:this.practice?`guest-${i}`:'');games.pool[a.id]=table;
   if(table.players.every(Boolean))rackPool(table,0,now);else table.message='Waiting for players to take the open seats.';return;}
  const want=Number(d.seat),seat=Number.isInteger(want)&&g.players[want]===''?want:g.players.indexOf('');if(seat<0)return;this.leaveGames(p.id);g.players[seat]=p.id;if(g.phase==='lobby'&&g.players.every(Boolean))rackPool(g,0,now);return;}
 if(!g.players.includes(p.id))return;
 if(type==='game:reset'&&g.phase==='finished'){if(!g.confirm.includes(p.id))g.confirm.push(p.id);if(g.players.every(Boolean)&&(this.practice||g.players.every(id=>id.startsWith('guest-')||g.confirm.includes(id))))rackPool(g,(g.breaker+1)%g.players.length,now);return;}
 const allowed=this.practice&&g.players[0]===p.id||g.players[g.turn]===p.id;if(!allowed||g.phase!=='aim')return;
 const cue=g.balls.find(b=>b.id===0)!;
 if(type==='game:place'){const x=Number(d.x),z=Number(d.z);if(g.inHand&&canPlaceCue(g,x,z))Object.assign(cue,{x,z,pocket:null});return;}
 if(type!=='game:shot')return;const angle=Number(d.angle),power=Number(d.power),spinX=Number(d.spinX||0),spinY=Number(d.spinY||0);
 if(![angle,power,spinX,spinY].every(Number.isFinite)||power<.03||power>1||Math.abs(angle)>Math.PI+1e-6||Math.hypot(spinX,spinY)>1.001)return;
 if(g.inHand&&!canPlaceCue(g,cue.x,cue.z))return;
 const pocket=onEight(g)?Number(d.pocket):null;if(pocket!==null&&!(Number.isInteger(pocket)&&pocket>=0&&pocket<=5))return;
 g.phase='rolling';g.message='Setting up the table…';void this.sports(a).then(physics=>{if(this.gamesFor(a).pool[a.id]!==g||g.phase!=='rolling')return;physics.startPool(a.id,g,angle,power,pocket,spinX,spinY);}).catch(()=>{g.phase='aim';g.message='Physics could not load. Retry or reload the page.';});
 }
 dispose(){for(const physics of this.physics.values())physics.dispose();}
 /** Everyone with the same audience key gets exactly the same `snapshotFor` (it depends on nothing else about them). */
 audience(id:string){const p=this.players.get(id);if(!p||(!p.inElevator&&!mayEnter(p,p.floor)))return 'none';return `${p.inElevator?'cabin':p.floor}|${p.approved&&mayEnter(p,'3')?1:0}|${!p.inElevator&&p.floor==='1'&&mayEnter(p,'1')?1:0}`;}
 snapshotFor(id:string,s=this.snapshot()):Snapshot{const p=this.players.get(id);if(!p||(!p.inElevator&&!mayEnter(p,p.floor)))return {...s,players:[],npcs:[],doors:{},locks:{},games:newGames(),roomSettings:{},links:[],inventory:''};const visible=(q:Player)=>p.inElevator?q.inElevator:q.floor===p.floor&&!q.inElevator;return {...s,locks:p.inElevator?{}:Object.fromEntries(Object.entries(s.locks).filter(([id])=>roomFloor(id)===p.floor)),players:s.players.filter(visible),npcs:p.inElevator?[]:s.npcs.filter(n=>n.floor===p.floor&&!n.away),doors:p.inElevator?{}:Object.fromEntries(Object.entries(s.doors).filter(([id])=>roomFloor(id)===p.floor)),roomSettings:p.inElevator?{}:Object.fromEntries(Object.entries(s.roomSettings).filter(([id])=>roomFloor(id)===p.floor)),games:p.inElevator?newGames('cabin'):p.floor==='3'?s.games:p.floor==='1'?structuredClone(this.itGames):p.floor==='4'?structuredClone(this.salesGames):newGames(p.floor),links:p.approved&&mayEnter(p,'3')?s.links:[],inventory:!p.inElevator&&p.floor==='1'&&mayEnter(p,'1')?s.inventory:''};}
 /** Where someone is as they drop out, on their feet (out of the chair, bed or elevator), so they can come back to it. */
 placeOf(id:string):Place|null{const p=this.players.get(id);if(!p)return null;if(p.seat||p.bed)this.stand(p);return {floor:p.floor,...(p.inElevator?floorConfig(p.floor).spawn:{x:p.x,z:p.z}),rotation:p.rotation};}
 /** Back to where they were: only on a floor still open to them, and never into a room that has been locked or closed since. */
 comeBack(p:Player,place:Place){if(!mayEnter(p,place.floor))return false;const room=floorRoomAt(place,place.floor),shut=this.locks[room]?.locked||this.doors[room]?.closed,at=!shut&&floorCanStand(place,place.floor)?place:floorConfig(place.floor).spawn;Object.assign(p,{floor:place.floor,x:at.x,z:at.z,rotation:place.rotation,room:floorRoomAt(at,place.floor),inElevator:false,seat:null,bed:null,vy:0,grounded:true});p.y=floorGroundHeight(p,p.floor);return true;}
 lobby(p:Player){Object.assign(p,{floor:'G',...floorConfig('G').spawn,room:'G:hallway',inElevator:false,seat:null,bed:null,y:0,vy:0,grounded:true});}
 /** Where the server has this person, and after which of their own steps. */
 own(id:string):Own|undefined{const p=this.players.get(id);return p&&ownPlace(p,this.steps.get(id)?.ack??0);}
 snapshot():Snapshot{return {elevator:structuredClone(this.elevator.state),npcs:this.npcs.states.map(n=>({...n})),inventory:this.inventory,roomSettings:structuredClone(this.roomSettings),protocol:PROTOCOL_VERSION,players:[...this.players.values()].map(p=>({...p,...this.steps.get(p.id)?.ahead,avatar:structuredClone(p.avatar)})),locks:structuredClone(this.locks),doors:Object.fromEntries(Object.entries(this.doors).map(([id,d])=>[id,{...d}])),games:structuredClone(this.games),links:this.links.map(l=>({...l}))};}
}
