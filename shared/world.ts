import type {Permission} from './permissions.js';
import {applyDepartmentDefaults} from './department-interiors.js';
import {floorStep,floorBeds,floorGroundHeight,floorCanStand,floorWalls,floorFurniture,floorRooms,allRooms,type FloorId} from './building.js';
import {SM_ROOMS} from './sm-plan.js';
import {arrangeCommons,arrangeCommonsGames,arrangeMeeting,arrangeVeranda} from './commons-layout.js';
import {IT_ROOMS} from './it-plan.js';
import {SALES_ROOMS,COMMONS_SECTIONS,commonsSection} from './sales-plan.js';
import {newElevator,type ElevatorState} from './elevator.js';
import type {NpcState} from './npcs.js';
import {cleanCosmetics,type Cosmetics} from './cosmetics.js';
import type {RoomSettingsMap} from './room-settings.js';
import { newPool, newBowling, type PoolGame, type BowlingGame } from './sports.js';
export const PROTOCOL_VERSION = 17;
export type Vec = { x: number; z: number };
export type Avatar = { cosmetics?:Cosmetics; skin: string; hair: string; style: 'crop' | 'bob' | 'bun' | 'quiff' | 'ponytail' | 'curls'; shirt: string; trousers: string; accessory: 'none' | 'glasses' | 'cap' | 'headset'; top?:'tshirt'|'polo'|'buttondown'|'hoodie'; bottom?:'trousers'|'jeans'|'shorts'; shoes?:'sneakers'|'office' };
export type Role = 'owner' | 'administrator' | 'member';
export const EMOTES = ['wave','salute','clap','kiss','groove','shuffle','disco'] as const;
export type Emote = '' | typeof EMOTES[number];
export type Player = Vec & { floor:FloorId;approved:boolean;floors:FloorId[];managedFloors:FloorId[];inElevator:boolean; id: string; userId: string; name: string; department: string;/** Their team in the department, and what their role is called. */team?:string;title?:string; role: Role;/** What they may do (permissions.ts). Everyone gets it: the lift has to know which floors its passengers may enter. */can?:Permission[]; rotation: number; y: number; vy: number; grounded: boolean; moving: boolean; room: string; status: 'available' | 'busy' | 'away'; avatar: Avatar; emote: Emote; emoteAt: number; seat: string | null; bed: string | null; voice: boolean; mic: boolean; forcedMute: boolean };
export type Rect = { x: number; z: number; w: number; d: number };
/** walled: an open (doorless, public) room that still has walls; openings: doorless gaps cut into a wall. */
export type OfficeRoom = Rect & { id: string; name: string; short: string; color: string; seats: number; side: 'north' | 'south' | 'east' | 'west'; enclosed: boolean; doorOffset?:number;/** More doors on the same wall as the main one, as offsets like doorOffset; they open and close together. */extraDoors?:number[];roomType?:string;npcAccess?:string[];walled?:boolean;openings?:{side:'north'|'south'|'east'|'west';offset:number;width:number}[] };
export const DEFAULT_AVATAR: Avatar = { skin: '#d6a079', hair: '#3b2c28', style: 'crop', shirt: '#7c8871', trousers: '#384a46', accessory: 'none' };
/** Social Media / Marketing rooms (floor 3); the plan itself lives in sm-plan.ts. */
export const ROOMS: OfficeRoom[] = SM_ROOMS;
const smRoom=(id:string)=>ROOMS.find(r=>r.id===id)!;
/** New arrivals start in the Commons, just south of the pool tables. */
export const SPAWN: Vec = { x:smRoom('lounge').x+2, z:smRoom('lounge').z+7.6 };
export const SPEED = 3.8, SPRINT_SPEED = 8.4, RADIUS = .28, TURN_SPEED = 2.5, GRAVITY = 14;
export const MEETING_ROOMS = ['meeting','meeting-small','it-meeting-small','it-auditorium','hr-meeting-small','hr-auditorium','sales-meeting-small','sales-auditorium'];
export type RoomLock = { locked:boolean; host:string|null };
export type Locks = Record<string,RoomLock>;
export const newLocks = ():Locks => Object.fromEntries(MEETING_ROOMS.map(id=>[id,{locked:false,host:null}]));
export const inside = (p:Vec,r:Rect,pad=0) => Math.abs(p.x-r.x)<r.w/2+pad && Math.abs(p.z-r.z)<r.d/2+pad;
export const roomAt = (p:Vec) => ROOMS.find(r=>inside(p,r))?.id ?? '3:hallway';
export const voiceZone = (p:Pick<Player,'room'>) => ROOMS.find(r=>r.id===p.room)?.enclosed?p.room:'commons';
export function entrance(r:OfficeRoom): Vec { return {x:r.x+(r.side==='west'?-r.w/2:r.side==='east'?r.w/2:(r.doorOffset||0)),z:r.z+(r.side==='north'?-r.d/2:r.side==='south'?r.d/2:(r.doorOffset||0))}; }
export type DoorState={closed:boolean;until:number;version?:number;pending?:boolean};
export type Doors=Record<string,DoorState>;
export type EntryRequest={id:string;room:string;visitor:string;name:string;expires:number};
export const newDoors=():Doors=>Object.fromEntries(allRooms().filter(r=>r.enclosed).map(r=>[r.id,{closed:false,until:0}]));
export function doorRect(room:string):Rect{return doorRects(room)[0];}
/** Every door of a room: the main entrance first, then any extra doors on the same wall. */
export function doorPositions(r:OfficeRoom):Vec[]{return [entrance(r),...(r.extraDoors??[]).map(doorOffset=>entrance({...r,doorOffset}))];}
export function doorRects(room:string):Rect[]{const r=allRooms().find(r=>r.id===room)!,across=r.side==='north'||r.side==='south';return doorPositions(r).map(p=>({...p,w:across?2.1:.18,d:across?.18:2.1}));}
export function doorBlocks(from:Vec,to:Vec,doors:Doors){return Object.entries(doors).some(([id,d])=>d.closed&&roomAt(from)!==id&&roomAt(to)===id);}
export type Seat = Vec & { id:string; room:string; kind:'desk'|'shared'|'meeting'; rotation:number; y:number };
export type Bed = Vec & { id:string;room:string;exit:Vec;y:number;rotation:number };
export type Furniture = Rect & { id:string;kind:string;room:string;rotation?:number;h?:number;monitors?:number;headset?:boolean;count?:number;solid?:boolean;flip?:boolean };
export const SEATS:Seat[] = [], BEDS:Bed[] = [], FURNITURE:Furniture[] = [];
let nextId=0;
function prop(kind:string,room:string,x:number,z:number,w:number,d:number,extra:Partial<Furniture>={}) { const p: Furniture = {id:`${kind}-${nextId++}`,kind,room,x,z,w,d,...extra};FURNITURE.push(p);return p; }
function seat(id:string,room:string,x:number,z:number,rotation:number,kind:Seat['kind']='shared',y=0){SEATS.push({id,room,x,z,rotation,kind,y});}
function desk(room:string,i:number,x:number,z:number,w:number,facing:number,monitors=1,headset=false,kind='cubicle'){
  prop(kind,room,x,z,w,.85,{rotation:facing,monitors,headset,h:kind==='executive'?1:1.5});
  seat(`${room}-${i}`,room,x,z+(facing===0?-1.12:1.12),facing,'desk');
}
// Floor 3 furniture is placed relative to each room's centre (as on the IT floor), so rooms can move in one place.
// North-row rooms open south, so their back wall is at -z and, facing it from the door, the left wall is +x.
// South-row rooms open north: back wall +z, left wall -x.
/** Centre offset that puts a piece of the given half-size flush against a wall (walls are 0.18 m thick). */
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={}){const r=smRoom(id);return prop(kind,id,r.x+dx,r.z+dz,w,d,{h,...extra});}
function relDesk(id:string,i:number,dx:number,dz:number,w:number,facing:number,monitors=1,headset=false,kind='cubicle'){const r=smRoom(id);desk(id,i,r.x+dx,r.z+dz,w,facing,monitors,headset,kind);}
/** A plant or bin tucked into a room corner: sx/sz pick the corner (+1/-1). */
function corner(id:string,kind:'planter'|'bin',sx:number,sz:number){const r=smRoom(id),half=kind==='bin'?.3:.33;rel(id,kind,flush(sx*r.w/2,half),flush(sz*r.d/2,half),half*2,half*2,kind==='bin'?.8:1.2);}
// Department manager: the Suzuki in the back-right corner, the aquarium along the left wall (added with the shared manager pieces below),
// plants and the bin tucked into the corners.
{const id='operations',r=smRoom(id);rel(id,'motorcycle',flush(-r.w/2,1.05),flush(-r.d/2,1.25)+.1,1.7,2.5,1.5);corner(id,'planter',1,-1);corner(id,'planter',1,1);corner(id,'bin',-1,1);}
// Social Media Managers: three desks facing two; bookshelf on the left wall; cabinet and bin in the front corners;
// a whiteboard on the glass back wall.
{const id='social',r=smRoom(id);for(let i=0;i<5;i++){const top=i<3;relDesk(id,i,(top?i-1:i-3.5)*2.3,top?-1.8:.7,1.95,top?0:Math.PI,1,false,'desk');}
 rel(id,'bookshelf',flush(r.w/2,.3),-.6,.6,2.4,2.4,{rotation:-Math.PI/2});rel(id,'cabinet',flush(-r.w/2,.65),flush(r.d/2,.35),1.3,.7,1.4,{rotation:Math.PI});
 corner(id,'bin',1,1);corner(id,'planter',1,-1);corner(id,'planter',-1,-1);rel(id,'whiteboard',0,flush(-r.d/2,.07),3,.14,2.1,{rotation:0});}
