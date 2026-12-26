import {may} from './permissions.js';
import {applyDepartmentDefaults,auditoriumSpec,auditoriumHeight,type AuditoriumSpec} from './department-interiors.js';
import {LOBBY_LAYOUT,LOBBY_FURNITURE,LOBBY_SEATS} from './lobby.js';
export {LOBBY_FURNITURE,LOBBY_SEATS} from './lobby.js';
import {ROOMS,FURNITURE,SEATS,inside,entrance,doorPositions,doorRects,type OfficeRoom,type Furniture,type Seat,type Rect,type Vec,type Player,type Doors,type Bed,doorRect,BEDS,SPEED,SPRINT_SPEED} from './world.js';
export type FloorId='G'|'1'|'2'|'3'|'4';
export const FLOOR_IDS:FloorId[]=['G','1','2','3','4'];
/** areas: walkable floor rectangles when the outline is not a single rectangle. liftWall: solid core behind the elevator. */
export type FloorConfig={id:FloorId;number:number;name:string;department:string;spawn:Vec;landing:Vec;bounds:Rect;prepared:boolean;areas?:Rect[];liftWall?:Rect};

/**
 * Building elevator standard, taken from the lobby: the same car on every floor, its front
 * `setback` metres out from a solid core wall. The landing point is directly in front of the doors.
 */
export const LIFT={width:5.8,setback:2.75,collider:{back:2.65,front:.4}};
/**
 * Solid parts of the lift so nobody (player or NPC) walks into it: the car shell behind the doors and the
 * stone surround either side of the doorway. Only the doorway itself stays open.
 */
export function liftColliders(landing:Vec,facing:'east'|'south',shell=true):Rect[]{
 const depth=LIFT.collider.back-LIFT.collider.front,offset=-(LIFT.collider.back+LIFT.collider.front)/2,jamb={inner:1.15,outer:LIFT.width/2,back:-LIFT.collider.front,front:.45};
 const local=[...(shell?[{x:0,z:offset,w:LIFT.width,d:depth}]:[]),...[-1,1].map(side=>({x:side*(jamb.inner+jamb.outer)/2,z:(jamb.back+jamb.front)/2,w:jamb.outer-jamb.inner,d:jamb.front-jamb.back}))];
 // Local +z is the car's front; on west-wall landings that points east (+x) and local +x points north (-z).
 return local.map(r=>facing==='east'?{x:landing.x+r.z,z:landing.z-r.x,w:r.d,d:r.w}:{x:landing.x+r.x,z:landing.z+r.z,w:r.w,d:r.d});
}
import {IT_ROOMS,IT_HALL,IT_CORRIDORS,IT_WALKWAYS} from './it-plan.js';
import {SM_ROOMS,SM_HALL,SM_CORRIDORS,SM_WALKWAYS} from './sm-plan.js';
import {arrangeCommons,arrangeMeeting} from './commons-layout.js';
import {HR_ROOMS,HR_HALL,HR_CORRIDOR} from './hr-plan.js';
import {HR_FURNITURE,HR_SEATS,HR_BEDS} from './hr-floor.js';
import {SALES_ROOMS,SALES_HALL,SALES_STREETS} from './sales-plan.js';
import {SALES_FURNITURE,SALES_SEATS,SALES_BEDS} from './sales-floor.js';
export {SALES_ROOMS} from './sales-plan.js';
export {HR_ROOMS} from './hr-plan.js';
export {IT_ROOMS,IT_HALL,IT_CORRIDORS,IT_WALKWAYS} from './it-plan.js';
const IT_AREAS:Rect[]=[IT_HALL,...IT_CORRIDORS,...IT_WALKWAYS,...IT_ROOMS];
const IT_LANDING:Vec={x:IT_HALL.x-IT_HALL.w/2+LIFT.setback,z:0};
const SM_AREAS:Rect[]=[SM_HALL,...SM_CORRIDORS,...SM_WALKWAYS,...SM_ROOMS];
const SM_LANDING:Vec={x:SM_HALL.x-SM_HALL.w/2+LIFT.setback,z:SM_HALL.z};
const HR_AREAS:Rect[]=[HR_HALL,HR_CORRIDOR,...HR_ROOMS];
const SALES_AREAS:Rect[]=[SALES_HALL,...Object.values(SALES_STREETS),...SALES_ROOMS];
/** Every department floor has the same lift hall, so all the landings line up in one shaft. */
const hallLanding=(hall:Rect):Vec=>({x:hall.x-hall.w/2+LIFT.setback,z:hall.z});
const liftWallOf=(hall:Rect):Rect=>({x:hall.x-hall.w/2,z:hall.z,w:.4,d:hall.d});
function boundsOf(areas:Rect[]):Rect{const x0=Math.min(...areas.map(a=>a.x-a.w/2)),x1=Math.max(...areas.map(a=>a.x+a.w/2)),z0=Math.min(...areas.map(a=>a.z-a.d/2)),z1=Math.max(...areas.map(a=>a.z+a.d/2));return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0};}
export const IT_GLASS_OFFICES=['it-manager','it-lead','it-engineering','it-employees','it-krams','it-augustine'];

