import {applyDepartmentDefaults} from './department-interiors.js';
import {LOBBY_LAYOUT,LOBBY_FURNITURE,LOBBY_SEATS} from './lobby.js';
export {LOBBY_FURNITURE,LOBBY_SEATS} from './lobby.js';
import {ROOMS,FURNITURE,SEATS,WALLS,inside,entrance,canStand,type OfficeRoom,type Furniture,type Seat,type Rect,type Vec,type Player,type Doors,type Bed,doorRect,BEDS,SPEED,SPRINT_SPEED} from './world.js';
export type FloorId='G'|'1'|'2'|'3'|'4';
export const FLOOR_IDS:FloorId[]=['G','1','2','3','4'];
/** areas: walkable floor rectangles when the outline is not a single rectangle. liftWall: solid core behind the elevator. */
export type FloorConfig={id:FloorId;number:number;name:string;department:string;spawn:Vec;landing:Vec;bounds:Rect;prepared:boolean;areas?:Rect[];liftWall?:Rect};

/**
 * Building elevator standard, taken from the lobby: the same car on every floor, its front
 * `setback` metres out from a solid core wall. The landing point is directly in front of the doors.
 */
export const LIFT={width:5.8,setback:2.75,collider:{back:2.65,front:.4}};
/** Solid volume behind the doors so nobody walks into the car's shell; the doorway itself stays open. */
export function liftCollider(landing:Vec,facing:'east'|'south'):Rect{const depth=LIFT.collider.back-LIFT.collider.front,offset=-(LIFT.collider.back+LIFT.collider.front)/2;return facing==='east'?{x:landing.x+offset,z:landing.z,w:depth,d:LIFT.width}:{x:landing.x,z:landing.z+offset,w:LIFT.width,d:depth};}