// Creator Support and Editors: two back-to-back rows; cabinet in the front-left corner facing the room, bulletin board on the
// right wall, and a whiteboard (Creator Support) or a big editing screen (Editors) on the back wall.
for(const id of ['csr','editor']){const r=smRoom(id),editor=id==='editor',pitch=editor?2.5:2.2,width=editor?2.35:2.05;
 for(let row=0;row<2;row++)for(let i=0;i<3;i++)relDesk(id,row*3+i,(i-1)*pitch,(row?.52:-.52)-.4,width,row?Math.PI:0,editor?2:1,!editor);
 rel(id,'spine',0,-.4,3*pitch,.12,1.45);rel(id,'cabinet',flush(r.w/2,.65),flush(r.d/2,.35),1.3,.7,1.4,{rotation:Math.PI});
 rel(id,'bulletin',flush(-r.w/2,.04),-.4,.08,3.2,2.6,{rotation:Math.PI/2});
 if(editor)rel(id,'editWall',0,flush(-r.d/2,.08),4.6,.16,2.5);else rel(id,'whiteboard',0,flush(-r.d/2,.07),3,.14,2.1,{rotation:0});
 corner(id,'bin',-1,1);corner(id,'planter',1,-1);corner(id,'planter',-1,-1);}
// Posters keep their fitment: fourteen desks back to back, cabinet in the front-left corner facing the room like the IT
// workrooms, and a whiteboard on the glass back wall.
{const id='poster',r=smRoom(id);for(let row=0;row<2;row++)for(let i=0;i<7;i++)relDesk(id,row*7+i,(i-3)*1.9,(row?.52:-.52)-.4,1.78,row?Math.PI:0);
 rel(id,'spine',0,-.4,7*1.9,.12,1.45);rel(id,'cabinet',flush(-r.w/2,.7),flush(-r.d/2,.35),1.4,.7,1.4,{rotation:0});
 rel(id,'whiteboard',0,flush(r.d/2,.07),3,.14,2.1,{rotation:Math.PI});corner(id,'bin',1,-1);corner(id,'planter',1,1);corner(id,'planter',-1,1);}
