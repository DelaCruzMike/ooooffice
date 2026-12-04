import type {OfficeRoom,Rect} from './world.js';

// Administration & HR floor plan (floor 2), fitted like the IT and Social Media floors: rooms are cut to their contents,
// neighbours share walls, and every room backs onto the facade. One corridor runs straight out of the lift hall with a
// row of rooms either side and the veranda closing its far end. No Commons on this floor.
// x runs west (-) to east (+); z runs north (-) to south (+). Kept free of runtime imports (see it-plan.ts).
const span=(id:string,name:string,x0:number,x1:number,z0:number,z1:number,side:OfficeRoom['side'],color:string,extra:Partial<OfficeRoom>={}):OfficeRoom=>({id,name,short:name,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,seats:0,side,enclosed:true,color,...extra});
export const HR_ROOMS:OfficeRoom[]=[
 // North row: doors open south onto the corridor. The three executive offices are identical manager suites; Recruitment
 // (the QA room's layout, one row of desks) sits beside HR Employees.
 span('hr-manager','HR Manager',-26,-17,-11.5,-1.5,'south','#a89778',{seats:1}),
 span('hr-vp-rj','VP — RJ',-17,-8,-11.5,-1.5,'south','#a89778',{seats:1}),
 span('hr-vp-dingdong','VP — Ding Dong',-8,1,-11.5,-1.5,'south','#a89778',{seats:1}),
 span('hr-employees','HR Employees',1,17,-11.5,-1.5,'south','#c5ae85',{seats:14}),
 span('hr-recruitment','Recruitment',17,33,-6.5,-1.5,'south','#aea1bd',{seats:7}),
 span('hr-meeting-small','Small Meeting Room',33,44.5,-11.5,-1.5,'south','#a7afa0'),
 // South row: doors open north onto the corridor; the custodians' room sits next to security.
 span('hr-security','Security Room',-26,-16,1.5,11.5,'north','#8e9a9c',{seats:2}),
 span('hr-custodians','Custodians',-16,-8,1.5,11.5,'north','#9aaf91'),
 span('hr-pantry','Pantry',-8,4.5,1.5,11.5,'north','#c4b487'),
 span('hr-sleeping','Sleeping Quarters',4.5,16.5,1.5,18.5,'north','#b1aac0'),
 span('hr-auditorium','All Together Auditorium',16.5,36.5,1.5,15.5,'north','#8fa8af',{doorOffset:-7.5}),
 // Veranda at the end of the corridor: glass on its indoor sides with one doorway, guardrail on the building edge.
 span('hr-veranda','Veranda',44.5,58.5,-9,9,'west','#92a795',{enclosed:false,walled:true,openings:[{side:'west',offset:0,width:3.2}]}),
];
for(const r of HR_ROOMS){r.roomType=r.id==='hr-veranda'?'veranda':r.id==='hr-pantry'?'pantry':r.id==='hr-sleeping'?'rest':r.id.includes('meeting')||r.id==='hr-auditorium'?'meeting':'office';r.npcAccess=r.id==='hr-custodians'?['custodian']:['hr-veranda','hr-security','hr-manager','hr-vp-rj','hr-vp-dingdong'].includes(r.id)?[]:['guard','custodian','musician'];}
/** Lift hall on the west facade, identical to the other floors' (the shaft lines up), and the corridor. */
export const HR_HALL:Rect={x:-30,z:0,w:8,d:18};
export const HR_CORRIDOR:Rect={x:9.25,z:0,w:70.5,d:3};
/** Sales (floor 4) is still being prepared: for now it has only the standard lift hall. */
export const SALES_HALL:Rect={x:-30,z:0,w:8,d:18};