export const FLOORS:FloorConfig[]=[
 {id:'G',number:0,name:'Lobby',department:'Building',spawn:LOBBY_LAYOUT.spawn,landing:LOBBY_LAYOUT.landing,bounds:LOBBY_LAYOUT.bounds,prepared:true},
 {id:'1',number:1,name:'IT Department',department:'IT',spawn:{x:IT_LANDING.x+2.75,z:0},landing:IT_LANDING,bounds:boundsOf(IT_AREAS),prepared:true,areas:IT_AREAS,liftWall:{x:IT_HALL.x-IT_HALL.w/2,z:IT_HALL.z,w:.4,d:IT_HALL.d}},
 {id:'2',number:2,name:'Administration & HR',department:'Administration & HR',spawn:{x:hallLanding(HR_HALL).x+2.75,z:HR_HALL.z},landing:hallLanding(HR_HALL),bounds:boundsOf(HR_AREAS),prepared:true,areas:HR_AREAS,liftWall:liftWallOf(HR_HALL)},
 {id:'3',number:3,name:'Social Media / Marketing',department:'Social Media / Marketing',spawn:{x:SM_LANDING.x+2.75,z:SM_LANDING.z},landing:SM_LANDING,bounds:boundsOf(SM_AREAS),prepared:true,areas:SM_AREAS,liftWall:{x:SM_HALL.x-SM_HALL.w/2,z:SM_HALL.z,w:.4,d:SM_HALL.d}},
 {id:'4',number:4,name:'Chatting / Sales',department:'Chatting / Sales',spawn:{x:hallLanding(SALES_HALL).x+2.75,z:SALES_HALL.z},landing:hallLanding(SALES_HALL),bounds:boundsOf(SALES_AREAS),prepared:true,areas:SALES_AREAS,liftWall:liftWallOf(SALES_HALL)},
];
export const floorConfig=(id:FloorId)=>FLOORS.find(f=>f.id===id)!;
export const floorAreas=(id:FloorId):Rect[]=>floorConfig(id).areas??[floorConfig(id).bounds];
/** The direction an elevator's doors face: the lobby's face south; every department floor has them on the west wall. */
export const liftFacing=(id:FloorId):'east'|'south'=>id==='G'?'south':'east';
const mgr=IT_ROOMS[0];
// Cat spots match the manager's office plan: tower in the south-west corner, bowls in front of the aquarium.
export const IT_CAT_SPOTS={tower:{x:mgr.x-4.5,z:mgr.z+4},towerApproach:{x:mgr.x-3.5,z:mgr.z+4},food:{x:mgr.x-3.45,z:mgr.z-4.4},water:{x:mgr.x-3.45,z:mgr.z-3.4}};
export const floorRooms=(floor:FloorId)=>floor==='3'?ROOMS:floor==='1'?IT_ROOMS:floor==='2'?HR_ROOMS:floor==='4'?SALES_ROOMS:[];
export const allRooms=()=>[...ROOMS,...IT_ROOMS,...HR_ROOMS,...SALES_ROOMS];
export const roomFloor=(id:string):FloorId=>id.includes(':')?id.split(':')[0] as FloorId:id.startsWith('it-')?'1':id.startsWith('hr-')?'2':id.startsWith('sales-')?'4':'3';
export function floorRoomAt(p:Vec,floor:FloorId){return floorRooms(floor).find(r=>inside(p,r))?.id||`${floor}:hallway`;}
export function cleanFloors(value:unknown):FloorId[]{return Array.isArray(value)?FLOOR_IDS.filter(f=>f!=='G'&&value.includes(f)):[];}
export function mayEnter(p:Pick<Player,'role'|'approved'|'floors'|'can'>,floor:FloorId){return floor==='G'||p.approved&&(may(p,'every-floor')||p.floors.includes(floor));}
/** Rooms, doors and the like on this floor. Without a list of permissions (tests, preview) a level above member is enough. */
export function mayManageFloor(p:Pick<Player,'role'|'approved'|'floors'|'managedFloors'|'can'>,floor:FloorId){return mayEnter(p,floor)&&p.approved&&(p.can?p.can.includes('rooms')&&p.managedFloors.includes(floor):p.role!=='member'||p.managedFloors.includes(floor));}
export const NEW_FURNITURE:Furniture[]=[];export const NEW_SEATS:Seat[]=[];export const IT_BEDS:Bed[]=[];
function prop(kind:string,room:string,x:number,z:number,w:number,d:number,h=1,extra:Partial<Furniture>={}){const p={id:`${room}-${kind}-${NEW_FURNITURE.length}`,kind,room,x,z,w,d,h,...extra};NEW_FURNITURE.push(p);return p;}
function seatAt(room:string,x:number,z:number,rotation=0,kind:Seat['kind']='shared',y=0,label='seat'){NEW_SEATS.push({id:`${room}-${label}-${NEW_SEATS.length}`,room,x,z,rotation,y,kind});}
function desk(id:string,x:number,z:number,rotation=0,kind='desk'){prop(kind,id,x,z,kind==='executive'?3:2,.85,1.5,{rotation,monitors:1});seatAt(id,x,z+(rotation?1.12:-1.12),rotation,'desk');}
const itRoom=(id:string)=>IT_ROOMS.find(r=>r.id===id)!;
/** Centre offset that puts a piece of the given half-size flush against a wall (walls are 0.18 m thick). */
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
// Furniture is placed relative to its room centre, so a room can move or be resized in one place.
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h=1,extra:Partial<Furniture>={}){const r=itRoom(id);return prop(kind,id,r.x+dx,r.z+dz,w,d,h,extra);}
function relSeat(id:string,dx:number,dz:number,rotation=0,kind:Seat['kind']='shared',y=0,label='seat'){const r=itRoom(id);seatAt(id,r.x+dx,r.z+dz,rotation,kind,y,label);}
function relDesk(id:string,dx:number,dz:number,rotation=0,kind='desk'){const r=itRoom(id);desk(id,r.x+dx,r.z+dz,rotation,kind);}