// Distribution and QA: seven desks along the back wall; cabinet with a plant beside it in the front-right corner; bulletin board
// on the left wall and a whiteboard on the right.
for(const id of ['cdt','qa']){const r=smRoom(id);for(let i=0;i<7;i++)relDesk(id,i,(i-3)*2,r.d/2-.7,1.85,0);
 rel(id,'cabinet',flush(r.w/2,.7),flush(-r.d/2,.3),1.4,.6,1.35,{rotation:0});rel(id,'planter',flush(r.w/2,1.4)-.45,flush(-r.d/2,.33),.66,.66,1.2);
 corner(id,'bin',-1,-1);rel(id,'bulletin',flush(-r.w/2,.04),-.3,.08,2.6,2.6,{rotation:Math.PI/2});rel(id,'whiteboard',flush(r.w/2,.07),-.3,.14,2.6,2.1,{rotation:-Math.PI/2});}
// Veranda: two-seat tables and round tables for groups, clear of the doorway from the Commons (shared veranda layout).
{const r=smRoom('smoking');arrangeVeranda((kind,dx,dz,w,d,h,extra={})=>{rel('smoking',kind,dx,dz,w,d,h,extra);},(name,dx,dz,rotation)=>seat(`terrace-${name}`,'smoking',r.x+dx,r.z+dz,rotation));}
// Pantry, sleeping quarters, meeting rooms and Commons come from the shared department standard (below); these are extras.
corner('pantry','bin',1,1);corner('pantry','planter',-1,1);corner('sleeping','bin',1,-1);corner('sleeping','planter',-1,-1);
rel('meeting-small','bin',4.9,4.4,.6,.6,.8);rel('meeting-small','planter',-4.9,4.4,.65,.65,1.2);rel('meeting','bin',9.4,6.4,.6,.6,.8);rel('meeting','planter',9.4,-6.2,.65,.65,1.2);
// Lift hall, as on the IT floor: wall lockers just south of the lift with benches in front, and planters framing
// the feature sign on the lift-core wall.
{const hall=-34;prop('locker','3:hallway',hall+.4,5.9,.65,5.5,{h:2.2,count:16});for(const z of [-3.65,-8.55])prop('planter','3:hallway',hall+.6,z,.8,.8,{h:1.4});for(const z of [4.65,7.35]){prop('lockerBench','3:hallway',hall+1.35,z,1,2.5,{h:.5});seat(`hall-bench-${z}`,'3:hallway',hall+1.35,z,Math.PI/2);}}
export type Activity = {id:string;kind:'darts'|'chess'|'connect4'|'pool'|'bowling';room:string;position:Vec;board:Vec;rotation:number;name?:string};
// Commons games, relative to each Commons room (the shared standard re-places them, keeping these ids).
const commonsGames=(room:string,prefix:string,offset=0):Activity[]=>{const r=[...ROOMS,...IT_ROOMS,...SALES_ROOMS].find(x=>x.id===room)!,at=(dx:number,dz:number)=>({x:r.x+offset+dx,z:r.z+dz});return [
 {id:`${prefix}pool-commons`,kind:'pool',room,position:at(0,-2.55),board:at(0,-4.6),rotation:0},
 {id:`${prefix}bowling-commons`,kind:'bowling',room,position:at(8.8,6.5),board:at(10.9,2.5),rotation:0},
 {id:`${prefix}darts-commons`,kind:'darts',room,position:at(11.9,-6),board:at(14.75,-6),rotation:Math.PI/2},
 {id:`${prefix}chess-commons`,kind:'chess',room,position:at(-9.3,4.5),board:at(-8,4.5),rotation:0},
 {id:`${prefix}connect4-commons`,kind:'connect4',room,position:at(-2.4,4.3),board:at(-2.4,3),rotation:0}];};
