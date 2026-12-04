import type {OfficeRoom,Rect} from './world.js';

// IT floor plan: every room is cut to its furniture, neighbours share walls, and each outer room's back
// wall is the building's exterior. Circulation is the lift hall, two corridors, the 3 m walkways either
// side of the glass-walled Commons, and the open-air veranda that links both corridors at the east end.
// x runs west (-) to east (+); z runs north (-) to south (+).
// Kept free of runtime imports so both world.ts and building.ts can read it without an import cycle.
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color:'#a3b6ba',...extra});
export const IT_ROOMS:OfficeRoom[]=[
 // Middle band: executive offices face the walkways beside the Commons.
 span('it-manager','IT Department Manager',-26,-15,-9,1,'east',{seats:1,color:'#b3a080'}),
 span('it-lead','Lead Engineer Office',-26,-15,1,9,'east',{seats:1,doorOffset:-2}),
 // North block: backs on the north facade, doors onto the north corridor.
 span('it-engineering','Engineering & Developers',-17,0,-22,-12,'south',{seats:14}),
 // South block: backs on the south facade, doors onto the south corridor.
 span('it-employees','IT Employees Room',1,18,12,22,'north',{seats:14}),
 span('it-krams','EA — Krams',21,29,-9,0,'west',{seats:1,doorOffset:2.5}),
 span('it-augustine','EA — Augustine',21,29,0,9,'west',{seats:1,doorOffset:-1.5}),
 // Open public lounge, with a 3 m walkway between it and the offices on either side.
 span('it-common','The Commons',-12,18,-9,9,'north',{enclosed:false,color:'#b6a07c'}),
 span('it-pantry','Pantry',-31,-17,-28,-12,'south',{color:'#c9c9b9'}),
 span('it-sleeping','Sleeping Quarters',-31,-19,12,29,'north'),
 // Open-air balcony: no walls, open to both corridors, with a guardrail along the building edge.
 span('it-veranda','Veranda',29,35,-9,9,'north',{enclosed:false,color:'#bda67f'}),
 span('it-meeting-small','Small Meeting Room',18,29,12,22,'north'),
 span('it-auditorium','All Together Auditorium',-19,1,12,26,'north',{doorOffset:-7.5}),
 span('it-server','Server Room',0,8,-22,-12,'south'),
 span('it-storage','Storage Room',8,17,-22,-12,'south',{seats:1}),
 span('it-cctv','CCTV Room',17,29,-20,-12,'south',{seats:2}),
];
for(const r of IT_ROOMS){r.roomType=r.id==='it-veranda'?'veranda':r.id==='it-pantry'?'pantry':r.id==='it-sleeping'?'rest':r.id==='it-common'?'lounge':r.id==='it-server'?'server':r.id==='it-storage'?'storage':r.id.includes('meeting')||r.id==='it-auditorium'?'meeting':'office';r.npcAccess=['it-veranda','it-server','it-storage','it-manager','it-lead','it-krams','it-augustine','it-cctv'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall on the west facade, the corridors every door opens onto, and the walkways flanking the Commons. */
export const IT_HALL:Rect={x:-30,z:0,w:8,d:18};
export const IT_CORRIDORS:Rect[]=[{x:2,z:-10.5,w:66,d:3},{x:2,z:10.5,w:66,d:3}];
export const IT_WALKWAYS:Rect[]=[{x:-13.5,z:0,w:3,d:18},{x:19.5,z:0,w:3,d:18}];
/** IT Commons pieces placed differently from the shared Commons standard (relative to the room centre). */
// Pool tables stand parallel like a pool hall: long sides facing, a 1.85 m walkway between.
// Connect Four sits in the chess table's row, turned the same way (players east and west), right beside it.
// Pool tables sit in the middle of the Commons, laid out like the chess and Connect Four pair: each runs
// east-west and the two face each other across a walkway (table 1 north, playable table 2 south).
export const IT_COMMONS={backSofa:{x:-10,z:1.4},connect4:{x:-8,z:7.2},poolTable:{x:.75,z:2.2},secondPoolTable:{x:.75,z:-2.2}};
