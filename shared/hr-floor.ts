import type {Bed,Furniture,Seat} from './world.js';
import {HR_ROOMS,HR_HALL,SALES_HALL} from './hr-plan.js';
import {applyDepartmentInterior} from './department-interiors.js';
import {arrangeMeeting,arrangeVeranda,arrangeLiftHall} from './commons-layout.js';

// Administration & HR furniture, placed relative to each room (see hr-plan.ts). North-row rooms open south, so facing the
// back wall from the door the left wall is +x; south-row rooms open north, so their left wall is -x.
export const HR_FURNITURE:Furniture[]=[],HR_SEATS:Seat[]=[],HR_BEDS:Bed[]=[];
export const SALES_FURNITURE:Furniture[]=[],SALES_SEATS:Seat[]=[];
const room=(id:string)=>HR_ROOMS.find(r=>r.id===id)!;
/** Centre offset that puts a piece of the given half-size flush against a wall (walls are 0.18 m thick). */
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
const store={furniture:HR_FURNITURE,seats:HR_SEATS,beds:HR_BEDS};
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={}){const r=room(id);const f:Furniture={id:`${id}-${kind}-${HR_FURNITURE.length}`,kind,room:id,x:r.x+dx,z:r.z+dz,w,d,h,...extra};HR_FURNITURE.push(f);return f;}
function relSeat(id:string,name:string,dx:number,dz:number,rotation:number,kind:Seat['kind']='shared'){const r=room(id);HR_SEATS.push({id:`${id}-${name}`,room:id,x:r.x+dx,z:r.z+dz,rotation,kind,y:0});}
function relDesk(id:string,i:number,dx:number,dz:number,w:number,facing:number,monitors=1){rel(id,'cubicle',dx,dz,w,.85,1.5,{rotation:facing,monitors});relSeat(id,`desk-${i}`,dx,dz+(facing===0?-1.12:1.12),facing,'desk');}
/** A plant or bin tucked into a room corner: sx/sz pick the corner (+1/-1). */
function corner(id:string,kind:'planter'|'bin',sx:number,sz:number){const r=room(id),half=kind==='bin'?.3:.33;rel(id,kind,flush(sx*r.w/2,half),flush(sz*r.d/2,half),half*2,half*2,kind==='bin'?.8:1.2);}
const add=(id:string)=>(kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={})=>{rel(id,kind,dx,dz,w,d,h,extra);};

// HR Manager, VP RJ and VP Ding Dong: three identical suites in the department manager layout — executive desk facing
// the door, guest chairs, bookshelf on the back wall, the aquarium along the left wall, plants and a bin in the corners.
for(const id of ['hr-manager','hr-vp-rj','hr-vp-dingdong']){const r=room(id);applyDepartmentInterior('manager',r,store);
 Object.assign(HR_FURNITURE.find(f=>f.room===id&&f.kind==='aquarium')!,{x:r.x+flush(r.w/2,.35),z:r.z-1.6,w:.7,d:2});
 corner(id,'planter',1,-1);corner(id,'planter',-1,-1);corner(id,'planter',1,1);corner(id,'bin',-1,1);}
// HR Employees: the Social Media Posters room, mirrored front to back because it opens the other way — fourteen desks
// back to back, cabinet in the front-left corner facing the room, whiteboard on the back wall.
{const id='hr-employees',r=room(id);for(let row=0;row<2;row++)for(let i=0;i<7;i++)relDesk(id,row*7+i,(i-3)*1.9,-((row?.52:-.52)-.4),1.78,row?0:Math.PI);
 rel(id,'spine',0,.4,7*1.9,.12,1.45);rel(id,'cabinet',flush(r.w/2,.7),flush(r.d/2,.35),1.4,.7,1.4,{rotation:Math.PI});
 rel(id,'whiteboard',0,flush(-r.d/2,.07),3,.14,2.1,{rotation:0});corner(id,'bin',-1,1);corner(id,'planter',1,-1);corner(id,'planter',-1,-1);}
// Security: CCTV wall on the back wall facing two monitoring desks in the middle of the room; personnel lockers on the wall
// to your left as you walk in, then the control console; the armory (a locked rack of M16 rifles beside a steel weapons
// locker) on the right wall; a coffee station for the guards on the front wall beside the door.
{const id='hr-security',r=room(id);rel(id,'cctvWall',0,flush(r.d/2,.075),8,.15,2.8,{rotation:Math.PI});
 for(const dx of [-1.6,1.6])relDesk(id,dx<0?0:1,dx,.6,2,0,2);
 rel(id,'locker',flush(-r.w/2,.33),-2.9,.65,3.4,2.2,{count:5});rel(id,'controlPanel',flush(-r.w/2,.45),1.2,.9,2.6,1.2,{rotation:Math.PI/2});
 rel(id,'gunRack',flush(r.w/2,.3),.2,.6,2.8,2.1,{rotation:-Math.PI/2});rel(id,'weaponLocker',flush(r.w/2,.4),-2.6,.8,1.2,1.9,{rotation:-Math.PI/2});
 rel(id,'coffeeStation',3.1,flush(-r.d/2,.3),1.4,.6,.95,{rotation:0});rel(id,'bin',1.65,flush(-r.d/2,.3),.6,.6,.8);}