// Manager and lead engineer face their doors: the desk sits on the room's centre line, with the bookshelf
// behind on the west wall and the guest chairs between desk and door.
const DESK={x:-2.1,seat:-3.35,guests:-.35};
function facingDoorDesk(id:string,dz=0){const r=itRoom(id);
 prop('executive',id,r.x+DESK.x,r.z+dz,1.3,3,1.5,{rotation:Math.PI/2,monitors:1});seatAt(id,r.x+DESK.seat,r.z+dz,Math.PI/2,'desk');
 for(const side of [-1,1])seatAt(id,r.x+DESK.guests,r.z+dz+side*.95,-Math.PI/2-side*.15,'shared',0,'guest');}
// Manager (desk, bookshelf and aquarium come from the shared manager standard and are re-placed below):
// cats' corner along the south wall, bowls in front of the aquarium, standee and cabinet in the east corners.
rel('it-manager','catTower',-4.5,4,1.4,1.4,1.7);rel('it-manager','catBed',-2,4.3,1.2,1,.2);rel('it-manager','litter',0,4.4,1,.8,.3);
rel('it-manager','food',-4.25,-4.4,.5,.5,.15);rel('it-manager','waterBowl',-4.25,-3.4,.5,.5,.15);
rel('it-manager','cabinet',flush(5.5,.65),flush(5,.35),1.3,.7,1.4,{rotation:Math.PI});rel('it-manager','hyeriStandee',flush(5.5,.5),flush(-5,.2),1,.4,1.85);
rel('it-manager','bin',-2.2,2.3,.6,.6,.8);rel('it-manager','planter',flush(5.5,.33),2.4,.65,.65,1.2);
// Lead engineer: centred desk, the after-hours sound lab in the corner beside the door, bin in the far corner.
{const id='it-lead',r=itRoom(id);facingDoorDesk(id);rel(id,'bookshelf',flush(-r.w/2,.275),0,.55,3.6,2.4);
 rel(id,'bandCorner',flush(r.w/2,1.75),flush(r.d/2,2),3.5,4,2,{flip:true});rel(id,'cabinet',1.6,flush(-r.d/2,.35),1.3,.7,1.4);
 rel(id,'bin',flush(-r.w/2,.3),flush(-r.d/2,.3),.6,.6,.8);rel(id,'planter',-4.9,3.4,.65,.65,1.2);}