// IT floor: every room is cut to its furniture, neighbours share walls, and each outer room's back
// wall is the building's exterior. Circulation is only the lift hall, two corridors and the open Commons.
// x runs west (-) to east (+); z runs north (-) to south (+).
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color:'#a3b6ba',...extra});
export const IT_ROOMS:OfficeRoom[]=[
 // Middle band: executive offices flank the Commons and open straight into it.
 span('it-manager','IT Department Manager',-26,-15,-9,1,'east',{seats:1,color:'#b3a080',doorOffset:-1}),
 span('it-lead','Lead Engineer Office',-26,-15,1,9,'east',{seats:1,doorOffset:-2}),
 // North block: backs on the north facade, doors onto the north corridor.
 span('it-engineering','Engineering & Developers',-17,0,-22,-12,'south',{seats:14}),
 // South block: backs on the south facade, doors onto the south corridor.
 span('it-employees','IT Employees Room',1,18,12,22,'north',{seats:14}),
 span('it-krams','EA — Krams',15,23,-9,0,'west',{seats:1,doorOffset:2.5}),
 span('it-augustine','EA — Augustine',15,23,0,9,'west',{seats:1,doorOffset:-1.5}),
 span('it-common','The Commons',-15,15,-9,9,'north',{enclosed:false,color:'#b6a07c'}),
 span('it-pantry','Pantry',-31,-17,-28,-12,'south',{color:'#c9c9b9'}),
 span('it-sleeping','Sleeping Quarters',-31,-19,12,29,'north'),
 span('it-veranda','Veranda',23,29,-9,9,'north',{color:'#bda67f'}),
 span('it-meeting-small','Small Meeting Room',18,29,12,22,'north'),
 span('it-auditorium','All Together Auditorium',-19,1,12,26,'north',{doorOffset:-7.5}),
 span('it-server','Server Room',0,8,-22,-12,'south'),
 span('it-storage','Storage Room',8,17,-22,-12,'south',{seats:1}),
 span('it-cctv','CCTV Room',17,29,-20,-12,'south',{seats:2}),
];
for(const r of IT_ROOMS){r.roomType=r.id==='it-veranda'?'veranda':r.id==='it-pantry'?'pantry':r.id==='it-sleeping'?'rest':r.id==='it-common'?'lounge':r.id==='it-server'?'server':r.id==='it-storage'?'storage':r.id.includes('meeting')||r.id==='it-auditorium'?'meeting':'office';r.npcAccess=['it-veranda','it-server','it-storage','it-manager','it-lead','it-krams','it-augustine','it-cctv'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall on the west facade and the two corridors that every door opens onto. */
export const IT_HALL:Rect={x:-30,z:0,w:8,d:18};
export const IT_CORRIDORS:Rect[]=[{x:-1,z:-10.5,w:60,d:3},{x:-1,z:10.5,w:60,d:3}];
const IT_AREAS:Rect[]=[IT_HALL,...IT_CORRIDORS,...IT_ROOMS];
const IT_LANDING:Vec={x:IT_HALL.x-IT_HALL.w/2+LIFT.setback,z:0};
function boundsOf(areas:Rect[]):Rect{const x0=Math.min(...areas.map(a=>a.x-a.w/2)),x1=Math.max(...areas.map(a=>a.x+a.w/2)),z0=Math.min(...areas.map(a=>a.z-a.d/2)),z1=Math.max(...areas.map(a=>a.z+a.d/2));return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0};}
export const IT_GLASS_OFFICES=['it-manager','it-lead','it-engineering','it-employees','it-krams','it-augustine'];

export const FLOORS:FloorConfig[]=[
 {id:'G',number:0,name:'Lobby',department:'Building',spawn:LOBBY_LAYOUT.spawn,landing:LOBBY_LAYOUT.landing,bounds:LOBBY_LAYOUT.bounds,prepared:true},
 {id:'1',number:1,name:'IT Department',department:'IT',spawn:{x:IT_LANDING.x+2.75,z:0},landing:IT_LANDING,bounds:boundsOf(IT_AREAS),prepared:true,areas:IT_AREAS,liftWall:{x:IT_HALL.x-IT_HALL.w/2,z:IT_HALL.z,w:.4,d:IT_HALL.d}},
 {id:'2',number:2,name:'Administration & HR',department:'Administration & HR',spawn:{x:0,z:5},landing:{x:0,z:-12+LIFT.setback},bounds:{x:0,z:0,w:26,d:24},prepared:false},
 {id:'3',number:3,name:'Social Media / Marketing',department:'Social Media / Marketing',spawn:{x:-35,z:12},landing:{x:-38,z:12},bounds:{x:0,z:.5,w:76,d:57},prepared:true},
 {id:'4',number:4,name:'Chatting / Sales',department:'Chatting / Sales',spawn:{x:0,z:5},landing:{x:0,z:-12+LIFT.setback},bounds:{x:0,z:0,w:26,d:24},prepared:false},
];
export const floorConfig=(id:FloorId)=>FLOORS.find(f=>f.id===id)!;
export const floorAreas=(id:FloorId):Rect[]=>floorConfig(id).areas??[floorConfig(id).bounds];
/** The direction an elevator's doors face on each floor (floors 1 and 3 have it on the west wall). */
export const liftFacing=(id:FloorId):'east'|'south'=>id==='1'||id==='3'?'east':'south';
const mgr=IT_ROOMS[0];
export const IT_CAT_SPOTS={tower:{x:mgr.x-4.5,z:mgr.z-4},towerApproach:{x:mgr.x-3.5,z:mgr.z-4},food:{x:mgr.x+4.2,z:mgr.z-3},water:{x:mgr.x+4.2,z:mgr.z-4}};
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
const itRoom=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
// Furniture is placed relative to its room centre, so a room can move or be resized in one place.
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h=1,extra:Partial<Furniture>={}){const r=itRoom(id);return prop(kind,id,r.x+dx,r.z+dz,w,d,h,extra);}
function relSeat(id:string,dx:number,dz:number,rotation=0,kind:Seat['kind']='shared',y=0,label='seat'){const r=itRoom(id);seatAt(id,r.x+dx,r.z+dz,rotation,kind,y,label);}
function relDesk(id:string,dx:number,dz:number,rotation=0,kind='desk'){const r=itRoom(id);desk(id,r.x+dx,r.z+dz,rotation,kind);}

