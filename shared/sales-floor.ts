import type {Bed,Furniture,Seat} from './world.js';
import {SALES_ROOMS,SALES_HALL,COMMONS_SECTIONS,commonsSection} from './sales-plan.js';
import {applyDepartmentInterior} from './department-interiors.js';
import {arrangeCommons,arrangeMeeting,arrangeLiftHall} from './commons-layout.js';

// Chatting & Sales furniture, placed relative to each room (see sales-plan.ts). South-side rooms open north, so their back
// wall is +z and, facing it from the door, their left wall is -x. North-side rooms open south: back wall -z, left wall +x.
export const SALES_FURNITURE:Furniture[]=[],SALES_SEATS:Seat[]=[],SALES_BEDS:Bed[]=[];
const room=(id:string)=>SALES_ROOMS.find(r=>r.id===id)!;
/** Centre offset that puts a piece of the given half-size flush against a wall (walls are 0.18 m thick). */
const flush=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
const store={furniture:SALES_FURNITURE,seats:SALES_SEATS,beds:SALES_BEDS};
function rel(id:string,kind:string,dx:number,dz:number,w:number,d:number,h:number,extra:Partial<Furniture>={}){const r=room(id);const f:Furniture={id:`${id}-${kind}-${SALES_FURNITURE.length}`,kind,room:id,x:r.x+dx,z:r.z+dz,w,d,h,...extra};SALES_FURNITURE.push(f);return f;}
function relSeat(id:string,name:string,dx:number,dz:number,rotation:number,kind:Seat['kind']='shared',y=0){const r=room(id);SALES_SEATS.push({id:`${id}-${name}`,room:id,x:r.x+dx,z:r.z+dz,rotation,kind,y});}
function corner(id:string,kind:'planter'|'bin',sx:number,sz:number){const r=room(id),half=kind==='bin'?.3:.33;rel(id,kind,flush(sx*r.w/2,half),flush(sz*r.d/2,half),half*2,half*2,kind==='bin'?.8:1.2);}
const planter=(id:string,dx:number,dz:number)=>rel(id,'planter',dx,dz,.66,.66,1.2);

/**
 * One row of desks running north-south: 10 desks either side of a shared partition at `mx`, back to back. Desks on the
 * west line face east (rotation π/2) with the agent seated on the west side; the east line is the mirror image. Desk
 * footprints are world-axis, so a desk `long` metres along the row is `depth` wide in x.
 */
function deskRow(id:string,kind:string,label:string,mx:number,zs:number[],desk:{long:number;depth:number;h:number;offset:number;seat:number},monitors:number){
 for(const [side,rotation] of [[-1,Math.PI/2],[1,-Math.PI/2]] as const)for(const [k,z] of zs.entries()){
  rel(id,kind,mx+side*desk.offset,z,desk.depth,desk.long,desk.h,{rotation,monitors});
  relSeat(id,`${label}-${side<0?'w':'e'}-${k}`,mx+side*(desk.offset+desk.seat),z,rotation,'desk');}
}

// Production Floor: rows run away from the three entrances (north-south). Two bands of 13 rows, one behind the other with
// a 3 m cross aisle; every row is 10 + 10 dual-monitor call desks back to back (520 in all). At the far (north) end of
// each row the team lead's high desk joins the row, with a bar stool behind it so the lead sits raised and looks straight
// down the row. A 4 m aisle along the entrance wall keeps the doorways clear.
export const PRODUCTION={desk:{long:2,depth:.8,h:1.5,offset:.43,seat:1},pitch:2.05,perSide:10,rowPitch:4.9,rows:13,bands:[22.9,-2.6],stoolY:.32};
{const id='sales-production',r=room(id),{desk,pitch,perSide,rowPitch,rows,bands}=PRODUCTION;
 for(const [b,south] of bands.entries())for(let i=0;i<rows;i++){const mx=(i-(rows-1)/2)*rowPitch,zs=Array.from({length:perSide},(_,k)=>south-pitch/2-k*pitch),north=south-perSide*pitch;
  deskRow(id,'callDesk',`b${b}-r${i}`,mx,zs,desk,2);
  rel(id,'tlDesk',mx,north-.45,2.2,.8,1.25,{rotation:0,monitors:2});relSeat(id,`tl-b${b}-r${i}`,mx,north-1.45,0,'desk',PRODUCTION.stoolY);}
 for(const sx of[-1,1])for(const sz of[-1,1])corner(id,'planter',sx,sz);
 // Bins beside the front entrances; plants along the side walls, clear of the side entrances.
 for(const dx of[-25,-19,-3,3,19,25])rel(id,'bin',dx,flush(r.d/2,.3),.6,.6,.8);for(const sx of[-1,1])for(const dz of[-12,12])planter(id,flush(sx*r.w/2,.33),dz);}

