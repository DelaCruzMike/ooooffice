import type {OfficeRoom,Rect} from './world.js';

// Social Media / Marketing floor plan, fitted the same way as the IT floor: every room is cut to its contents,
// neighbours share walls, and each outer room backs onto the facade. Circulation is the lift hall and the two
// corridors; the Commons and the open-air veranda sit between them.
// x runs west (-) to east (+); z runs north (-) to south (+). Room ids are unchanged from the old plan.
// Kept free of runtime imports so world.ts and building.ts can both read it without an import cycle.
const span=(id:string,name:string,short:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
export const SM_ROOMS:OfficeRoom[]=[
 // North row (pantry at its west end, listed later to keep the familiar room order): doors open south onto the
 // north corridor; backs on the north facade.
 span('operations','Department Manager','Department Manager',-14,-5,-22,-12,'south','#9c896c',{seats:1}),
 span('social','Social Media Managers','Social Media',-5,5,-22,-12,'south','#c29f84',{seats:5}),
 span('csr','Creator Support','Creator Support',5,15,-22,-12,'south','#91afab',{seats:6}),
 span('editor','Editors','Editors',15,25,-22,-12,'south','#8b9daf',{seats:6}),
 span('meeting-small','Small Meeting Room','Meeting Room',25,36,-22,-12,'south','#a7afa0'),
 // Middle band: sleeping quarters beside the lift hall, then the open Commons with a 3 m walkway on either side
 // (as on the IT floor), then the veranda balcony.
 span('sleeping','Sleeping Quarters','Sleeping Quarters',-26,-14,-9,9,'south','#b1aac0'),
 span('pantry','Pantry','Pantry',-26.5,-14,-22,-12,'south','#c4b487'),
 span('lounge','The Commons','The Commons',-11,19,-9,9,'south','#98a58b',{enclosed:false}),
 // Glass on every indoor side with a single doorway from the Commons walkway; guardrail on the building edge.
 span('smoking','Outdoor Veranda','Veranda',22,36,-9,9,'west','#92a795',{enclosed:false,walled:true,openings:[{side:'west',offset:0,width:3.2}]}),
 // South row: doors open north onto the south corridor; backs on the south facade.
 span('cdt','Creator Distribution Team','CDT',-34,-18,12,17,'north','#9aaf91',{seats:7}),
 span('qa','Quality Assurance','Quality Assurance',-18,-2,12,17,'north','#aea1bd',{seats:7}),
 span('poster','Posters','Posters',-2,14,12,22,'north','#c5ae85',{seats:14}),
 // The auditorium door is at its east end, past the stage, so the corridor along the veranda leads to it.
 span('meeting','All Together Auditorium','All Together',14,34,12,26,'north','#8fa8af',{doorOffset:7.5}),
];
for(const r of SM_ROOMS){r.roomType=r.id==='smoking'?'veranda':r.id==='pantry'?'pantry':r.id==='sleeping'?'rest':r.id==='lounge'?'lounge':r.id.startsWith('meeting')?'meeting':'office';}
/** Lift hall on the west facade (the lift shaft lines up with the IT floor's), the corridors every door opens onto,
 * and the walkways that keep the Commons 3 m clear of the sleeping quarters and the veranda. */
export const SM_HALL:Rect={x:-30,z:0,w:8,d:18};
export const SM_CORRIDORS:Rect[]=[{x:1,z:-10.5,w:70,d:3},{x:0,z:10.5,w:68,d:3}];
export const SM_WALKWAYS:Rect[]=[{x:-12.5,z:0,w:3,d:18},{x:20.5,z:0,w:3,d:18}];
