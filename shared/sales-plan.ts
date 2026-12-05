import type {OfficeRoom,Rect} from './world.js';

// Chatting & Sales floor plan (floor 4), the largest floor, laid out as a compact grid rather than one long corridor: every
// room sits on a street, the streets form loops, and the Production Floor can be entered from all four sides.
//   North band: the Small Meeting Room by the west street, a 5 m walkway, the Commons (north-east corner).
//   North street, then the middle band: QA, Pantry and the manager in the west block; the Production Floor in the middle.
//   The hall street runs straight from the lift to the Production Floor's west entrance; a centre street and an east
//   street run north-south beside it.
//   South street, then the south band: the veranda in the south-west corner (diagonally opposite the Commons), Sleeping
//   Quarters, Auditorium. The locker room carries the lift hall on south.
// Rooms keep their sizes, interiors and door sides; leftover space is open floor joined to the streets (no dead pockets).
// x runs west (-) to east (+); z runs north (-) to south (+). Kept free of runtime imports (see it-plan.ts).
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
/** Production Floor entrances: three on the street side, three at the back, and two on each side wall (cross aisle and front aisle). */
const PRODUCTION_OPENINGS:NonNullable<OfficeRoom['openings']>=[...[-22,0,22].map(offset=>({side:'south' as const,offset,width:4})),...[-22.05,0,22.05].map(offset=>({side:'north' as const,offset,width:4})),
 ...(['west','east'] as const).flatMap(side=>[{side,offset:0,width:3},{side,offset:24.5,width:3}])];
/**
 * QA and the pantry sit in the middle of the floor, so you can walk through them: three entrances on the north street, three
 * on the hall street at the back, and three on each side street, all into the clear zone or the walkways round the desks.
 */
const QA_OPENINGS:NonNullable<OfficeRoom['openings']>=[...[-8,0,8].map(offset=>({side:'north' as const,offset,width:3})),{side:'south',offset:0,width:3},...[-4.6,4.6].map(offset=>({side:'south' as const,offset,width:2.2})),
 ...(['west','east'] as const).flatMap(side=>[-10.5,1.75,7.25].map(offset=>({side,offset,width:3})))];
/** Pantry: three entrances on the hall street, one from the west street and one from the open floor beside the manager. */
const PANTRY_OPENINGS:NonNullable<OfficeRoom['openings']>=[...[-7,0,7].map(offset=>({side:'north' as const,offset,width:3})),{side:'west',offset:9.1,width:3},{side:'east',offset:0,width:3}];
export const SALES_ROOMS:OfficeRoom[]=[
 // Locker room: the lift hall carries straight on south into it. Listed first so its walls are its own (solid, lockers
 // stand against them).
 span('sales-lockers','Locker Room',-34,-26,9,30,'north','#9fa7a2',{enclosed:false,walled:true,openings:[{side:'north',offset:0,width:8}]}),
 // North band: rooms open south onto the north street.
 span('sales-common','The Commons',-7,89,-52,-34,'south','#98a58b',{enclosed:false}),
 span('sales-meeting-small','Small Meeting Room',-26,-12,-45,-34,'south','#a7afa0',{seats:12}),
 // Middle band. West block: QA and the pantry are walk-through rooms with entrances on several sides; the manager opens
 // onto the hall street.
 span('sales-qa','Quality Assurance',-22,7,-30,-2,'north','#aea1bd',{seats:100,enclosed:false,walled:true,openings:QA_OPENINGS}),
 span('sales-pantry','Pantry',-22,4,2,27,'north','#c4b487',{seats:120,enclosed:false,walled:true,openings:PANTRY_OPENINGS}),
 span('sales-manager','Department Manager',4,13,2,12,'north','#a89778',{seats:1}),
 // 520 agent desks in 26 rows of 10 + 10, each row running away from the main entrances with its team lead at the far end.
 span('sales-production','Production Floor',17,85,-27,27,'south','#8e9a9c',{enclosed:false,walled:true,seats:546,openings:PRODUCTION_OPENINGS}),
 // South band: doors open north onto the south street. The auditorium door is at the stage end, nearest the lift.
 span('sales-auditorium','All Together Auditorium',31,83,34,61,'north','#8fa8af',{doorOffset:-20}),
 span('sales-sleeping','Sleeping Quarters',0,31,34,68,'north','#b1aac0'),
 // Veranda in the south-west corner: glass on its indoor sides with one doorway from the south street, guardrail on the
 // two building edges.
 span('sales-veranda','Veranda',-34,0,34,60,'north','#92a795',{enclosed:false,walled:true,openings:[{side:'north',offset:0,width:3.2}]}),
];
for(const r of SALES_ROOMS){r.roomType=r.id==='sales-veranda'?'veranda':r.id==='sales-pantry'?'pantry':r.id==='sales-sleeping'?'rest':r.id==='sales-common'?'lounge':r.id.includes('meeting')||r.id==='sales-auditorium'?'meeting':'office';r.npcAccess=['sales-veranda','sales-manager'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall identical to the other department floors (the shaft lines up). */
export const SALES_HALL:Rect={x:-30,z:0,w:8,d:18};
const rect=(x0:number,x1:number,z0:number,z1:number):Rect=>({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0});
/** Streets (4 m) and the open floor joined to them. */
export const SALES_STREETS={
 west:rect(-26,-22,-30,30),north:rect(-26,89,-34,-30),south:rect(-34,89,30,34),hall:rect(-22,13,-2,2),centre:rect(13,17,-30,30),east:rect(85,89,-30,30),
 // The 5 m walkway between the Commons and the meeting room, and the wider bits of street beside the west block and in
 // front of the Production Floor's front and back entrances.
 walkway:rect(-12,-7,-52,-34),qaSide:rect(7,13,-30,-2),managerSide:rect(4,13,12,30),pantryBack:rect(-22,4,27,30),productionBack:rect(17,85,-30,-27),productionFront:rect(17,85,27,30),
};
/** The Commons is three copies of the IT Commons side by side, 3 m apart: section centres relative to the room. */
export const COMMONS_SECTIONS=[{id:'a',dx:-33},{id:'b',dx:0},{id:'c',dx:33}];
/** One 30 x 18 section of the Commons, laid out like the IT Commons (same room id, its own centre). */
export const commonsSection=(s:{dx:number}):OfficeRoom=>{const r=SALES_ROOMS.find(r=>r.id==='sales-common')!;return {...r,x:r.x+s.dx,w:30};};