// QA: rows run away from the door, five rows of 10 + 10 four-monitor desks (100). A 5 m clear zone inside the door before
// the first desks. Bulletin board on the left wall and whiteboard on the right as on the Social Media floor, cabinet with a
// plant in the front-right corner, bookshelves and filing cabinets along the back wall, plants along both side walls.
export const QA_LAYOUT={desk:{long:2,depth:.85,h:1.5,offset:.52,seat:1.12},pitch:2.05,perSide:10,rowPitch:5.2,rows:5,clear:5};
{const id='sales-qa',r=room(id),{desk,pitch,perSide,rowPitch,rows,clear}=QA_LAYOUT,first=-r.d/2+.09+clear+pitch/2,zs=Array.from({length:perSide},(_,k)=>first+k*pitch);
 for(let i=0;i<rows;i++)deskRow(id,'qaDesk',`r${i}`,(i-(rows-1)/2)*rowPitch,zs,desk,4);
 rel(id,'cabinet',flush(r.w/2,.7),flush(-r.d/2,.3),1.4,.6,1.35,{rotation:0});rel(id,'planter',flush(r.w/2,1.4)-.45,flush(-r.d/2,.33),.66,.66,1.2);corner(id,'bin',-1,-1);
 rel(id,'bulletin',flush(-r.w/2,.04),-6,.08,3.2,2.6,{rotation:Math.PI/2});rel(id,'whiteboard',flush(r.w/2,.07),-6,.14,3,2.1,{rotation:-Math.PI/2});
 for(const dx of[-7.5,7.5])rel(id,'bookshelf',dx,flush(r.d/2,.28),3.2,.55,2.4,{rotation:Math.PI});
 for(const dx of[-11.2,-2.6,2.6,11.2])rel(id,'cabinet',dx,flush(r.d/2,.3),1.4,.6,1.35,{rotation:Math.PI});
 corner(id,'planter',-1,1);corner(id,'planter',1,1);for(const sx of[-1,1])for(const dz of[-1,4.5,10])planter(id,flush(sx*r.w/2,.33),dz);
 for(const dx of[-2.1,2.1])planter(id,dx,flush(-r.d/2,.33));}

// Department manager: the standard manager suite. This one opens north, so the shared layout is turned front to back:
// the desk faces the door, bookshelf on the back wall, aquarium along the left wall, plants and a bin in the corners.
{const id='sales-manager',r=room(id);applyDepartmentInterior('manager',r,store);
 for(const f of SALES_FURNITURE.filter(f=>f.room===id)){f.z=2*r.z-f.z;f.rotation=Math.PI-(f.rotation??0);}for(const s of SALES_SEATS.filter(s=>s.room===id)){s.z=2*r.z-s.z;s.rotation=Math.PI-s.rotation;}
 Object.assign(SALES_FURNITURE.find(f=>f.room===id&&f.kind==='aquarium')!,{x:r.x+flush(-r.w/2,.35),z:r.z+1.6,w:.7,d:2,rotation:0});
 corner(id,'planter',-1,1);corner(id,'planter',1,1);corner(id,'planter',-1,-1);corner(id,'bin',1,-1);}

// Small meeting room (opens south): the standard room with a longer table for twelve — five chairs a side and one at each
// end — projection screen on the back wall, cabinet in the back corner.
{const id='sales-meeting-small',r=room(id);applyDepartmentInterior('meeting',r,store);arrangeMeeting(r,SALES_FURNITURE);
 Object.assign(SALES_FURNITURE.find(f=>f.room===id&&f.kind==='meetingTable')!,{w:7.6});
 const keep=SALES_SEATS.filter(s=>s.room!==id);SALES_SEATS.splice(0,SALES_SEATS.length,...keep);
 for(let i=0;i<5;i++){relSeat(id,`conference-${i}`,(i-2)*1.6,-1.9,0,'meeting');relSeat(id,`conference-${i+5}`,(i-2)*1.6,1.9,Math.PI,'meeting');}
 relSeat(id,'conference-10',-4.6,0,Math.PI/2,'meeting');relSeat(id,'conference-11',4.6,0,-Math.PI/2,'meeting');
 corner(id,'bin',1,-1);corner(id,'planter',-1,1);corner(id,'planter',1,1);}

