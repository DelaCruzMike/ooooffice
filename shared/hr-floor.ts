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
// Security: CCTV wall on the back wall facing two monitoring desks, the control panel on the left wall, the armory (a
// locked rack of M16 rifles beside a steel weapons locker) on the right wall, personnel lockers behind the control panel.
{const id='hr-security',r=room(id);rel(id,'cctvWall',0,flush(r.d/2,.075),8,.15,2.8,{rotation:Math.PI});
 for(const dx of [-1.6,1.6])relDesk(id,dx<0?0:1,dx,2.2,2,0,2);
 rel(id,'controlPanel',flush(-r.w/2,.45),-1.6,.9,2.6,1.2,{rotation:Math.PI/2});rel(id,'locker',flush(-r.w/2,.33),2.6,.65,3.4,2.2,{count:5});
 rel(id,'gunRack',flush(r.w/2,.3),.2,.6,2.8,2.1,{rotation:-Math.PI/2});rel(id,'weaponLocker',flush(r.w/2,.4),-2.6,.8,1.2,1.9,{rotation:-Math.PI/2});
 corner(id,'bin',1,-1);}
// Amenities from the shared department standard, plus plants and bins in their corners.
{const r=room('hr-pantry');applyDepartmentInterior('pantry',r,store);corner('hr-pantry','bin',1,-1);corner('hr-pantry','planter',-1,-1);}
{const r=room('hr-sleeping');applyDepartmentInterior('sleeping',r,store);corner('hr-sleeping','bin',1,1);corner('hr-sleeping','planter',-1,1);}
{const r=room('hr-meeting-small');applyDepartmentInterior('meeting',r,store);arrangeMeeting(r,HR_FURNITURE);rel('hr-meeting-small','bin',4.9,4.4,.6,.6,.8);rel('hr-meeting-small','planter',-4.9,4.4,.65,.65,1.2);}
{const r=room('hr-auditorium');applyDepartmentInterior('auditorium',r,store);rel('hr-auditorium','bin',9.4,6.4,.6,.6,.8);rel('hr-auditorium','planter',9.4,-6.2,.65,.65,1.2);}
arrangeVeranda(add('hr-veranda'),(name,dx,dz,rotation)=>relSeat('hr-veranda',`terrace-${name}`,dx,dz,rotation));
// Lift halls: the same as on the IT and Social Media floors.
arrangeLiftHall(HR_HALL,(kind,dx,dz,w,d,h,extra={})=>{HR_FURNITURE.push({id:`2:hallway-${kind}-${HR_FURNITURE.length}`,kind,room:'2:hallway',x:HR_HALL.x+dx,z:HR_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>HR_SEATS.push({id:`2:hallway-${name}`,room:'2:hallway',x:HR_HALL.x+dx,z:HR_HALL.z+dz,rotation,kind:'shared',y:0}));
arrangeLiftHall(SALES_HALL,(kind,dx,dz,w,d,h,extra={})=>{SALES_FURNITURE.push({id:`4:hallway-${kind}-${SALES_FURNITURE.length}`,kind,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>SALES_SEATS.push({id:`4:hallway-${name}`,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,rotation,kind:'shared',y:0}));