// Private offices: desk, two guest chairs and a bookshelf on the back wall. The manager's desk,
// bookshelf and aquarium are then replaced by the shared department-manager standard.
for(const id of ['it-manager','it-lead','it-krams','it-augustine']){const r=itRoom(id);
 relDesk(id,0,-1,0,'executive');for(const side of [-1,1])relSeat(id,side*.95,1,Math.PI+side*.15,'shared',0,'guest');
 rel(id,'bookshelf',0,-r.d/2+.6,3,.55,2.4);
}
// Manager: cats' corner (tower, bed, litter, bowls) and the standee fit around the standard suite.
rel('it-manager','cabinet',-4.75,1,1.3,.7,1.4);rel('it-manager','catTower',-4.5,-4,1.4,1.4,1.7);rel('it-manager','litter',4.5,4.2,1,.8,.3);
rel('it-manager','food',5,-3,.5,.5,.15);rel('it-manager','waterBowl',5,-4,.5,.5,.15);rel('it-manager','catBed',-4.6,3.9,1.2,1,.2);
rel('it-manager','hyeriStandee',3,4.4,1,.4,1.85);rel('it-manager','bin',4.9,2.4,.6,.6,.8);rel('it-manager','planter',-4.9,-1.7,.65,.65,1.2);
// Lead engineer: the after-hours sound lab sits flush in the south-west corner.
rel('it-lead','bandCorner',-3.65,1.9,3.5,4,2);rel('it-lead','cabinet',-4.6,-3.4,1.3,.7,1.4);rel('it-lead','bin',4.9,3.4,.6,.6,.8);rel('it-lead','planter',2.6,-3.4,.65,.65,1.2);
for(const id of ['it-krams','it-augustine']){rel(id,'cabinet',3.2,3.6,1.3,.7,1.4);rel(id,'bin',3.4,-1.5,.6,.6,.8);rel(id,'planter',-3.4,-3.9,.65,.65,1.2);}
// Workrooms: seven back-to-back pairs with walkways round both ends; screen on the back wall.
for(const [id,back] of [['it-engineering',-1],['it-employees',1]] as const){const r=itRoom(id);
 for(let i=0;i<7;i++)for(let row=0;row<2;row++)relDesk(id,(i-3)*2,row?.5:-.5,row?Math.PI:0,'cubicle');
 rel(id,'spine',0,0,14,.12,1.45);rel(id,'tv',0,back*(r.d/2-.3),5,.15,2.5,back>0?{rotation:Math.PI}:{});rel(id,'whiteboard',r.w/2-.3,0,.15,3,2.2);
 rel(id,'cabinet',-r.w/2+.9,-back*(r.d/2-1.1),1.4,.7,1.4);rel(id,'printer',r.w/2-1.1,-back*(r.d/2-1.1),1.2,.8,1.1);
 rel(id,'bin',r.w/2-.6,back*(r.d/2-.6),.6,.6,.8);rel(id,'planter',-r.w/2+.6,back*(r.d/2-.6),.65,.65,1.2);
}
// Server room: two rows of three racks with a service aisle, cooling on the back wall, one workstation.
for(const dz of [-3,0])for(const dx of [-2.4,0,2.4])rel('it-server','rack',dx,dz,1.2,1.4,2.5);
rel('it-server','cooling',0,-4.7,4,.5,2);relDesk('it-server',2.4,2.8,Math.PI);rel('it-server','bin',-3.4,4.4,.6,.6,.8);
// Storage: shelving on both side walls and the back wall around the inventory computer.
relDesk('it-storage',0,.4);rel('it-storage','inventory',0,.4,2,.85,1);
for(const dz of [-3,-.8,1.4,3.6])for(const dx of [-3.4,3.4])rel('it-storage','stockShelf',dx,dz,2,.8,2.4);
// The back run spans wall to wall (no sealed corners); the bin sits clear of both side aisles.
for(const dx of [-2.6,0,2.6])rel('it-storage','stockShelf',dx,-4.5,2.6,.8,2.4);
rel('it-storage','bin',3.9,4.55,.6,.6,.8);
// CCTV: the display wall faces two monitoring desks.
for(const dx of [-3,3])relDesk('it-cctv',dx,-1.2,Math.PI,'cubicle');rel('it-cctv','cctvWall',0,-3.75,11,.15,2.8);rel('it-cctv','bin',5.4,3.4,.6,.6,.8);
// Veranda: a single row of four outdoor tables along the open-air balcony.
for(const dz of [-5.5,-1.5,2.5,6.5]){rel('it-veranda','outdoorTable',0,dz,1.2,1.2,.75);relSeat('it-veranda',-1.2,dz,Math.PI/2);relSeat('it-veranda',1.2,dz,-Math.PI/2);}
rel('it-veranda','ashtrayBin',2.2,8.2,.6,.6,1);rel('it-veranda','bin',-2.2,8.2,.6,.6,.8);for(const dx of [-2.2,2.2])rel('it-veranda','planter',dx,-8.2,.7,.7,1.2);
// Amenities come from the shared department standard below; these are the IT floor's own extras.
rel('it-pantry','bin',6.4,7.4,.6,.6,.8);rel('it-pantry','planter',6.4,-5.6,.65,.65,1.2);
rel('it-sleeping','bin',5.45,7.95,.6,.6,.8);rel('it-sleeping','planter',-5.4,-7.9,.65,.65,1.2);
rel('it-meeting-small','bin',4.9,-4.4,.6,.6,.8);rel('it-meeting-small','planter',-4.9,-4.4,.65,.65,1.2);
rel('it-auditorium','bin',9.4,6.4,.6,.6,.8);rel('it-auditorium','planter',9.4,-6.2,.65,.65,1.2);
rel('it-common','planter',-14,-8,.65,.65,1.2);rel('it-common','planter',14,-8,.65,.65,1.2);rel('it-common','bin',14,8,.6,.6,.8);rel('it-common','dartStand',14.9,-6,.12,.8,2.4);
// Lift hall: lockers and benches south of the lift, planters to the north, lift core behind the doors.
// Lockers start just past the lift shell and benches sit right against them, leaving no trapped slivers.
prop('locker','1:hallway',IT_HALL.x-IT_HALL.w/2+.4,5.9,.65,5.5,2.2);
for(const z of [4.65,7.35]){prop('lockerBench','1:hallway',IT_HALL.x-IT_HALL.w/2+1.35,z,1,2.5,.5);seatAt('1:hallway',IT_HALL.x-IT_HALL.w/2+1.35,z,Math.PI/2,'shared',0,'bench');}
for(const z of [-4,-8.3])prop('planter','1:hallway',IT_HALL.x-IT_HALL.w/2+.6,z,.8,.8,1.4);
applyDepartmentDefaults({common:itRoom('it-common'),pantry:itRoom('it-pantry'),sleeping:itRoom('it-sleeping'),manager:itRoom('it-manager'),meeting:itRoom('it-meeting-small'),auditorium:itRoom('it-auditorium')},{furniture:NEW_FURNITURE,seats:NEW_SEATS,beds:IT_BEDS});
/** Elevator shells for the lobby-standard lift on floors whose furniture lists are built here. */
const LIFT_FURNITURE:Partial<Record<FloorId,Furniture[]>>=Object.fromEntries((['1','2','4'] as FloorId[]).map(id=>[id,[{id:`${id}-lift-core`,kind:'liftCore',room:`${id}:hallway`,...liftCollider(floorConfig(id).landing,liftFacing(id)),h:3.4}]]));
export const floorFurniture=(f:FloorId):Furniture[]=>f==='3'?FURNITURE:f==='1'?[...NEW_FURNITURE,...LIFT_FURNITURE['1']!]:f==='G'?LOBBY_FURNITURE:LIFT_FURNITURE[f]??[];
export const floorSeats=(f:FloorId)=>f==='3'?SEATS:f==='1'?NEW_SEATS:f==='G'?LOBBY_SEATS:[];
export const floorBeds=(f:FloorId):Bed[]=>f==='1'?IT_BEDS:f==='3'?BEDS:[];
/** IT auditorium stage and stepped seating, relative to wherever the room sits on the plan. */
export function floorGroundHeight(p:Vec,floor:FloorId){if(floor!=='1')return 0;const r=itRoom('it-auditorium');if(inside(p,{x:r.x,z:r.z-5.4,w:12,d:1.4}))return .25;if(!inside(p,{x:r.x,z:r.z+1.2,w:18,d:10})||p.z<r.z-3.7)return 0;if(Math.abs(p.x-r.x)<1)return Math.max(0,Math.min(1,(p.z-(r.z-2.8))/7.2));return Math.max(0,Math.min(4,Math.floor((p.z-(r.z-3.7))/1.8)))*.25;}