// Pantry, five times the standard: thirty canteen tables (120 seats) in six columns of five, with a clear zone inside the
// door. Kitchen counters (sink, microwave, air fryer) run along the back wall and both side walls, five in all, with five
// fridges, three water dispensers and the staff lockers by the front wall; gaps between them leave room for an entrance
// in the middle of each wall.
{const id='sales-pantry',r=room(id);
 for(let row=0;row<5;row++)for(let col=0;col<6;col++){const x=(col-2.5)*3.5,z=-6.2+row*3.6;rel(id,'canteen',x,z,2.1,1,.85);
  for(let side=0;side<2;side++)for(let i=0;i<2;i++)relSeat(id,`table-${row}-${col}-${side}-${i}`,x+(i?.6:-.6),z+(side?1.05:-1.05),side?Math.PI:0);}
 // Counters face into the room: the back pair turned to face north, the side ones toward the middle.
 for(const dx of[-6,6])rel(id,'counter',dx,flush(r.d/2,.55),8.8,1.1,1,{rotation:Math.PI});
 for(const dz of[-6.5,6])rel(id,'counter',flush(r.w/2,.55),dz,1.1,8.8,1,{rotation:-Math.PI/2});
 rel(id,'counter',flush(-r.w/2,.55),1.2,1.1,8.8,1,{rotation:Math.PI/2});
 for(const sx of[-1,1])for(const dx of[0,1.1])rel(id,'fridge',sx*(flush(r.w/2,.5)-dx),flush(r.d/2,.5),1,1,2,{rotation:Math.PI});
 rel(id,'fridge',10.4,flush(-r.d/2,.5),1,1,2);
 rel(id,'water',-4,flush(-r.d/2,.35),.65,.7,1.3);rel(id,'water',flush(-r.w/2,.33),7,.65,.7,1.3);rel(id,'water',flush(-r.w/2,.33),-4.3,.65,.7,1.3);
 rel(id,'locker',flush(-r.w/2,.33),flush(-r.d/2,3.6),.65,7.2,2.2,{count:20});
 corner(id,'bin',1,-1);rel(id,'planter',flush(-r.w/2,.33)+.9,flush(-r.d/2,.33),.66,.66,1.2);for(const dx of[-2.1,2.1])planter(id,dx,flush(-r.d/2,.33));}

// Sleeping quarters, five times the standard: 100 beds with privacy panels in four blocks of 5 x 5, split by a central
// aisle from the door and a cross aisle, so the room is square rather than one long dormitory.
{const id='sales-sleeping',r=room(id);let n=0;
 const xs=[-13.4,-10.6,-7.8,-5,-2.2,2.2,5,7.8,10.6,13.4],zs=[-13.3,-10.3,-7.3,-4.3,-1.3,3.35,6.35,9.35,12.35,15.35];
 for(const z of zs)for(const x of xs){const bed=rel(id,'bed',x,z,1.2,2.15,.6);bed.id=`${id}-bed-${n++}`;
  SALES_BEDS.push({id:bed.id,room:id,x:bed.x,z:bed.z+.78,y:.75,rotation:0,exit:{x:bed.x-.96,z:bed.z}});rel(id,'bedPanel',x+.7,z,.1,2.25,1.25);}
 corner(id,'bin',1,-1);corner(id,'planter',-1,-1);}

// Auditorium, five times the standard: the shared auditorium at this size gives a 26 m stage and ten rows in three
// blocks; plants and a bin in the front corners beside the stage.
{const id='sales-auditorium',r=room(id);applyDepartmentInterior('auditorium',r,store);rel(id,'planter',flush(-r.w/2,.33),flush(-r.d/2,.33)+3.2,.66,.66,1.2);corner(id,'bin',1,-1);}

// The Commons: three sections side by side, each a copy of the IT Commons (TV lounge, two pool tables, bowling lane, darts,
// chess, Connect Four). The bookshelf moves from the open west side onto the back wall near the dart board, so nothing
// blocks the view across the room. Plants mark the 3 m gaps between sections.
for(const s of COMMONS_SECTIONS){const sec={...commonsSection(s),id:`sales-common-${s.id}`},part={furniture:[] as Furniture[],seats:[] as Seat[],beds:[] as Bed[]};
 applyDepartmentInterior('common',sec,part);
 arrangeCommons(sec,part.furniture,part.seats,(kind,dx,dz,w,d,h,extra={})=>{part.furniture.push({id:`${sec.id}-${kind}-x${part.furniture.length}`,kind,room:sec.id,x:sec.x+dx,z:sec.z+dz,w,d,h,...extra});});
 Object.assign(part.furniture.find(f=>f.kind==='bookshelf')!,{x:sec.x+9.6,z:sec.z+flush(-sec.d/2,.3),w:2.4,d:.6,h:2.2,rotation:0});
 for(const f of part.furniture)f.room='sales-common';for(const seat of part.seats)seat.room='sales-common';SALES_FURNITURE.push(...part.furniture);SALES_SEATS.push(...part.seats);}