// Executive assistants. Krams has the door in the south half and the desk at the north wall; Augustine is the
// mirror image, so in both offices you walk in behind the guest chairs rather than beside the desk.
for(const [id,way] of [['it-krams',1],['it-augustine',-1]] as const){const r=itRoom(id);
 relDesk(id,0,-way,way>0?0:Math.PI,'executive');for(const side of [-1,1])relSeat(id,side*.95,way,way>0?Math.PI+side*.15:-side*.15,'shared',0,'guest');
 rel(id,'bookshelf',0,-way*(r.d/2-.6),3,.55,2.4,way>0?{}:{rotation:Math.PI});
 rel(id,'cabinet',flush(4,.65),way*flush(4.5,.35),1.3,.7,1.4,way>0?{rotation:Math.PI}:{});rel(id,'bin',3.4,-1.5*way,.6,.6,.8);rel(id,'planter',-3.4,-3.9*way,.65,.65,1.2);}
// Workrooms: seven back-to-back pairs with walkways round both ends; a large team bulletin board on the
// back wall; filing cabinet and printer tucked into the two front corners, both facing into the room.
for(const [id,back] of [['it-engineering',-1],['it-employees',1]] as const){const r=itRoom(id),facing=back<0?{rotation:Math.PI}:{};
 for(let i=0;i<7;i++)for(let row=0;row<2;row++)relDesk(id,(i-3)*2,row?.5:-.5,row?Math.PI:0,'cubicle');
 rel(id,'spine',0,0,14,.12,1.45);rel(id,'bulletin',0,back*(r.d/2-.13),6,.08,2.6,back>0?{rotation:Math.PI}:{});rel(id,'whiteboard',r.w/2-.3,0,.15,3,2.2);
 rel(id,'cabinet',flush(-r.w/2,.7),flush(-back*r.d/2,.35),1.4,.7,1.4,facing);rel(id,'printer',flush(r.w/2,.6),flush(-back*r.d/2,.4),1.2,.8,1.1,facing);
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
// Lift hall: lockers and benches south of the lift, planters to the north, lift core behind the doors.
// Lockers start just past the lift shell and benches sit right against them, leaving no trapped slivers.
prop('locker','1:hallway',IT_HALL.x-IT_HALL.w/2+.4,5.9,.65,5.5,2.2);
for(const z of [4.65,7.35]){prop('lockerBench','1:hallway',IT_HALL.x-IT_HALL.w/2+1.35,z,1,2.5,.5);seatAt('1:hallway',IT_HALL.x-IT_HALL.w/2+1.35,z,Math.PI/2,'shared',0,'bench');}
// Planters frame the IT feature sign on the lift-core wall.
for(const z of [-3.65,-8.55])prop('planter','1:hallway',IT_HALL.x-IT_HALL.w/2+.6,z,.8,.8,1.4);
applyDepartmentDefaults({common:itRoom('it-common'),pantry:itRoom('it-pantry'),sleeping:itRoom('it-sleeping'),manager:itRoom('it-manager'),meeting:itRoom('it-meeting-small'),auditorium:itRoom('it-auditorium')},{furniture:NEW_FURNITURE,seats:NEW_SEATS,beds:IT_BEDS});
// IT manager: the shared manager pieces re-placed so the manager faces the door, bookshelf behind on the west
// wall and the aquarium hugging the north-west corner right beside it.
{const r=itRoom('it-manager'),mine=NEW_FURNITURE.filter(f=>f.room===r.id),place=(kind:string,v:Partial<Furniture>&{x:number;z:number})=>Object.assign(mine.find(f=>f.kind===kind)!,{...v,x:r.x+v.x,z:r.z+v.z});
 place('executive',{x:DESK.x,z:0,w:1.3,d:3,rotation:Math.PI/2});place('bookshelf',{x:flush(-r.w/2,.275),z:0,w:.55,d:5.8});place('aquarium',{x:flush(-r.w/2,.35),z:flush(-r.d/2,1),w:.7,d:2});
 const seats=NEW_SEATS.filter(s=>s.room===r.id);Object.assign(seats.find(s=>s.kind==='desk')!,{x:r.x+DESK.seat,z:r.z,rotation:Math.PI/2});
 seats.filter(s=>s.kind!=='desk').forEach((s,i)=>{const side=i?1:-1;Object.assign(s,{x:r.x+DESK.guests,z:r.z+side*.95,rotation:-Math.PI/2-side*.15});});}
// IT Commons and meeting room: the shared arrangements (also used on floor 3).
arrangeCommons(itRoom('it-common'),NEW_FURNITURE,NEW_SEATS,(kind,dx,dz,w,d,h,extra)=>{rel('it-common',kind,dx,dz,w,d,h,extra);});
arrangeMeeting(itRoom('it-meeting-small'),NEW_FURNITURE);
/** Elevator shell and door-surround colliders. The lobby already has its own shell, so it only adds the surround. */
const LIFT_FURNITURE:Partial<Record<FloorId,Furniture[]>>=Object.fromEntries((['G','1','2','3','4'] as FloorId[]).map(id=>[id,liftColliders(floorConfig(id).landing,liftFacing(id),id!=='G').map((r,i):Furniture=>({id:`${id}-lift-${i}`,kind:'liftCore',room:`${id}:hallway`,...r,h:3.4}))]));
export const floorFurniture=(f:FloorId):Furniture[]=>f==='3'?[...FURNITURE,...LIFT_FURNITURE['3']!]:f==='2'?[...HR_FURNITURE,...LIFT_FURNITURE['2']!]:f==='4'?[...SALES_FURNITURE,...LIFT_FURNITURE['4']!]:f==='1'?[...NEW_FURNITURE,...LIFT_FURNITURE['1']!]:f==='G'?[...LOBBY_FURNITURE,...LIFT_FURNITURE.G!]:LIFT_FURNITURE[f]??[];
export const floorSeats=(f:FloorId)=>f==='3'?SEATS:f==='1'?NEW_SEATS:f==='G'?LOBBY_SEATS:f==='2'?HR_SEATS:f==='4'?SALES_SEATS:[];
export const floorBeds=(f:FloorId):Bed[]=>f==='1'?IT_BEDS:f==='3'?BEDS:f==='2'?HR_BEDS:f==='4'?SALES_BEDS:[];
/** Each floor's auditorium: stage and stepped seating heights, relative to wherever the room sits on the plan. */
const AUDITORIUM:Partial<Record<FloorId,string>>={'1':'it-auditorium','2':'hr-auditorium','3':'meeting','4':'sales-auditorium'};
export const floorAuditorium=(floor:FloorId)=>floorRooms(floor).find(r=>r.id===AUDITORIUM[floor]);
const specCache=new Map<string,AuditoriumSpec>();
export function floorGroundHeight(p:Vec,floor:FloorId){const r=floorAuditorium(floor);if(!r||!inside(p,r))return 0;let spec=specCache.get(r.id);if(!spec)specCache.set(r.id,spec=auditoriumSpec(r));return auditoriumHeight(spec,p.x-r.x,p.z-r.z);}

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
/** Room walls (door gap on enclosed rooms, plus any open pathways), then the outer skin where no room wall stands. */
export function floorWalls(floor:FloorId):Rect[]{if(wallCache.has(floor))return wallCache.get(floor)!;const walls:Rect[]=[];
 for(const r of floorRooms(floor).filter(r=>r.enclosed||r.walled)){const e=entrance(r);
  for(const side of ['north','south','west','east'] as const){const horizontal=side==='north'||side==='south',line=horizontal?(side==='north'?r.z-r.d/2:r.z+r.d/2):(side==='west'?r.x-r.w/2:r.x+r.w/2),center=horizontal?r.x:r.z;
   let parts:Interval[]=horizontal?[[r.x-r.w/2,r.x+r.w/2]]:[[r.z-r.d/2,r.z+r.d/2]];
   if(r.enclosed&&side===r.side)for(const d of doorPositions(r)){const door=horizontal?d.x:d.z;parts=cut(parts,door-1.05,door+1.05);}
   for(const o of r.openings??[])if(o.side===side)parts=cut(parts,center+o.offset-o.width/2,center+o.offset+o.width/2);
   for(const [a,b] of parts)if(b-a>.05)addWall(walls,horizontal?{x:(a+b)/2,z:line,w:b-a,d:.18}:{x:line,z:(a+b)/2,w:.18,d:b-a});}}
 for(const w of floorOutline(floor))addWall(walls,w);wallCache.set(floor,walls);return walls;}
/** Wall-mounted pieces that never block anyone. */
const NON_BLOCKING=['tv','screen','projectionScreen','bulletin','whiteboard','inventory','cctvWall','keyBoard'];
const SOLID_CELL=4,SOLID_REACH=1;
const solidCache=new Map<FloorId,Map<string,Rect[]>>();
/** Walls and solid furniture bucketed into 4 m cells (each rect padded by 1 m), so a collision check only looks nearby. */
function solidGrid(floor:FloorId){let grid=solidCache.get(floor);if(grid)return grid;grid=new Map();
 for(const r of [...floorWalls(floor),...floorFurniture(floor).filter(f=>f.solid!==false&&!NON_BLOCKING.includes(f.kind))]){
  const x0=Math.floor((r.x-r.w/2-SOLID_REACH)/SOLID_CELL),x1=Math.floor((r.x+r.w/2+SOLID_REACH)/SOLID_CELL),z0=Math.floor((r.z-r.d/2-SOLID_REACH)/SOLID_CELL),z1=Math.floor((r.z+r.d/2+SOLID_REACH)/SOLID_CELL);
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const key=`${i},${j}`;const list=grid.get(key);if(list)list.push(r);else grid.set(key,[r]);}}
 solidCache.set(floor,grid);return grid;}