// The Chatting & Sales Commons has three sections, each with the full set (ids sales-a-…, sales-b-…, sales-c-…).
export const ACTIVITIES:Activity[]=[...commonsGames('lounge',''),...commonsGames('it-common','it-'),...COMMONS_SECTIONS.flatMap(s=>commonsGames('sales-common',`sales-${s.id}-`,s.dx))];
// Both Commons use the IT arrangement: Connect Four beside chess and two playable pool tables in the middle
// (floor 3's is applied after the shared standard below, which would otherwise reset it).
arrangeCommonsGames(IT_ROOMS.find(r=>r.id==='it-common')!,ACTIVITIES,'it-');
for(const [i,s] of COMMONS_SECTIONS.entries()){arrangeCommonsGames(commonsSection(s),ACTIVITIES,`sales-${s.id}-`);const side=['West','Centre','East'][i];for(const a of ACTIVITIES)if(a.kind==='pool'&&a.id.startsWith(`sales-${s.id}-`))a.name=`${side} room · ${a.name?.toLowerCase()}`;}
export const POOL_TABLE={w:4,d:2.15};
/**
 * How far a player is from an activity, for the reach checks (3 m to see the prompt, 3.1 m to act, 4.2 m before you leave).
 * Pool tables are played from any side, so their distance is 1.4 m plus the gap to the table edge: you can play within 1.6 m of the rail.
 */
