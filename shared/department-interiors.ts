import type {Activity, Bed, Furniture, OfficeRoom, Seat} from './world.js';

/** Social Media's amenity interiors are shared; floor plans remain floor-specific. */
export const DEPARTMENT_INTERIOR_FORMATS = {
  common: {sourceRoom:'lounge', minWidth:30, minDepth:18, kinds:['tv','console','sofa','table','billiards','bowling','chess','connect4','bookshelf','dartboard']},
  pantry: {sourceRoom:'pantry', minWidth:14, minDepth:16, kinds:['canteen','counter','fridge','water','locker']},
  sleeping: {sourceRoom:'sleeping', minWidth:12, minDepth:17, kinds:['bed','bedPanel','lamp','table']},
  manager: {sourceRoom:'operations', minWidth:9, minDepth:10, kinds:['executive','bookshelf','aquarium']},
  meeting: {sourceRoom:'meeting-small', minWidth:11, minDepth:10, kinds:['meetingTable','screen','whiteboard','cabinet']},
  auditorium: {sourceRoom:'meeting', minWidth:20, minDepth:14, kinds:['stage','screen']},
} as const;
export type DepartmentInteriorFormat = keyof typeof DEPARTMENT_INTERIOR_FORMATS;
/** A pantry smaller than the standard uses the compact arrangement: the same six tables in three columns of two. */
export const COMPACT_PANTRY={minWidth:12.5,minDepth:10};
export type DepartmentInterior = {furniture:Furniture[]; seats:Seat[]; beds:Bed[]; activities:Activity[]};
export type DepartmentInteriorStore = Pick<DepartmentInterior,'furniture'|'seats'|'beds'> & {activities?:Activity[]};

/**
 * Auditorium seating, relative to the room centre (stage at the -z end). Raised rows step up toward the back; the last row's
 * tier runs to the back wall and every tier runs wall to wall, so there is no gap beside or behind the seating to drop
 * into. Aisles are smooth ramps.
 */
export type AuditoriumSpec={stage:{dz:number;w:number;d:number;h:number};screen:{dz:number;w:number};firstRow:number;rows:number;pitch:number;rise:number;aisles:number[];aisleWidth:number;seats:number[]};
export function auditoriumSpec(room:{w:number;d:number}):AuditoriumSpec{
  // The standard 20 x 14 room: five rows of ten either side of one central aisle.
  if(room.w<30)return {stage:{dz:-5.4,w:12,d:1.4,h:.25},screen:{dz:-6.65,w:8},firstRow:-2.8,rows:5,pitch:1.8,rise:.25,aisles:[0],aisleWidth:2,seats:[-7.2,-5.9,-4.6,-3.3,-2,2,3.3,4.6,5.9,7.2]};
  // Large rooms: a wide stage, a clear front floor, then rows in three blocks split by two aisles. Gentler steps keep the
  // back row under the ceiling.
  const front=-room.d/2,aisles=[-room.w/6,room.w/6],aisleWidth=2.2,firstRow=front+8.8,rows=Math.floor((room.d/2-1.3-firstRow)/1.8)+1;
  const edges=[-room.w/2+.09,...aisles.flatMap(a=>[a-aisleWidth/2,a+aisleWidth/2]),room.w/2-.09],seats:number[]=[];
  for(let i=0;i<edges.length;i+=2){const a=edges[i]+.75,b=edges[i+1]-.75,n=Math.floor((b-a)/1.3)+1,start=(a+b)/2-(n-1)*1.3/2;for(let k=0;k<n;k++)seats.push(start+k*1.3);}
  return {stage:{dz:front+2.14,w:Math.min(26,room.w*.5),d:3.5,h:.25},screen:{dz:front+.25,w:Math.min(16,room.w*.32)},firstRow,rows,pitch:1.8,rise:.15,aisles,aisleWidth,seats};
}
/** Floor height at a point inside an auditorium, relative to the room centre. */
export function auditoriumHeight(a:AuditoriumSpec,dx:number,dz:number){
  if(Math.abs(dx)<=a.stage.w/2&&Math.abs(dz-a.stage.dz)<=a.stage.d/2)return a.stage.h;
  const start=a.firstRow-a.pitch/2,top=(a.rows-1)*a.rise;if(dz<start)return 0;
  if(a.aisles.some(x=>Math.abs(dx-x)<a.aisleWidth/2))return Math.max(0,Math.min(top,(dz-a.firstRow)/a.pitch*a.rise));
  return Math.min(a.rows-1,Math.floor((dz-start)/a.pitch))*a.rise;
}