export function floorCanStand(p:Vec,floor:FloorId,radius=.28){const areas=floorConfig(floor).areas;if(!(areas?areas.some(a=>inside(p,a,.001)):inside(p,floorConfig(floor).bounds,-radius)))return false;
 const near=radius<=SOLID_REACH?solidGrid(floor).get(`${Math.floor(p.x/SOLID_CELL)},${Math.floor(p.z/SOLID_CELL)}`)??[]:[...floorWalls(floor),...floorFurniture(floor).filter(f=>f.solid!==false&&!NON_BLOCKING.includes(f.kind))];
 return !near.some(r=>inside(p,r,radius));}
export function floorStep(p:Player,input:Vec,dt:number,doors:Doors,sprint=false,locks:Record<string,{locked:boolean}>={}){const len=Math.max(1,Math.hypot(input.x,input.z)),dist=Math.min(.1,Math.max(0,dt))*(sprint?SPRINT_SPEED:SPEED),steps=Math.max(1,Math.ceil(dist/.12)),start={x:p.x,z:p.z};for(let n=0;n<steps;n++)for(const axis of ['x','z'] as const){const q={x:p.x,z:p.z};q[axis]+=input[axis]/len*dist/steps;if(floorCanStand(q,p.floor)&&floorGroundHeight(q,p.floor)-floorGroundHeight(p,p.floor)<=.301&&!(floorRoomAt(q,p.floor)!==p.room&&locks[floorRoomAt(q,p.floor)]?.locked)&&!floorRooms(p.floor).some(r=>p.room!==r.id&&doors[r.id]?.closed&&doorRects(r.id).some(d=>inside(q,d,.28))))Object.assign(p,q);}p.moving=Math.hypot(start.x-p.x,start.z-p.z)>.001;if(p.moving)p.rotation=Math.atan2(input.x,input.z);p.room=floorRoomAt(p,p.floor);}
export const ROOM_ENTRANCES:Record<string,string[]>={};
export const roomEntrances=(id:string)=>ROOM_ENTRANCES[id]||[id];
export function resolveVoice(p:Pick<Player,'floor'|'room'|'inElevator'>,doors:Doors,settings:Record<string,{voice:string}>={}){if(p.inElevator)return 'elevator';if(settings[p.room]?.voice==='muted')return 'muted';const r=allRooms().find(r=>r.id===p.room);return r?.enclosed&&roomEntrances(r.id).every(id=>doors[id]?.closed)?`${p.floor}:private:${r.id}:v${roomEntrances(r.id).reduce((n,id)=>n+(doors[id]?.version||0),0)}`:`${p.floor}:proximity:v${Object.entries(doors).filter(([id])=>roomFloor(id)===p.floor).reduce((n,[,d])=>n+(d.version||0),0)}`;}
export function inventoryUrl(value:unknown){if(value==='')return '';if(typeof value!=='string'||value.length>2048)throw new Error('Enter a valid inventory URL.');const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');return u.href;}

export const npcAllowedRoom=(id:string,profile:string)=>profile==='cat'?id==='it-manager':(allRooms().find(r=>r.id===id)?.npcAccess?.includes(profile)??true);