for(const dx of[-16.5,16.5])for(const dz of[-8.3,2.5])planter('sales-common',dx,dz);

// Veranda, three times the standard: a grid of 24 tables (round four-seaters and two-seat tables, alternating) with the
// doorway kept clear, ashtray bins by the door, plants in the corners and along the guardrail.
{const id='sales-veranda',r=room(id);
 for(const [j,dz] of[-8.4,-3.6,1.2,6,10.8].entries())for(const [i,dx] of[-13.6,-6.8,0,6.8,13.6].entries()){if(j===0&&i===2)continue;
  if((i+j)%2===0){rel(id,'roundTable',dx,dz,1.5,1.5,.75);for(let k=0;k<4;k++){const a=k*Math.PI/2;relSeat(id,`terrace-round-${i}-${j}-${k}`,dx+Math.sin(a)*1.25,dz+Math.cos(a)*1.25,a+Math.PI);}}
  else{rel(id,'outdoorTable',dx,dz,1.2,1.2,.75);relSeat(id,`terrace-${i}-${j}-1`,dx-1.2,dz,Math.PI/2);relSeat(id,`terrace-${i}-${j}-2`,dx+1.2,dz,-Math.PI/2);}}
 rel(id,'ashtrayBin',-3,flush(-r.d/2,.3),.6,.6,1);rel(id,'bin',3,flush(-r.d/2,.3),.6,.6,.8);
 for(const sx of[-1,1])for(const sz of[-1,1])corner(id,'planter',sx,sz);for(const dx of[-10.2,-3.4,3.4,10.2])planter(id,dx,flush(r.d/2,.33));for(const dz of[-6,6])planter(id,flush(r.w/2,.33),dz);}

// Lift hall: the standard one.
arrangeLiftHall(SALES_HALL,(kind,dx,dz,w,d,h,extra={})=>{SALES_FURNITURE.push({id:`4:hallway-${kind}-${SALES_FURNITURE.length}`,kind,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,w,d,h,...extra});},(name,dx,dz,rotation)=>SALES_SEATS.push({id:`4:hallway-${name}`,room:'4:hallway',x:SALES_HALL.x+dx,z:SALES_HALL.z+dz,rotation,kind:'shared',y:0}));

// Locker room: the hall's lockers carry straight on south, a full wall of lockers down both sides with benches in front and
// a line of benches down the middle, like a team changing room. Tactics board on the end wall.
{const id='sales-lockers',r=room(id),north=r.z-r.d/2,south=r.z+r.d/2,west=r.x-r.w/2,east=r.x+r.w/2;
 const put=(kind:string,x:number,z:number,w:number,d:number,h:number,extra:Partial<Furniture>={})=>{SALES_FURNITURE.push({id:`${id}-${kind}-${SALES_FURNITURE.length}`,kind,room:id,x,z,w,d,h,...extra});},
  sit=(name:string,x:number,z:number,rotation:number)=>SALES_SEATS.push({id:`${id}-${name}`,room:id,x,z,rotation,kind:'shared',y:0});
 // West wall: from the end of the hall's lockers to the far wall. East wall: along the QA wall from the corridor corner.
 const end=south-.3;put('locker',west+.4,(north-.35+end)/2,.65,end-(north-.35),2.2,{count:30});put('locker',east-.42,(2.4+end)/2,.65,end-2.4,2.2,{count:40,rotation:-Math.PI/2});
 for(const [i,z] of[10.6,13.8,17,20.2,23.4,26.6].entries())for(const [side,x,rotation] of[['w',west+1.35,Math.PI/2],['e',east-1.35,-Math.PI/2]] as const){put('lockerBench',x,z,1,2.5,.5);for(const dz of[-.6,.6])sit(`bench-${side}-${i}-${dz}`,x,z+dz,rotation);}
 for(const [i,z] of[12.2,16.2,20.2,24.2].entries()){put('lockerBench',r.x,z,1,2.5,.5);for(const dz of[-.6,.6]){sit(`bench-c${i}-w${dz}`,r.x-.25,z+dz,-Math.PI/2);sit(`bench-c${i}-e${dz}`,r.x+.25,z+dz,Math.PI/2);}}
 put('whiteboard',r.x,flush(r.d/2,.07)+r.z,3,.14,2.1,{rotation:Math.PI});put('bin',east-1.4,south-.4,.6,.6,.8);}
