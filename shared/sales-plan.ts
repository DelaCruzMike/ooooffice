import type {OfficeRoom,Rect} from './world.js';

// Chatting & Sales floor plan (floor 4), the largest floor, fitted like the others: rooms cut to their contents, shared
// walls, every room backing onto the facade. One corridor runs straight out of the lift hall. North of it: the Commons
// (north-west), a 3 m walkway, then the open Production Floor. South of it: QA, the manager, meeting room, pantry,
// sleeping quarters and auditorium, with the veranda in the south-east corner, diagonally opposite the Commons.
// x runs west (-) to east (+); z runs north (-) to south (+). Kept free of runtime imports (see it-plan.ts).
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
export const SALES_ROOMS:OfficeRoom[]=[
 // North side.
 span('sales-common','The Commons',-26,4,-19.5,-1.5,'south','#98a58b',{enclosed:false}),
 // 560 agent desks in two banks either side of a central aisle, plus a team lead desk at the end of every row. Three wide
 // entrances from the corridor; open plan inside.
 span('sales-production','Production Floor',7,81,-40.5,-1.5,'south','#8e9a9c',{enclosed:false,walled:true,seats:574,openings:[-24,0,24].map(offset=>({side:'south' as const,offset,width:offset?3.2:4}))}),
 // South side: doors open north onto the corridor.
 span('sales-qa','Quality Assurance',-26,1.5,1.5,31.5,'north','#aea1bd',{seats:100}),
 span('sales-manager','Department Manager',1.5,10.5,1.5,11.5,'north','#a89778',{seats:1}),
 span('sales-meeting-small','Small Meeting Room',10.5,22,1.5,11.5,'north','#a7afa0'),
 span('sales-pantry','Pantry',22,35,1.5,11.5,'north','#c4b487'),
 span('sales-sleeping','Sleeping Quarters',35,47,1.5,18.5,'north','#b1aac0'),
 span('sales-auditorium','All Together Auditorium',47,67,1.5,15.5,'north','#8fa8af',{doorOffset:-7.5}),
 // Veranda in the south-east corner: glass on its indoor sides with one doorway from the end of the corridor, guardrail on
 // the two building edges.
 span('sales-veranda','Veranda',67,81,1.5,19.5,'north','#92a795',{enclosed:false,walled:true,openings:[{side:'north',offset:0,width:3.2}]}),
];
for(const r of SALES_ROOMS){r.roomType=r.id==='sales-veranda'?'veranda':r.id==='sales-pantry'?'pantry':r.id==='sales-sleeping'?'rest':r.id==='sales-common'?'lounge':r.id.includes('meeting')||r.id==='sales-auditorium'?'meeting':'office';r.npcAccess=['sales-veranda','sales-manager'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall identical to the other department floors (the shaft lines up), the corridor, and the walkway beside the Commons. */
export const SALES_HALL:Rect={x:-30,z:0,w:8,d:18};
export const SALES_CORRIDOR:Rect={x:27.5,z:0,w:107,d:3};
export const SALES_WALKWAY:Rect={x:5.5,z:-10.5,w:3,d:18};