export function activityDistance(a:Activity,p:Vec){if(a.kind!=='pool')return Math.hypot(p.x-a.position.x,p.z-a.position.z);return 1.4+Math.hypot(Math.max(0,Math.abs(p.x-a.board.x)-POOL_TABLE.w/2),Math.max(0,Math.abs(p.z-a.board.z)-POOL_TABLE.d/2));}
applyDepartmentDefaults({common:smRoom('lounge'),pantry:smRoom('pantry'),sleeping:smRoom('sleeping'),manager:smRoom('operations'),meeting:smRoom('meeting-small'),auditorium:smRoom('meeting')},{furniture:FURNITURE,seats:SEATS,beds:BEDS,activities:ACTIVITIES});
// Manager: the aquarium runs along the left wall, hugging it, instead of standing out in the room.
{const r=smRoom('operations');Object.assign(FURNITURE.find(f=>f.room===r.id&&f.kind==='aquarium')!,{x:r.x+flush(r.w/2,.35),z:r.z-1.6,w:.7,d:2});}
arrangeMeeting(smRoom('meeting-small'),FURNITURE);
arrangeCommonsGames(smRoom('lounge'),ACTIVITIES,'');
arrangeCommons(smRoom('lounge'),FURNITURE,SEATS,(kind,dx,dz,w,d,h,extra={})=>{rel('lounge',kind,dx,dz,w,d,h,extra);});
/** Floor 3 helpers kept for older callers; they use the same rules as every other floor. */
export function canStand(p:Vec,radius=RADIUS){return floorCanStand(p,'3',radius);}
export function groundHeight(p:Vec){return floorGroundHeight(p,'3');}
export function move(p:Vec,direction:Vec,dt:number,locks:Locks|boolean=newLocks(),doors:Doors={},speed=SPEED){
 const len=Math.hypot(direction.x,direction.z),scale=len>1?1/len:1,dist=Math.min(.1,Math.max(0,dt))*Math.min(SPRINT_SPEED,Math.max(0,speed)),steps=Math.max(1,Math.ceil(dist/.12));let result={x:p.x,z:p.z};
 const allow=(q:Vec)=>canStand(q)&&!doorBlocks(p,q,doors)&&groundHeight(q)-groundHeight(result)<=.301&&!(roomAt(p)!==roomAt(q)&&(typeof locks==='boolean'?locks&&roomAt(q)==='meeting':locks[roomAt(q)]?.locked));
 for(let i=0;i<steps;i++){const a={x:result.x+direction.x*scale*dist/steps,z:result.z};if(allow(a))result=a;const b={x:result.x,z:result.z+direction.z*scale*dist/steps};if(allow(b))result=b;}return result;
}
export type MoveInput={x:number;z:number;sprint?:boolean;heading?:number};
export function relativeInput(forward:number,right:number,yaw:number,sprint=false):MoveInput{const length=Math.max(1,Math.hypot(forward,right));return {x:(Math.sin(yaw)*forward+Math.cos(yaw)*right)/length,z:(Math.cos(yaw)*forward-Math.sin(yaw)*right)/length,sprint};}
export function stepPlayer(p:Player,input:MoveInput,dt:number,locks:Locks,doors:Doors={}){
 if(p.inElevator)return;{dt=Math.min(.1,Math.max(0,dt));p.moving=false;if(p.seat||p.bed)return;floorStep(p,input,dt,doors,Boolean(input.sprint),locks);const ground=floorGroundHeight(p,p.floor);if(p.grounded)p.y=ground;if(!p.moving&&Number.isFinite(input.heading))p.rotation=input.heading!;if(!p.grounded){p.vy-=GRAVITY*dt;p.y+=p.vy*dt;if(p.y<=ground){p.y=ground;p.vy=0;p.grounded=true;}}if(p.moving)p.emote='';return;}
}
export function jumpPlayer(p:Player){if(!p.grounded||p.seat||p.bed)return false;p.vy=Math.sqrt(2*GRAVITY*.8);p.grounded=false;p.emote='';return true;}
export function cameraBlocked(p:{x:number;y:number;z:number},floor:FloorId='3'){return floorWalls(floor).some(r=>inside(p,r,.15)&&p.y<3.25)||floorFurniture(floor).some(f=>f.solid!==false&&inside(p,f,.15)&&p.y<(f.h??1)+.12);}
export function chaseCamera(p:Player){
 const bed=floorBeds(p.floor).find(b=>b.id===p.bed);
 const target=bed?{x:bed.x,y:bed.y+.4,z:bed.z-.78}:{x:p.x,y:p.y+(p.seat?1.05:1.12),z:p.z};
 const room=bed&&floorRooms(p.floor).find(r=>r.id===bed.room),desired=bed?{x:bed.x+(bed.x<(room?.x??30)?3.5:-3.5),y:2.98,z:bed.z-.38}:{x:p.x-Math.sin(p.rotation)*3.5,y:Math.min(3.02,p.y+2.05),z:p.z-Math.cos(p.rotation)*3.5};let position=desired;
 for(let t=.08;t<=1;t+=.035){const q={x:target.x+(desired.x-target.x)*t,y:target.y+(desired.y-target.y)*t,z:target.z+(desired.z-target.z)*t};if(cameraBlocked(q,p.floor)){const safe=Math.max(.07,t-.045);position={x:target.x+(desired.x-target.x)*safe,y:target.y+(desired.y-target.y)*safe,z:target.z+(desired.z-target.z)*safe};break;}}return {target,position};}

