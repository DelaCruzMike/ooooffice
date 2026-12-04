import type {OfficeRoom,Rect} from './world.js';

// Social Media / Marketing floor plan, fitted the same way as the IT floor: every room is cut to its contents,
// neighbours share walls, and each outer room backs onto the facade. Circulation is the lift hall and the two
// corridors; the Commons and the open-air veranda sit between them.
// x runs west (-) to east (+); z runs north (-) to south (+). Room ids are unchanged from the old plan.
// Kept free of runtime imports so world.ts and building.ts can both read it without an import cycle.
const span=(id:string,name:string,short:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
export const SM_ROOMS:OfficeRoom[]=[
 // North row: doors open south onto the north corridor; backs on the north facade.
 span('operations','Department Manager','Department Manager',-21.5,-12.5,-22,-12,'south','#9c896c',{seats:1}),
 span('social','Social Media Managers','Social Media',-12.5,-2.5,-22,-12,'south','#c29f84',{seats:5}),
 span('csr','Creator Support','Creator Support',-2.5,7.5,-22,-12,'south','#91afab',{seats:6}),
 span('editor','Editors','Editors',7.5,17.5,-22,-12,'south','#8b9daf',{seats:6}),
 span('meeting-small','Small Meeting Room','Meeting Room',17.5,28.5,-22,-12,'south','#a7afa0'),
 // Middle band: sleeping quarters beside the lift hall, then the open Commons and the veranda balcony.
 span('sleeping','Sleeping Quarters','Sleeping Quarters',-26,-14,-9,9,'south','#b1aac0'),
 span('pantry','Pantry','Pantry',-34,-21.5,-22,-12,'south','#c4b487'),
 span('lounge','The Commons','The Commons',-14,16,-9,9,'south','#98a58b',{enclosed:false}),
 // Glass setback to the Commons with a wide opening; open to both corridors; guardrail on the building edge.
 span('smoking','Outdoor Veranda','Veranda',16,30,-9,9,'west','#92a795',{enclosed:false,walled:true,openings:[{side:'west',offset:0,width:3.2},{side:'north',offset:0,width:14},{side:'south',offset:0,width:14}]}),
 // South row: doors open north onto the south corridor; backs on the south facade.
 span('cdt','Creator Distribution Team','CDT',-34,-18,12,17,'north','#9aaf91',{seats:7}),
 span('qa','Quality Assurance','Quality Assurance',-18,-2,12,17,'north','#aea1bd',{seats:7}),
 span('poster','Posters','Posters',-2,14,12,22,'north','#c5ae85',{seats:14}),
 span('meeting','All Together Auditorium','All Together',14,34,12,26,'north','#8fa8af',{doorOffset:-7.5}),
];
for(const r of SM_ROOMS){r.roomType=r.id==='smoking'?'veranda':r.id==='pantry'?'pantry':r.id==='sleeping'?'rest':r.id==='lounge'?'lounge':r.id.startsWith('meeting')?'meeting':'office';}
/** Lift hall on the west facade (the lift shaft lines up with the IT floor's) and the corridors every door opens onto. */
export const SM_HALL:Rect={x:-30,z:0,w:8,d:18};
export const SM_CORRIDORS:Rect[]=[{x:-2,z:-10.5,w:64,d:3},{x:-2,z:10.5,w:64,d:3}];
