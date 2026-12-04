import type {OfficeRoom,Rect} from './world.js';

// Chatting & Sales floor plan (floor 4), the largest floor, fitted like the others: rooms cut to their contents, shared
// walls, every room backing onto the facade. One 4 m corridor runs straight out of the lift hall. North of it: the Commons
// (north-west, three game-room sections), a 3 m walkway, the Production Floor and the meeting room. South of it: the
// locker room (behind the lift hall), QA, the manager, pantry, sleeping quarters and auditorium, with the veranda in the
// south-east corner, diagonally opposite the Commons.
// x runs west (-) to east (+); z runs north (-) to south (+). Kept free of runtime imports (see it-plan.ts).
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
export const SALES_ROOMS:OfficeRoom[]=[
 // Locker room: the lift hall carries straight on south into it, running the length of the QA room beside it. Listed first so
 // its wall against QA is its own (solid, lockers stand against it).
 span('sales-lockers','Locker Room',-34,-26,9,30,'north','#9fa7a2',{enclosed:false,walled:true,openings:[{side:'north',offset:0,width:8}]}),
 // North side: doors and openings face south onto the corridor.
 span('sales-common','The Commons',-26,70,-20,-2,'south','#98a58b',{enclosed:false}),
 // 520 agent desks in 26 rows of 10 + 10, each row running away from the entrances with its team lead at the far end;
 // three wide entrances from the corridor onto a 4 m front aisle.
 span('sales-production','Production Floor',73,141,-56,-2,'south','#8e9a9c',{enclosed:false,walled:true,seats:546,openings:[-22,0,22].map(offset=>({side:'south' as const,offset,width:4}))}),
 span('sales-meeting-small','Small Meeting Room',141,155,-13,-2,'south','#a7afa0',{seats:12}),
 // South side: doors open north onto the corridor.
 span('sales-qa','Quality Assurance',-26,3,2,30,'north','#aea1bd',{seats:100}),
 span('sales-manager','Department Manager',3,12,2,12,'north','#a89778',{seats:1}),
 span('sales-pantry','Pantry',12,38,2,27,'north','#c4b487',{seats:120}),
 span('sales-sleeping','Sleeping Quarters',38,69,2,36,'north','#b1aac0'),
 // The door is at the stage end, beside the stage.
 span('sales-auditorium','All Together Auditorium',69,121,2,29,'north','#8fa8af',{doorOffset:-20}),
 // Veranda in the south-east corner: glass on its indoor sides with one doorway from the corridor, guardrail on the two
 // building edges.
 span('sales-veranda','Veranda',121,155,2,28,'north','#92a795',{enclosed:false,walled:true,openings:[{side:'north',offset:0,width:3.2}]}),
];
for(const r of SALES_ROOMS){r.roomType=r.id==='sales-veranda'?'veranda':r.id==='sales-pantry'?'pantry':r.id==='sales-sleeping'?'rest':r.id==='sales-common'?'lounge':r.id.includes('meeting')||r.id==='sales-auditorium'?'meeting':'office';r.npcAccess=['sales-veranda','sales-manager'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall identical to the other department floors (the shaft lines up), the corridor, and the walkway beside the Commons. */
export const SALES_HALL:Rect={x:-30,z:0,w:8,d:18};
export const SALES_CORRIDOR:Rect={x:64.5,z:0,w:181,d:4};
export const SALES_WALKWAY:Rect={x:71.5,z:-11,w:3,d:18};
/** The Commons is three copies of the IT Commons side by side, 3 m apart: section centres relative to the room. */
export const COMMONS_SECTIONS=[{id:'a',dx:-33},{id:'b',dx:0},{id:'c',dx:33}];
/** One 30 x 18 section of the Commons, laid out like the IT Commons (same room id, its own centre). */
export const commonsSection=(s:{dx:number}):OfficeRoom=>{const r=SALES_ROOMS.find(r=>r.id==='sales-common')!;return {...r,x:r.x+s.dx,w:30};};