export function cleanAvatar(value:unknown):Avatar{const a=value&&typeof value==='object'?value as Record<string,unknown>:{};const color=(key:'skin'|'hair'|'shirt'|'trousers')=>typeof a[key]==='string'&&/^#[0-9a-f]{6}$/i.test(a[key] as string)?a[key] as string:DEFAULT_AVATAR[key];return {cosmetics:cleanCosmetics(a.cosmetics),skin:color('skin'),hair:color('hair'),shirt:color('shirt'),trousers:color('trousers'),top:['tshirt','polo','buttondown','hoodie'].includes(String(a.top))?a.top as Avatar['top']:'tshirt',bottom:['trousers','jeans','shorts'].includes(String(a.bottom))?a.bottom as Avatar['bottom']:'trousers',shoes:a.shoes==='office'?'office':'sneakers',style:['crop','bob','bun','quiff','ponytail','curls'].includes(String(a.style))?a.style as Avatar['style']:'crop',accessory:['none','glasses','cap','headset'].includes(String(a.accessory))?a.accessory as Avatar['accessory']:'none'};}
export function makePlayer(id:string,name:string,avatar=DEFAULT_AVATAR):Player{return {floor:'3',approved:true,floors:['3'],managedFloors:[],inElevator:false,...SPAWN,id,userId:id,name:name.slice(0,32),department:'Team',role:'member',rotation:Math.PI,y:0,vy:0,grounded:true,moving:false,room:'lounge',status:'available',avatar:cleanAvatar(avatar),emote:'',emoteAt:0,seat:null,bed:null,voice:false,mic:false,forcedMute:false};}
export type ChatMessage={zone:string;floor:FloorId;cabin:boolean;id:string;/** The writer's account id (Player.userId), so their messages can be hidden. */from:string;author:string;text:string;scope:'office'|'room';room:string;at:number};
export type WorkLink={label:string;url:string};
/** Connect Four: 7 x 6 board, row 0 at the top. `first` is who opened this game (it alternates on rematch); `line` holds the winning cells. */
export type Game={board:number[];players:string[];turn:number;first:number;last:number|null;line:number[];winner:number|null;draw:boolean};
export const newGame=(first=1):Game=>({board:Array(42).fill(0),players:[],turn:first,first,last:null,line:[],winner:null,draw:false});
export function dropDisc(g:Game,p:string,col:number){if(!Number.isInteger(col)||col<0||col>6||g.players.length!==2||g.players[g.turn-1]!==p||g.winner||g.draw)return false;let row=5;while(row>=0&&g.board[row*7+col])row--;if(row<0)return false;const at=row*7+col;g.board[at]=g.turn;g.last=at;
 for(const[dx,dy]of[[1,0],[0,1],[1,1],[1,-1]]){const cells=[at];for(const sign of[-1,1])for(let k=1;k<7;k++){const x=col+dx*k*sign,y=row+dy*k*sign;if(x<0||x>6||y<0||y>5||g.board[y*7+x]!==g.turn)break;cells.push(y*7+x);}if(cells.length>=4){g.winner=g.turn;g.line=[...new Set([...g.line,...cells])];}}
 g.draw=!g.winner&&g.board.every(Boolean);if(!g.winner&&!g.draw)g.turn=3-g.turn;return true;}
export type DartsGame={players:string[];scores:number[];turn:number;darts:number;start:number;winner:string|null;throws:{x:number;y:number;score:number}[]};
export type ChessGame={players:string[];fen:string;turn:'w'|'b';lastMove:string;history:string[];result:string;winner:string|null};
/** Game state per board, table or lane, keyed by activity id (a floor can have several of each game). */
export type ActivityGames={connect4:Record<string,Game>;darts:Record<string,DartsGame>;chess:Record<string,ChessGame>;pool:Record<string,PoolGame>;bowling:Record<string,BowlingGame>};
export const newDarts=():DartsGame=>({players:[],scores:[301,301],turn:0,darts:0,start:301,winner:null,throws:[]});
export const newChess=():ChessGame=>({players:[],fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',turn:'w',lastMove:'',history:[],result:'',winner:null});
/** The floor an activity is on, from its room id (kept here so world.ts needs nothing from building.ts at load time). */
const activityFloor=(a:Activity)=>a.room.startsWith('it-')?'1':a.room.startsWith('sales-')?'4':'3';
/** Fresh boards for every game on one floor (or on every floor when none is given). */
export const newGames=(floor?:string):ActivityGames=>{const of=<T,>(kind:Activity['kind'],make:()=>T)=>Object.fromEntries(ACTIVITIES.filter(a=>a.kind===kind&&(!floor||activityFloor(a)===floor)).map(a=>[a.id,make()]));
 return {connect4:of('connect4',()=>newGame()),darts:of('darts',newDarts),chess:of('chess',newChess),pool:of('pool',()=>newPool()),bowling:of('bowling',newBowling)};};
export type Snapshot={elevator:ElevatorState;npcs:NpcState[];inventory:string;roomSettings:RoomSettingsMap;protocol:number;players:Player[];locks:Locks;doors:Doors;games:ActivityGames;links:WorkLink[]};
export const emptySnapshot=():Snapshot=>({elevator:newElevator(),npcs:[],inventory:'',roomSettings:{},protocol:PROTOCOL_VERSION,players:[],locks:newLocks(),doors:newDoors(),games:newGames(),links:[]});