// Recruitment: the Quality Assurance room mirrored front to back (it opens the other way) — seven desks along the back wall,
// cabinet with a plant beside it in the front-right corner, bulletin board on the left wall and a whiteboard on the right.
{const id='hr-recruitment',r=room(id);for(let i=0;i<7;i++)relDesk(id,i,(i-3)*2,-(r.d/2-.7),1.85,Math.PI);
 rel(id,'cabinet',flush(-r.w/2,.7),flush(r.d/2,.3),1.4,.6,1.35,{rotation:Math.PI});rel(id,'planter',-(flush(r.w/2,1.4)-.45),flush(r.d/2,.33),.66,.66,1.2);
 corner(id,'bin',1,1);rel(id,'bulletin',flush(r.w/2,.04),.3,.08,2.6,2.6,{rotation:-Math.PI/2});rel(id,'whiteboard',flush(-r.w/2,.07),.3,.14,2.6,2.1,{rotation:Math.PI/2});}
// Custodians (opens north, so the back wall is +z and the left wall -x): key board on the back wall over the storage bins,
// cleaning-supply shelving on the left wall, the janitor's cart by the right wall, and a small rest corner (armchair, side
// table, plant) in the front-right corner.
{const id='hr-custodians',r=room(id);rel(id,'keyBoard',-.9,flush(r.d/2,.04),1.8,.08,2,{rotation:Math.PI});rel(id,'storageBins',-.9,flush(r.d/2,.35),2.4,.7,1.1,{rotation:Math.PI});
 for(const dz of [3.1,.9])rel(id,'cleaningShelf',flush(-r.w/2,.3),dz,.6,2.1,2.1,{rotation:Math.PI/2});
 rel(id,'janitorCart',flush(r.w/2,.4),2.6,.8,1.2,1.1,{rotation:-Math.PI/2});
 rel(id,'armchair',flush(r.w/2,.45),flush(-r.d/2,.45),.9,.9,1,{rotation:-Math.PI/4});relSeat(id,'rest-chair',flush(r.w/2,.45),flush(-r.d/2,.45),-Math.PI/4);rel(id,'roundTable',flush(r.w/2,.3),-3.2,.6,.6,.55);
 corner(id,'planter',-1,-1);rel(id,'bin',1.2,flush(r.d/2,.3),.6,.6,.8);}
// Amenities from the shared department standard, plus plants and bins in their corners.
{const r=room('hr-pantry');applyDepartmentInterior('pantry',r,store);corner('hr-pantry','bin',1,-1);corner('hr-pantry','planter',-1,-1);}
{const r=room('hr-sleeping');applyDepartmentInterior('sleeping',r,store);corner('hr-sleeping','bin',1,1);corner('hr-sleeping','planter',-1,1);}
{const r=room('hr-meeting-small');applyDepartmentInterior('meeting',r,store);arrangeMeeting(r,HR_FURNITURE);rel('hr-meeting-small','bin',4.9,4.4,.6,.6,.8);rel('hr-meeting-small','planter',-4.9,4.4,.65,.65,1.2);}
{const r=room('hr-auditorium');applyDepartmentInterior('auditorium',r,store);rel('hr-auditorium','bin',9.4,6.4,.6,.6,.8);rel('hr-auditorium','planter',9.4,-6.2,.65,.65,1.2);}
arrangeVeranda(add('hr-veranda'),(name,dx,dz,rotation)=>relSeat('hr-veranda',`terrace-${name}`,dx,dz,rotation));
// Lift hall extras on this floor: a small receiving area in the corner to the left of the lift (two sofas, a round coffee
// table and two armchairs), and a second bank of lockers on the right against the security room wall.
{const hall=HR_HALL,east=hall.x+hall.w/2,north=hall.z-hall.d/2,put=(kind:string,x:number,z:number,w:number,d:number,h:number,extra:Partial<Furniture>={})=>{HR_FURNITURE.push({id:`2:hallway-${kind}-${HR_FURNITURE.length}`,kind,room:'2:hallway',x,z,w,d,h,...extra});},
  sit=(name:string,x:number,z:number,rotation:number)=>HR_SEATS.push({id:`2:hallway-${name}`,room:'2:hallway',x,z,rotation,kind:'shared',y:0});
 // The two sofas meet in an L in the corner, so there is no gap behind them.
 put('sofa',east-2.5,north+.54,3,.9,1.1,{rotation:0});for(const dx of [-.7,.7])sit(`reception-sofa-n${dx}`,east-2.5+dx,north+.54,0);
 put('sofa',east-.54,north+1.2,.9,2.2,1.1,{rotation:-Math.PI/2});for(const dz of [-.5,.6])sit(`reception-sofa-e${dz}`,east-.54,north+1.2+dz,-Math.PI/2);
 put('roundTable',east-2.4,north+2.4,.9,.9,.45);
 for(const [x,z,rotation] of [[east-4.2,north+2.4,Math.PI/2],[east-2.4,north+4.2,Math.PI]] as const){put('armchair',x,z,.85,.85,1,{rotation});sit(`reception-armchair-${x.toFixed(1)}`,x,z,rotation);}
 put('locker',east-.42,5.25,.65,5.5,2.2,{count:16,rotation:-Math.PI/2});}
// Lift halls: the same as on the IT and Social Media floors.
arrangeLiftHall(HR_HALL,(kind,dx,dz,w,d,h,extra={})=>{HR_FURNITURE.push({id:`2:hallway-${kind}-${HR_FURNITURE.length}`,kind,room:'2:hallway',x:HR_HALL.x+dx,z:HR_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>HR_SEATS.push({id:`2:hallway-${name}`,room:'2:hallway',x:HR_HALL.x+dx,z:HR_HALL.z+dz,rotation,kind:'shared',y:0}));
arrangeLiftHall(SALES_HALL,(kind,dx,dz,w,d,h,extra={})=>{SALES_FURNITURE.push({id:`4:hallway-${kind}-${SALES_FURNITURE.length}`,kind,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>SALES_SEATS.push({id:`4:hallway-${name}`,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,rotation,kind:'shared',y:0}));
