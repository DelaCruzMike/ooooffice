import type {Bed,Furniture,Seat} from './world.js';
import {SALES_ROOMS,SALES_HALL} from './sales-plan.js';
import {applyDepartmentInterior} from './department-interiors.js';
import {arrangeCommons,arrangeMeeting,arrangeVeranda,arrangeLiftHall} from './commons-layout.js';

// Chatting & Sales furniture, placed relative to each room (see sales-plan.ts). South-side rooms open north, so their back
// wall is +z and, facing it from the door, their left wall is -x.
export const SALES_FURNITURE:Furniture[]=[],SALES_SEATS:Seat[]=[],SALES_BEDS:Bed[]=[];
const room=(id:string)=>SALES_ROOMS.find(r=>r.id===id)!;
/** Centre offset that puts a piece of the given half-size flush against a wall (walls are 0.18 m thick). */
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
const store={furniture:SALES_FURNITURE,seats:SALES_SEATS,beds:SALES_BEDS};
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={}){const r=room(id);const f:Furniture={id:`${id}-${kind}-${SALES_FURNITURE.length}`,kind,room:id,x:r.x+dx,z:r.z+dz,w,d,h,...extra};SALES_FURNITURE.push(f);return f;}
function relSeat(id:string,name:string,dx:number,dz:number,rotation:number,kind:Seat['kind']='shared'){const r=room(id);SALES_SEATS.push({id:`${id}-${name}`,room:id,x:r.x+dx,z:r.z+dz,rotation,kind,y:0});}
function corner(id:string,kind:'planter'|'bin',sx:number,sz:number){const r=room(id),half=kind==='bin'?.3:.33;rel(id,kind,flush(sx*r.w/2,half),flush(sz*r.d/2,half),half*2,half*2,kind==='bin'?.8:1.2);}
const add=(id:string)=>(kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={})=>{rel(id,kind,dx,dz,w,d,h,extra);};

/**
 * Back-to-back desk rows. Each module is a pair of desk lines sharing a partition at `dz`: the north line faces south
 * (rotation 0, seat on its north side) and the south line faces north. `xs` are desk centres along the row.
 */
function deskModule(id:string,kind:string,xs:number[],dz:number,size:{w:number;d:number;h:number;offset:number;seat:number},monitors:number,label:string){
 for(const [side,rotation] of [[-1,0],[1,Math.PI]] as const)for(const [i,x] of xs.entries()){rel(id,kind,x,dz+side*size.offset,size.w,size.d,size.h,{rotation,monitors});relSeat(id,`${label}-${side<0?'n':'s'}-${i}`,x,dz+side*(size.offset+size.seat),rotation,'desk');}
}

// Production Floor: two banks of seven rows either side of a 4 m central aisle. Each row is 20 + 20 dual-monitor call
// desks back to back (560 in all). A team lead desk stands at the outer end of every row; seated there, the lead looks
// straight down the row.
export const PRODUCTION={pitch:1.55,perSide:20,modules:[-16.1,-10.9,-5.7,-.5,4.7,9.9,15.1],aisle:4,tlZone:2.5,edge:1.5};
{const id='sales-production',r=room(id),{pitch,perSide,modules}=PRODUCTION,size={w:1.5,d:.75,h:1.25,offset:.43,seat:1};
 for(const bank of [-1,1]){const inner=bank*PRODUCTION.aisle/2,xs=Array.from({length:perSide},(_,i)=>inner+bank*(pitch/2+i*pitch)),outer=inner+bank*perSide*pitch;
  for(const [m,dz] of modules.entries()){deskModule(id,'callDesk',xs,dz,size,2,`b${bank<0?'w':'e'}-r${m}`);
   // Team lead: desk between the lead and the row, seat on the wall side, facing down the row.
   const desk=outer+bank*1.1,seat=outer+bank*2.15,facing=bank<0?Math.PI/2:-Math.PI/2;rel(id,'tlDesk',desk,dz,.8,1.6,1,{rotation:facing,monitors:2});relSeat(id,`tl-${bank<0?'w':'e'}-r${m}`,seat,dz,facing,'desk');}}
 for(const sx of[-1,1])for(const sz of[-1,1])corner(id,'planter',sx,sz);for(const dx of[-30,-12,12,30])rel(id,'bin',dx,flush(r.d/2,.3),.6,.6,.8);}
