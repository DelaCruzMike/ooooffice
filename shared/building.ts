import {ROOMS,FURNITURE,SEATS,WALLS,inside,entrance,canStand,type OfficeRoom,type Furniture,type Seat,type Rect,type Vec,type Player,type Doors,type Bed,doorRect,BEDS} from './world.js';
export type FloorId='G'|'1'|'2'|'3'|'4';
export const FLOOR_IDS:FloorId[]=['G','1','2','3','4'];
export type FloorConfig={id:FloorId;number:number;name:string;department:string;spawn:Vec;landing:Vec;bounds:Rect;prepared:boolean};
export const FLOORS:FloorConfig[]=[
 {id:'G',number:0,name:'Lobby',department:'Building',spawn:{x:0,z:7},landing:{x:0,z:-9},bounds:{x:0,z:0,w:44,d:34},prepared:true},
 {id:'1',number:1,name:'IT Department',department:'IT',spawn:{x:-45,z:0},landing:{x:-50,z:0},bounds:{x:0,z:-4,w:104,d:92},prepared:true},
 {id:'2',number:2,name:'Administration & HR',department:'Administration & HR',spawn:{x:0,z:5},landing:{x:0,z:-9},bounds:{x:0,z:0,w:26,d:24},prepared:false},
 {id:'3',number:3,name:'Social Media / Marketing',department:'Social Media / Marketing',spawn:{x:-35,z:12},landing:{x:-38,z:12},bounds:{x:0,z:.5,w:76,d:57},prepared:true},
 {id:'4',number:4,name:'Chatting / Sales',department:'Chatting / Sales',spawn:{x:0,z:5},landing:{x:0,z:-9},bounds:{x:0,z:0,w:26,d:24},prepared:false},
];
export const floorConfig=(id:FloorId)=>FLOORS.find(f=>f.id===id)!;
const room=(id:string,name:string,x:number,z:number,w:number,d:number,seats=0):OfficeRoom=>({id,name,short:name,x,z,w,d,seats,side:z<0?'south':'north',enclosed:true,color:'#a3b6ba'});
// A hub-and-loop plan: offices flank the commons; workrooms share the north corridor.
export const IT_ROOMS:OfficeRoom[]=[
 {...room('it-manager','IT Department Manager',-27,0,14,16,1),side:'east',color:'#b3a080'},
 {...room('it-lead','Lead Engineer Office',-27,15,14,10,1),side:'east'},
 room('it-engineering','Engineering & Developers',-20,-23,32,18,14),
 room('it-employees','IT Employees Room',16,-23,32,18,14),
 {...room('it-krams','EA — Krams',26,-4,12,12,1),side:'west'},
 {...room('it-augustine','EA — Augustine',26,10,12,12,1),side:'west'},
 {...room('it-common','The Commons',0,0,30,18),enclosed:false,color:'#b6a07c'},
 {...room('it-pantry','Pantry',-7,27,14,16),side:'east',color:'#c9c9b9'},
 {...room('it-sleeping','Sleeping Quarters',-27,32,16,18),side:'north'},
 {...room('it-veranda','Veranda',42,1,14,18),side:'south',color:'#bda67f'},
 {...room('it-meeting-small','Small Meeting Room',11,26,12,12),side:'north'},
 {...room('it-auditorium','All Together Auditorium',31,32,20,14),side:'north',doorOffset:-7.5},
 {...room('it-server','Server Room',-42,-29,10,16),side:'south'},
 {...room('it-storage','Storage Room',-42,30,10,14,1),side:'north'},
 room('it-cctv','CCTV Room',0,-41,14,10,2),
];
for(const r of IT_ROOMS){r.roomType=r.id==='it-veranda'?'veranda':r.id==='it-pantry'?'pantry':r.id==='it-sleeping'?'rest':r.id==='it-common'?'lounge':r.id==='it-server'?'server':r.id==='it-storage'?'storage':r.id.includes('meeting')||r.id==='it-auditorium'?'meeting':'office';r.npcAccess=['it-veranda','it-server','it-storage','it-manager','it-lead','it-krams','it-augustine','it-cctv'].includes(r.id)?[]:['guard','custodian','musician'];}
export const IT_GLASS_OFFICES=['it-manager','it-lead','it-engineering','it-employees','it-krams','it-augustine'];
export const IT_CAT_SPOTS={tower:{x:-31,z:-5},towerApproach:{x:-30,z:-5},food:{x:-22.3,z:-5},water:{x:-22.3,z:-3.5}};
export const floorRooms=(floor:FloorId)=>floor==='3'?ROOMS:floor==='1'?IT_ROOMS:[];
export const allRooms=()=>[...ROOMS,...IT_ROOMS];
export const roomFloor=(id:string):FloorId=>id.startsWith('it-')?'1':'3';
export function floorRoomAt(p:Vec,floor:FloorId){return floorRooms(floor).find(r=>inside(p,r))?.id||`${floor}:hallway`;}
export function cleanFloors(value:unknown):FloorId[]{return Array.isArray(value)?FLOOR_IDS.filter(f=>f!=='G'&&value.includes(f)):[];}
export function mayEnter(p:Pick<Player,'role'|'approved'|'floors'>,floor:FloorId){return floor==='G'||p.approved&&(p.role!=='member'||p.floors.includes(floor));}
export function mayManageFloor(p:Pick<Player,'role'|'approved'|'floors'|'managedFloors'>,floor:FloorId){return mayEnter(p,floor)&&p.approved&&(p.role!=='member'||p.managedFloors.includes(floor));}
export const NEW_FURNITURE:Furniture[]=[];export const NEW_SEATS:Seat[]=[];export const IT_BEDS:Bed[]=[];
function prop(kind:string,room:string,x:number,z:number,w:number,d:number,h=1,extra:Partial<Furniture>={}){const p={id:`${room}-${kind}-${NEW_FURNITURE.length}`,kind,room,x,z,w,d,h,...extra};NEW_FURNITURE.push(p);return p;}
function seatAt(room:string,x:number,z:number,rotation=0,kind:Seat['kind']='shared',y=0,label='seat'){NEW_SEATS.push({id:`${room}-${label}-${NEW_SEATS.length}`,room,x,z,rotation,y,kind});}
function desk(id:string,x:number,z:number,rotation=0,kind='desk'){prop(kind,id,x,z,kind==='executive'?3:2,.85,1.5,{rotation,monitors:1});seatAt(id,x,z+(rotation?1.12:-1.12),rotation,'desk');}
for(const id of ['it-manager','it-lead','it-krams','it-augustine']){const r=IT_ROOMS.find(r=>r.id===id)!;
 desk(id,r.x,r.z-1,0,'executive');for(const side of [-1,1])seatAt(id,r.x+side*.95,r.z+1,Math.PI+side*.15,'shared',0,'guest');
 prop('bookshelf',id,r.x,r.z-r.d/2+.6,id==='it-manager'?6:3,.55,2.4);
 prop('cabinet',id,r.x-r.w/2+1,id==='it-lead'?11.5:r.z+r.d/2-2,1.3,.7,1.4);
}
for(const id of ['it-engineering','it-employees']){const r=IT_ROOMS.find(r=>r.id===id)!;for(let i=0;i<7;i++)for(let row=0;row<2;row++)desk(id,r.x+(i-3)*2,r.z+(row?.5:-.5),row?Math.PI:0,'cubicle');prop('spine',id,r.x,r.z,14,.12,1.45);prop('tv',id,r.x,r.z-r.d/2+.3,5,.15,2.5);prop('whiteboard',id,r.x+r.w/2-.3,r.z,.15,3,2.2);prop('cabinet',id,r.x-r.w/2+1,r.z+r.d/2-2,1.4,.7,1.4);prop('printer',id,r.x+r.w/2-2,r.z+r.d/2-2,1.2,.8,1.1);}
prop('catTower','it-manager',-31,-5,1.4,1.4,1.7);prop('litter','it-manager',-22,-7,1,.8,.3);prop('food','it-manager',-21.5,-5,.5,.5,.15);prop('waterBowl','it-manager',-21.5,-3.5,.5,.5,.15);prop('catBed','it-manager',-31,4,1.2,1,.2);
for(let row=0;row<2;row++)for(let i=0;i<3;i++)prop('rack','it-server',-45+i*3,-33+row*7,1.2,1.4,2.5);
prop('cooling','it-server',-42,-36.5,4,.5,2);desk('it-server',-39,-23.3,Math.PI);
desk('it-storage',-42,29);prop('inventory','it-storage',-42,29,2,.85,1);
for(const z of [25,28,31,34])for(const x of [-45,-39])prop('stockShelf','it-storage',x,z,2,.8,2.4);
for(const x of [-44,-42,-40])prop('stockShelf','it-storage',x,36,2,.8,2.4);
// Same six-table canteen layout and built-in benches as Social Media; no office chairs.
prop('counter','it-pantry',-6.5,19.9,8.8,1.1,1);prop('fridge','it-pantry',-12.7,20.1,1,1,2);prop('water','it-pantry',-1,20.1,.65,.7,1.3);
for(let row=0;row<3;row++)for(let col=0;col<2;col++){const x=-10.3+col*6.3,z=23.5+row*3.7;prop('canteen','it-pantry',x,z,2.1,1,.85);for(let side=0;side<2;side++)for(let i=0;i<2;i++)seatAt('it-pantry',x+(i?.6:-.6),z+(side?1.05:-1.05),side?Math.PI:0);}
// Commons furniture is translated from the Social Media arrangement (+6, -2).
prop('tv','it-common',-10,-8.55,6,.2,2.5);prop('console','it-common',-10,-7.8,3.5,.65,.65);
for(const [x,z,w,d,rotation] of [[-10,-4.4,5,1.2,Math.PI],[-14,-1,1.2,4,Math.PI/2],[-6,-1,1.2,4,-Math.PI/2]]){prop('sofa','it-common',x,z,w,d,1.1,{rotation});for(let i=0;i<3;i++)seatAt('it-common',x+(w>d?(i-1)*1.3:0),z+(d>w?(i-1)*1.1:0),rotation,'shared',0,'sofa');}
prop('table','it-common',-10,-1.3,2.6,1.4,.5);prop('billiards','it-common',0,-4.6,4,2.15,.95);prop('bowling','it-common',10.9,2.5,2.7,10,.15);
prop('chess','it-common',-8,4.5,1.5,1.5,.85);seatAt('it-common',-9.3,4.5,Math.PI/2);seatAt('it-common',-6.7,4.5,-Math.PI/2);
prop('connect4','it-common',-2.4,3,1.9,1.2,.9);seatAt('it-common',-2.4,1.8);seatAt('it-common',-2.4,4.2,Math.PI);prop('bookshelf','it-common',-14.5,6.5,.65,2,2);
prop('planter','it-common',-14,-8,.65,.65,1.2);prop('planter','it-common',14,-8,.65,.65,1.2);
prop('dartboard','it-common',14.75,-6,.15,.75,2,{rotation:Math.PI/2});prop('dartStand','it-common',14.9,-6,.12,.8,2.4);
for(let i=0;i<6;i++){const x=-32+(i%3)*4,z=28+Math.floor(i/3)*7;const f=prop('bed','it-sleeping',x,z,1.2,2.15,.6);IT_BEDS.push({id:f.id,room:'it-sleeping',x,z:z+.78,y:.75,rotation:0,exit:{x:x-.96,z}});prop('bedPanel','it-sleeping',x+.75,z,.1,2.25,1.3);prop('lamp','it-sleeping',x-1,z-1,.3,.3,1.3);}
prop('locker','1:hallway',-49,7,.65,7,2.2);
for(const z of [5.5,9]){prop('lockerBench','1:hallway',-46,z,1,2.5,.5);seatAt('1:hallway',-46,z,Math.PI/2,'shared',0,'bench');}
for(const z of [2.5,12])prop('planter','1:hallway',-48,z,.8,.8,1.4);
prop('bandCorner','it-lead',-32.15,17.9,3.5,4,2);
prop('hyeriStandee','it-manager',-22,5.5,1,.4,1.85);
prop('table','it-sleeping',-27,39,2,1,.5);
for(const [x,z] of [[38,-4],[45,-4],[38,5],[45,5]]){prop('outdoorTable','it-veranda',x,z,1.2,1.2,.75);seatAt('it-veranda',x-1.2,z,Math.PI/2);seatAt('it-veranda',x+1.2,z,-Math.PI/2);}
prop('ashtrayBin','it-veranda',48,8,.6,.6,1);prop('planter','it-veranda',36,-7,.7,.7,1.2);prop('planter','it-veranda',48,-7,.7,.7,1.2);
prop('meetingTable','it-meeting-small',11,26,5.2,2.1,.85);for(let i=0;i<3;i++){seatAt('it-meeting-small',9+i*2,24.1,0,'meeting');seatAt('it-meeting-small',9+i*2,27.9,Math.PI,'meeting');}seatAt('it-meeting-small',7.4,26,Math.PI/2,'meeting');seatAt('it-meeting-small',14.6,26,-Math.PI/2,'meeting');prop('screen','it-meeting-small',11,31.7,4,.15,2.4);prop('whiteboard','it-meeting-small',16.7,27,.14,2.7,2.1);
for(let row=0;row<5;row++)for(let col=0;col<10;col++){const x=col<5?23.8+col*1.3:33+(col-5)*1.3;seatAt('it-auditorium',x,29.2+row*1.8,Math.PI,'meeting',row*.25);}
prop('stage','it-auditorium',31,26.6,12,1.4,.25,{solid:false});prop('screen','it-auditorium',31,25.35,8,.15,2.6);
for(const x of [-3,3])desk('it-cctv',x,-40,Math.PI,'cubicle');prop('cctvWall','it-cctv',0,-45.6,11,.15,2.8);
for(const r of IT_ROOMS){prop('bin',r.id,r.x+r.w/2-1,r.z+r.d/2-1,.6,.6,.8);if(!['it-veranda','it-common','it-server','it-storage','it-cctv'].includes(r.id))prop('planter',r.id,r.x-r.w/2+1,r.z-r.d/2+1,.65,.65,1.2);}
export const floorFurniture=(f:FloorId)=>f==='3'?FURNITURE:f==='1'?NEW_FURNITURE:f==='G'?LOBBY_FURNITURE:[];
export const floorSeats=(f:FloorId)=>f==='3'?SEATS:f==='1'?NEW_SEATS:f==='G'?LOBBY_SEATS:[];
export const floorBeds=(f:FloorId):Bed[]=>f==='1'?IT_BEDS:f==='3'?BEDS:[];
export function floorGroundHeight(p:Vec,floor:FloorId){if(floor!=='1')return 0;if(inside(p,{x:31,z:26.6,w:12,d:1.4}))return .25;if(!inside(p,{x:31,z:33.2,w:18,d:10})||p.z<28.3)return 0;if(Math.abs(p.x-31)<1)return Math.max(0,Math.min(1,(p.z-29.2)/7.2));return Math.max(0,Math.min(4,Math.floor((p.z-28.3)/1.8)))*.25;}
export const LOBBY_FURNITURE:Furniture[]=[{id:'reception',room:'G:hallway',kind:'reception',x:8,z:-5,w:7,d:2,h:1.15},{id:'lobby-sofa',room:'G:hallway',kind:'sofa',x:-9,z:4,w:5,d:1.2,h:1},{id:'lobby-table',room:'G:hallway',kind:'table',x:-9,z:7,w:3,d:1.3,h:.5},...[-1,1].map((s,i)=>({id:`lobby-plant-${i}`,room:'G:hallway',kind:'planter',x:s*12,z:-8,w:1,d:1,h:1.5}))];
const wallCache=new Map<FloorId,Rect[]>();
export function floorWalls(floor:FloorId):Rect[]{if(floor==='3')return WALLS;if(wallCache.has(floor))return wallCache.get(floor)!;const b=floorConfig(floor).bounds;const walls:Rect[]=[{x:b.x-b.w/2,z:b.z,w:.18,d:b.d},{x:b.x+b.w/2,z:b.z,w:.18,d:b.d},{x:b.x,z:b.z-b.d/2,w:b.w,d:.18},{x:b.x,z:b.z+b.d/2,w:b.w,d:.18}];for(const r of floorRooms(floor).filter(r=>r.enclosed)){const e=entrance(r),horizontal=r.side==='north'||r.side==='south',lo=horizontal?r.x-r.w/2:r.z-r.d/2,hi=horizontal?r.x+r.w/2:r.z+r.d/2,center=horizontal?e.x:e.z;const segment=(c:number,length:number,opposite=false):Rect=>horizontal?{x:c,z:opposite?2*r.z-e.z:e.z,w:length,d:.18}:{x:opposite?2*r.x-e.x:e.x,z:c,w:.18,d:length};walls.push(segment((lo+center-1.05)/2,center-1.05-lo),segment((hi+center+1.05)/2,hi-center-1.05),segment((lo+hi)/2,hi-lo,true));if(horizontal)walls.push({x:lo,z:r.z,w:.18,d:r.d},{x:hi,z:r.z,w:.18,d:r.d});else walls.push({x:r.x,z:lo,w:r.w,d:.18},{x:r.x,z:hi,w:r.w,d:.18});}wallCache.set(floor,walls);return walls;}
export function floorCanStand(p:Vec,floor:FloorId,radius=.28){if(floor==='3')return canStand(p,radius);return inside(p,floorConfig(floor).bounds,-radius)&&![...floorWalls(floor),...floorFurniture(floor).filter(f=>f.solid!==false&&!['tv','screen','whiteboard','inventory','cctvWall'].includes(f.kind))].some(r=>inside(p,r,radius));}
export function floorStep(p:Player,input:Vec,dt:number,doors:Doors,sprint=false,locks:Record<string,{locked:boolean}>={}){const len=Math.max(1,Math.hypot(input.x,input.z)),dist=Math.min(.1,dt)*(sprint?6:3.8),start={x:p.x,z:p.z};for(let n=0;n<4;n++)for(const axis of ['x','z'] as const){const q={x:p.x,z:p.z};q[axis]+=input[axis]/len*dist/4;if(floorCanStand(q,p.floor)&&floorGroundHeight(q,p.floor)-floorGroundHeight(p,p.floor)<=.301&&!(floorRoomAt(q,p.floor)!==p.room&&locks[floorRoomAt(q,p.floor)]?.locked)&&!floorRooms(p.floor).some(r=>p.room!==r.id&&doors[r.id]?.closed&&inside(q,doorRect(r.id),.28)))Object.assign(p,q);}p.moving=Math.hypot(start.x-p.x,start.z-p.z)>.001;if(p.moving)p.rotation=Math.atan2(input.x,input.z);p.room=floorRoomAt(p,p.floor);}
export const ROOM_ENTRANCES:Record<string,string[]>={};
export const roomEntrances=(id:string)=>ROOM_ENTRANCES[id]||[id];
export function resolveVoice(p:Pick<Player,'floor'|'room'|'inElevator'>,doors:Doors,settings:Record<string,{voice:string}>={}){if(p.inElevator)return 'elevator';if(settings[p.room]?.voice==='muted')return 'muted';const r=allRooms().find(r=>r.id===p.room);return r?.enclosed&&roomEntrances(r.id).every(id=>doors[id]?.closed)?`${p.floor}:private:${r.id}:v${roomEntrances(r.id).reduce((n,id)=>n+(doors[id]?.version||0),0)}`:`${p.floor}:proximity:v${Object.entries(doors).filter(([id])=>roomFloor(id)===p.floor).reduce((n,[,d])=>n+(d.version||0),0)}`;}
export function inventoryUrl(value:unknown){if(value==='')return '';if(typeof value!=='string'||value.length>2048)throw new Error('Enter a valid inventory URL.');const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');return u.href;}

for(const [x,z] of [[-15,4],[-15,11],[15,8],[15,12]]){LOBBY_FURNITURE.push({id:`lobby-cluster-${x}-${z}`,room:'G:hallway',kind:'sofa',x,z,w:5,d:1.2,h:1},{id:`lobby-coffee-${x}-${z}`,room:'G:hallway',kind:'table',x,z:z-2,w:2.5,d:1.2,h:.5});}
LOBBY_FURNITURE.push({id:'lobby-aquarium',room:'G:hallway',kind:'aquarium',x:-12,z:-6,w:8,d:2,h:3.3},{id:'lobby-bar',room:'G:hallway',kind:'counter',x:14,z:-13,w:8.8,d:1.1,h:1},{id:'lobby-fridge',room:'G:hallway',kind:'fridge',x:20,z:-13,w:1,d:1,h:2},{id:'lobby-water',room:'G:hallway',kind:'water',x:8,z:-13,w:.7,d:.7,h:1.3});
export const LOBBY_SEATS:Seat[]=LOBBY_FURNITURE.filter(f=>f.kind==='sofa').flatMap(f=>[-1,0,1].map(i=>({id:`${f.id}-seat-${i}`,room:'G:hallway',x:f.x+i*1.3,z:f.z,rotation:Math.PI,y:0,kind:'shared' as const})));
export const npcAllowedRoom=(id:string,profile:string)=>profile==='cat'?id==='it-manager':(allRooms().find(r=>r.id===id)?.npcAccess?.includes(profile)??true);