type Interval=[number,number];
const cut=(parts:Interval[],s:number,e:number):Interval[]=>parts.flatMap(([a,b]):Interval[]=>e<=a||s>=b?[[a,b]]:[...(s>a?[[a,s] as Interval]:[]),...(e<b?[[e,b] as Interval]:[])]);
/** Edges of the walkable areas that no neighbouring area continues past: the building's outer skin. */
function outline(areas:Rect[]):Rect[]{const out:Rect[]=[],eps=1e-6;
 for(const a of areas){const ax0=a.x-a.w/2,ax1=a.x+a.w/2,az0=a.z-a.d/2,az1=a.z+a.d/2;
  for(const [line,horizontal,outward] of [[az0,true,-1],[az1,true,1],[ax0,false,-1],[ax1,false,1]] as const){let parts:Interval[]=horizontal?[[ax0,ax1]]:[[az0,az1]];
   for(const b of areas){if(b===a)continue;const bx0=b.x-b.w/2,bx1=b.x+b.w/2,bz0=b.z-b.d/2,bz1=b.z+b.d/2;
    const touches=horizontal?Math.abs((outward<0?bz1:bz0)-line)<eps:Math.abs((outward<0?bx1:bx0)-line)<eps;if(touches)parts=cut(parts,horizontal?bx0:bz0,horizontal?bx1:bz1);}
   for(const [s,e] of parts)if(e-s>.01)out.push(horizontal?{x:(s+e)/2,z:line,w:e-s,d:.18}:{x:line,z:(s+e)/2,w:.18,d:e-s});}}
 return out;}