/** Build relative to a room, never a floor's global coordinates. Personal objects are added separately. */
export function createDepartmentInterior(format:DepartmentInteriorFormat, room:OfficeRoom):DepartmentInterior {
  const spec=DEPARTMENT_INTERIOR_FORMATS[format];
  const compact=format==='pantry'&&(room.w<spec.minWidth||room.d<spec.minDepth);
  const min=compact?COMPACT_PANTRY:spec;
  if(room.w<min.minWidth||room.d<min.minDepth)throw new Error(`${room.id}: ${format} needs at least ${min.minWidth} × ${min.minDepth} metres`);
  const result:DepartmentInterior={furniture:[],seats:[],beds:[],activities:[]};
  const counts:Record<string,number>={};
  const furniture=(kind:string,x:number,z:number,w:number,d:number,h:number,extra:Partial<Furniture>={})=>{
    const id=`${room.id}-${kind}-${counts[kind]??0}`;counts[kind]=(counts[kind]??0)+1;
    const item={id,room:room.id,kind,x:room.x+x,z:room.z+z,w,d,h,...extra};result.furniture.push(item);return item;
  };
  const seat=(name:string,x:number,z:number,rotation:number,kind:Seat['kind']='shared',y=0)=>result.seats.push({id:`${room.id}-${name}`,room:room.id,x:room.x+x,z:room.z+z,rotation,kind,y});
  if(format==='manager'){
    furniture('executive',0,.2,3,1.3,1,{monitors:1,rotation:0});seat('desk',0,-1.25,0,'desk');
    seat('guest-1',-.95,2,Math.PI-.15);seat('guest-2',.95,2,Math.PI+.15);
    furniture('aquarium',2.6,-2.8,2,.7,1.6);
    furniture('bookshelf',.3,-room.d/2+.45,Math.min(6,room.w-5.5),.55,2.6);
  }else if(format==='pantry'&&compact){
    // Counter along the back wall between the water dispenser and fridge, lockers on the left wall, three columns of two tables.
    const back=room.side==='north'?1:-1,wall=(edge:number,half:number)=>Math.sign(edge)*(Math.abs(edge)-.09-half);
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){
      const x=-2.4+col*3.5,z=back*(1-row*3.6);furniture('canteen',x,z,2.1,1,.85);
      for(let side=0;side<2;side++)for(let i=0;i<2;i++)seat(`table-${row}-${col}-${side}-${i}`,x+(i?.6:-.6),z+(side?1.05:-1.05),side?Math.PI:0);
    }
    furniture('counter',.1,back*wall(room.d/2,.55),8.8,1.1,1);furniture('fridge',wall(room.w/2,.5),back*wall(room.d/2,.5),1,1,2);
    furniture('water',wall(-room.w/2,.33),back*wall(room.d/2,.35),.65,.7,1.3);furniture('locker',wall(-room.w/2,.33),0,.65,7,2.2,{count:20});
  }else if(format==='pantry'){
    for(let row=0;row<3;row++)for(let col=0;col<2;col++){
      const x=-3.3+col*6.3,z=-3.5+row*3.7;furniture('canteen',x,z,2.1,1,.85);
      for(let side=0;side<2;side++)for(let i=0;i<2;i++)seat(`table-${row}-${col}-${side}-${i}`,x+(i?.6:-.6),z+(side?1.05:-1.05),side?Math.PI:0);
    }
    furniture('counter',.5,-7.1,8.8,1.1,1);furniture('fridge',-5.7,-6.9,1,1,2);furniture('water',6,-6.9,.65,.7,1.3);
    furniture('locker',-room.w/2+.6,1.2,.65,7,2.2,{count:20});
  }else if(format==='sleeping'){
    // Four columns with individual privacy panels, five rows and clear bed exits.
    const pitchX=2.8,pitchZ=3;
    for(let row=0;row<5;row++)for(let col=0;col<4;col++){
      const x=(col-1.5)*pitchX,z=(row-2)*pitchZ,bed=furniture('bed',x,z,1.2,2.15,.6);
      result.beds.push({id:bed.id,room:room.id,x:bed.x,z:bed.z+.78,y:.75,rotation:0,exit:{x:bed.x-.96,z:bed.z}});
      furniture('bedPanel',x+.7,z,.1,2.25,1.25);
    }
  }else if(format==='meeting'){
    furniture('meetingTable',0,0,5.2,2.1,.85);
    for(let i=0;i<3;i++){seat(`conference-${i}`,-2+i*2,-1.9,0,'meeting');seat(`conference-${i+3}`,-2+i*2,1.9,Math.PI,'meeting');}
    seat('conference-6',-3.6,0,Math.PI/2,'meeting');seat('conference-7',3.6,0,-Math.PI/2,'meeting');
    // Keep the screen and storage away from the doorway on either front-facing plan.
    const end=room.side==='north'?1:-1;
    furniture('screen',0,end*(room.d/2-.25),4,.15,2.4,{rotation:end>0?Math.PI:0});
    furniture('whiteboard',room.w/2-.3,end,.14,2.7,2.1);
    furniture('cabinet',-room.w/2+.6,end*(room.d/2-1.4),.7,1.5,1);
  }else if(format==='auditorium'){
    const a=auditoriumSpec(room);
    for(let row=0;row<a.rows;row++)for(const [col,x] of a.seats.entries())seat(`audience-${row*a.seats.length+col}`,x,a.firstRow+row*a.pitch,Math.PI,'meeting',row*a.rise);
    furniture('stage',0,a.stage.dz,a.stage.w,a.stage.d,a.stage.h,{solid:false});furniture('screen',0,a.screen.dz,a.screen.w,.15,2.6);
  }else{
    furniture('tv',-10,-8.55,6,.2,2.5);furniture('console',-10,-7.8,3.5,.65,.65);
    for(const [index,[x,z,w,d,rotation]] of [[-10,-4.4,5,1.2,Math.PI],[-14,-1,1.2,4,Math.PI/2],[-6,-1,1.2,4,-Math.PI/2]].entries()){
      furniture('sofa',x,z,w,d,1.1,{rotation});for(let i=0;i<3;i++)seat(`sofa-${index}-${i}`,x+(w>d?(i-1)*1.3:0),z+(d>w?(i-1)*1.1:0),rotation);
    }
    furniture('table',-10,-1.3,2.6,1.4,.5);furniture('billiards',0,-4.6,4,2.15,.95);furniture('bowling',10.9,2.5,2.7,10,.15);
    furniture('chess',-8,4.5,1.5,1.5,.85);seat('chess-white',-9.3,4.5,Math.PI/2);seat('chess-black',-6.7,4.5,-Math.PI/2);
    furniture('connect4',-2.4,3,1.9,1.2,.9);seat('connect4-1',-2.4,1.8,0);seat('connect4-2',-2.4,4.2,Math.PI);
    furniture('bookshelf',-14.5,6.5,.65,2,2);furniture('dartboard',14.75,-6,.15,.75,2,{rotation:Math.PI/2});
    for(const [kind,px,pz,bx,bz,rotation] of [['pool',0,-2.55,0,-4.6,0],['bowling',8.8,6.5,10.9,2.5,0],['darts',11.9,-6,14.75,-6,Math.PI/2],['chess',-9.3,4.5,-8,4.5,0],['connect4',-2.4,4.3,-2.4,3,0]] as const)
      result.activities.push({id:`${room.id}-${kind}`,room:room.id,kind,position:{x:room.x+px,z:room.z+pz},board:{x:room.x+bx,z:room.z+bz},rotation});
  }
  return result;
}