// QA: five rows of 10 + 10 desks back to back (100), each desk with four monitors; laid out like the Social Media QA room
// otherwise: bulletin board on the left wall, whiteboard on the right, cabinet with a plant in the front-right corner.
export const QA_LAYOUT={pitch:2,perSide:10,modules:[-11.4,-5.7,0,5.7,11.4]};
{const id='sales-qa',r=room(id),{pitch,perSide,modules}=QA_LAYOUT,xs=Array.from({length:perSide},(_,i)=>(i-(perSide-1)/2)*pitch);
 for(const [m,dz] of modules.entries())deskModule(id,'qaDesk',xs,dz,{w:1.9,d:.85,h:1.5,offset:.52,seat:1.12},4,`r${m}`);
 rel(id,'cabinet',flush(r.w/2,.7),flush(-r.d/2,.3),1.4,.6,1.35,{rotation:0});rel(id,'planter',flush(r.w/2,1.4)-.45,flush(-r.d/2,.33),.66,.66,1.2);corner(id,'bin',-1,-1);
 rel(id,'bulletin',flush(-r.w/2,.04),0,.08,3.2,2.6,{rotation:Math.PI/2});rel(id,'whiteboard',flush(r.w/2,.07),0,.14,3,2.1,{rotation:-Math.PI/2});corner(id,'planter',1,1);corner(id,'planter',-1,1);}
// Department manager: the standard manager suite. This one opens north, so the shared layout is turned front to back:
// the desk faces the door, bookshelf on the back wall, aquarium along the left wall, plants and a bin in the corners.
{const id='sales-manager',r=room(id);applyDepartmentInterior('manager',r,store);
 for(const f of SALES_FURNITURE.filter(f=>f.room===id)){f.z=2*r.z-f.z;f.rotation=Math.PI-(f.rotation??0);}for(const s of SALES_SEATS.filter(s=>s.room===id)){s.z=2*r.z-s.z;s.rotation=Math.PI-s.rotation;}
 Object.assign(SALES_FURNITURE.find(f=>f.room===id&&f.kind==='aquarium')!,{x:r.x+flush(-r.w/2,.35),z:r.z+1.6,w:.7,d:2,rotation:0});
 corner(id,'planter',-1,1);corner(id,'planter',1,1);corner(id,'planter',-1,-1);corner(id,'bin',1,-1);}
// Amenities from the shared department standard, with plants and bins in their corners.
{const r=room('sales-meeting-small');applyDepartmentInterior('meeting',r,store);arrangeMeeting(r,SALES_FURNITURE);rel(r.id,'bin',4.9,-4.4,.6,.6,.8);rel(r.id,'planter',-4.9,-4.4,.65,.65,1.2);}
{const r=room('sales-pantry');applyDepartmentInterior('pantry',r,store);corner(r.id,'bin',1,-1);corner(r.id,'planter',-1,-1);}
{const r=room('sales-sleeping');applyDepartmentInterior('sleeping',r,store);corner(r.id,'bin',1,1);corner(r.id,'planter',-1,1);}
{const r=room('sales-auditorium');applyDepartmentInterior('auditorium',r,store);rel(r.id,'bin',9.4,6.4,.6,.6,.8);rel(r.id,'planter',9.4,-6.2,.65,.65,1.2);}
// Commons: the IT arrangement (its games are registered with the other activities in world.ts).
{const r=room('sales-common');applyDepartmentInterior('common',r,store);arrangeCommons(r,SALES_FURNITURE,SALES_SEATS,add(r.id));}
arrangeVeranda(add('sales-veranda'),(name,dx,dz,rotation)=>relSeat('sales-veranda',`terrace-${name}`,dx,dz,rotation));
arrangeLiftHall(SALES_HALL,(kind,dx,dz,w,d,h,extra={})=>{SALES_FURNITURE.push({id:`4:hallway-${kind}-${SALES_FURNITURE.length}`,kind,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>SALES_SEATS.push({id:`4:hallway-${name}`,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,rotation,kind:'shared',y:0}));