/** Add a wall without doubling up where a neighbour already has one on the same line. */
function addWall(walls:Rect[],w:Rect){const horizontal=w.w>=w.d;let parts:Interval[]=horizontal?[[w.x-w.w/2,w.x+w.w/2]]:[[w.z-w.d/2,w.z+w.d/2]];
 for(const o of walls){if((o.w>=o.d)!==horizontal||(horizontal?Math.abs(o.z-w.z):Math.abs(o.x-w.x))>.01)continue;parts=cut(parts,horizontal?o.x-o.w/2:o.z-o.d/2,horizontal?o.x+o.w/2:o.z+o.d/2);}
 for(const [s,e] of parts)if(e-s>.05)walls.push(horizontal?{x:(s+e)/2,z:w.z,w:e-s,d:w.d}:{x:w.x,z:(s+e)/2,w:w.w,d:e-s});}
const wallCache=new Map<FloorId,Rect[]>(),outlineCache=new Map<FloorId,Rect[]>();
export function floorOutline(floor:FloorId):Rect[]{if(!outlineCache.has(floor))outlineCache.set(floor,outline(floorAreas(floor)));return outlineCache.get(floor)!;}
/** True when a wall lies on the building's outer skin (rendered as facade glazing, except the lift core). */
export function isExteriorWall(floor:FloorId,w:Rect){const horizontal=w.w>=w.d;return floorOutline(floor).some(s=>(s.w>=s.d)===horizontal&&(horizontal?Math.abs(s.z-w.z)<.01&&w.x-w.w/2>=s.x-s.w/2-.01&&w.x+w.w/2<=s.x+s.w/2+.01:Math.abs(s.x-w.x)<.01&&w.z-w.d/2>=s.z-s.d/2-.01&&w.z+w.d/2<=s.z+s.d/2+.01));}
export function floorWalls(floor:FloorId):Rect[]{if(floor==='3')return WALLS;if(wallCache.has(floor))return wallCache.get(floor)!;const walls:Rect[]=[];for(const r of floorRooms(floor).filter(r=>r.enclosed)){const e=entrance(r),horizontal=r.side==='north'||r.side==='south',lo=horizontal?r.x-r.w/2:r.z-r.d/2,hi=horizontal?r.x+r.w/2:r.z+r.d/2,center=horizontal?e.x:e.z;const segment=(c:number,length:number,opposite=false):Rect=>horizontal?{x:c,z:opposite?2*r.z-e.z:e.z,w:length,d:.18}:{x:opposite?2*r.x-e.x:e.x,z:c,w:.18,d:length};for(const w of [segment((lo+center-1.05)/2,center-1.05-lo),segment((hi+center+1.05)/2,hi-center-1.05),segment((lo+hi)/2,hi-lo,true)])addWall(walls,w);if(horizontal){addWall(walls,{x:lo,z:r.z,w:.18,d:r.d});addWall(walls,{x:hi,z:r.z,w:.18,d:r.d});}else{addWall(walls,{x:r.x,z:lo,w:r.w,d:.18});addWall(walls,{x:r.x,z:hi,w:r.w,d:.18});}}for(const w of floorOutline(floor))addWall(walls,w);wallCache.set(floor,walls);return walls;}
export function floorCanStand(p:Vec,floor:FloorId,radius=.28){if(floor==='3')return canStand(p,radius);const areas=floorConfig(floor).areas;return (areas?areas.some(a=>inside(p,a,.001)):inside(p,floorConfig(floor).bounds,-radius))&&![...floorWalls(floor),...floorFurniture(floor).filter(f=>f.solid!==false&&!['tv','screen','whiteboard','inventory','cctvWall'].includes(f.kind))].some(r=>inside(p,r,radius));}
export function floorStep(p:Player,input:Vec,dt:number,doors:Doors,sprint=false,locks:Record<string,{locked:boolean}>={}){const len=Math.max(1,Math.hypot(input.x,input.z)),dist=Math.min(.1,Math.max(0,dt))*(sprint?SPRINT_SPEED:SPEED),steps=Math.max(1,Math.ceil(dist/.12)),start={x:p.x,z:p.z};for(let n=0;n<steps;n++)for(const axis of ['x','z'] as const){const q={x:p.x,z:p.z};q[axis]+=input[axis]/len*dist/steps;if(floorCanStand(q,p.floor)&&floorGroundHeight(q,p.floor)-floorGroundHeight(p,p.floor)<=.301&&!(floorRoomAt(q,p.floor)!==p.room&&locks[floorRoomAt(q,p.floor)]?.locked)&&!floorRooms(p.floor).some(r=>p.room!==r.id&&doors[r.id]?.closed&&inside(q,doorRect(r.id),.28)))Object.assign(p,q);}p.moving=Math.hypot(start.x-p.x,start.z-p.z)>.001;if(p.moving)p.rotation=Math.atan2(input.x,input.z);p.room=floorRoomAt(p,p.floor);}
export const ROOM_ENTRANCES:Record<string,string[]>={};
export const roomEntrances=(id:string)=>ROOM_ENTRANCES[id]||[id];
export function resolveVoice(p:Pick<Player,'floor'|'room'|'inElevator'>,doors:Doors,settings:Record<string,{voice:string}>={}){if(p.inElevator)return 'elevator';if(settings[p.room]?.voice==='muted')return 'muted';const r=allRooms().find(r=>r.id===p.room);return r?.enclosed&&roomEntrances(r.id).every(id=>doors[id]?.closed)?`${p.floor}:private:${r.id}:v${roomEntrances(r.id).reduce((n,id)=>n+(doors[id]?.version||0),0)}`:`${p.floor}:proximity:v${Object.entries(doors).filter(([id])=>roomFloor(id)===p.floor).reduce((n,[,d])=>n+(d.version||0),0)}`;}
export function inventoryUrl(value:unknown){if(value==='')return '';if(typeof value!=='string'||value.length>2048)throw new Error('Enter a valid inventory URL.');const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');return u.href;}

export const npcAllowedRoom=(id:string,profile:string)=>profile==='cat'?id==='it-manager':(allRooms().find(r=>r.id===id)?.npcAccess?.includes(profile)??true);