/** Replace standard furniture only, retaining personalized décor, bins, plants and existing interaction IDs. */
export function applyDepartmentInterior(format:DepartmentInteriorFormat,room:OfficeRoom,store:DepartmentInteriorStore):void {
  const interior=createDepartmentInterior(format,room),kinds:readonly string[]=DEPARTMENT_INTERIOR_FORMATS[format].kinds;
  const previousFurniture=store.furniture.filter(f=>f.room===room.id&&kinds.includes(f.kind));
  const previousSeats=store.seats.filter(s=>s.room===room.id),previousBeds=store.beds.filter(b=>b.room===room.id);
  const idMap=new Map<string,string>();
  for(const f of interior.furniture){const index=previousFurniture.findIndex(old=>old.kind===f.kind);if(index<0)continue;const old=previousFurniture.splice(index,1)[0];idMap.set(f.id,old.id);f.id=old.id;}
  for(const [index,s] of interior.seats.entries())if(previousSeats[index])s.id=previousSeats[index].id;
  for(const [index,b] of interior.beds.entries())b.id=idMap.get(b.id)??previousBeds[index]?.id??b.id;
  const keepFurniture=store.furniture.filter(f=>f.room!==room.id||!kinds.includes(f.kind));
  store.furniture.splice(0,store.furniture.length,...keepFurniture,...interior.furniture);
  store.seats.splice(0,store.seats.length,...store.seats.filter(s=>s.room!==room.id),...interior.seats);
  store.beds.splice(0,store.beds.length,...store.beds.filter(b=>b.room!==room.id),...interior.beds);
  if(store.activities){
    // Template games take over the matching ids (shortest first); extra games a floor added, such as a second pool table, stay.
    const previous=store.activities.filter(a=>a.room===room.id).sort((a,b)=>a.id.length-b.id.length),used=new Set<string>();
    for(const a of interior.activities){const match=previous.find(p=>p.kind===a.kind&&!used.has(p.id));if(match){a.id=match.id;used.add(match.id);}}
    store.activities.splice(0,store.activities.length,...store.activities.filter(a=>a.room!==room.id),...interior.activities,...previous.filter(p=>!used.has(p.id)));
  }
}

/** Every finished department must explicitly supply all six rooms in its own floor plan. */
export function applyDepartmentDefaults(rooms:Record<DepartmentInteriorFormat,OfficeRoom>,store:DepartmentInteriorStore):void {
  for(const format of Object.keys(DEPARTMENT_INTERIOR_FORMATS) as DepartmentInteriorFormat[]){
    if(!rooms[format])throw new Error(`Department floor is missing its ${format} room`);
    applyDepartmentInterior(format,rooms[format],store);
  }
}
