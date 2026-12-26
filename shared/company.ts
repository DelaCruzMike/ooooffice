import {FLOOR_IDS,type FloorId} from './building.js';
import {ALL,OPEN_PERMISSIONS,PERMISSIONS,type Permission} from './permissions.js';
export * from './permissions.js';
import type {Role} from './world.js';
/**
 * How a company is organised, and who may do what: departments with their teams, roles with permissions, and the people in
 * them. The same rules run on the server (which decides) and in the panel and the local preview (which only show what is
 * possible). Every company has its own copy; nothing in here is about one company in particular.
 */
export const OFFICE_FLOORS=FLOOR_IDS.filter(f=>f!=='G');
/** The roles every company has. Only these open the administration panel; `owner` and these are given by an owner alone. */
export const LEADERS=['head','floor-manager','smm'] as const;
export type Leader=typeof LEADERS[number];
export const isLeader=(role:string):role is Leader=>(LEADERS as readonly string[]).includes(role);
export const BUILT_IN:Record<Leader|'owner'|'member',{name:string;about:string}>={
 owner:{name:'Owner',about:'Everything, in the whole company.'},
 head:{name:'Department head',about:'Responsible for their own department.'},
 'floor-manager':{name:'Floor manager',about:'Responsible for the departments on the floors they manage.'},
 smm:{name:'Social media manager',about:'Responsible for their own department.'},
 member:{name:'Member',about:'Comes in, meets, talks and works. No extra permissions.'},
};
export type Team={id:string;name:string};
export type Department={id:string;name:string;floor:FloorId;teams:Team[]};
/** A role made by an administrator. `department` is a department's id, or empty for the whole company. */
export type CustomRole={id:string;name:string;department:string;can:Permission[]};
export type Structure={departments:Department[];roles:CustomRole[];leaders:Record<Leader,Permission[]>};
const team=(name:string):Team=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name});
/** What a company starts with: the building as it stands. */
export const newStructure=():Structure=>({
 departments:[
  {id:'it',name:'IT Department',floor:'1',teams:['Engineering & Developers','IT Employees'].map(team)},
  {id:'hr',name:'Administration & HR',floor:'2',teams:['HR Employees','Recruitment'].map(team)},
  {id:'social-media',name:'Social Media / Marketing',floor:'3',teams:['Social Media Managers','Creator Support','Editors','Creator Distribution Team','Quality Assurance','Posters'].map(team)},
  {id:'sales',name:'Chatting / Sales',floor:'4',teams:['Production','Quality Assurance'].map(team)},
 ],
 roles:[],
 leaders:{
  head:['approve','assign','moderate','reports','structure','roles','rooms'],
  'floor-manager':['approve','assign','moderate','reports','structure','roles','rooms'],
  smm:['approve','assign','moderate','reports','structure','roles','links','every-floor','rooms','tasks'],
 },
});
const text=(v:unknown,max=48)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const list=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const cleanCan=(v:unknown,open=false)=>ALL.filter(p=>Array.isArray(v)&&v.includes(p)&&(!open||OPEN_PERMISSIONS.includes(p)));
/** Handing out tasks makes no sense without the board, and so on: ticking one brings what it needs. */
const complete=(can:Permission[])=>can.includes('tasks-assign')&&!can.includes('tasks')?ALL.filter(p=>p==='tasks'||can.includes(p)):can;
/** Whatever arrives, from a browser or the database, comes out of here well-formed or not at all. */
export function cleanStructure(value:unknown):Structure{
 const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>,base=newStructure();
 if(!Array.isArray(v.departments))return base;
 const unique=(what:string,items:{id:string;name:string}[],most:number)=>{
  if(items.length>most)throw new Error(`That is more ${what} than fit (${most}).`);
  if(items.some(i=>!i.name))throw new Error(`Every one of the ${what} needs a name.`);
  if(items.some(i=>!/^[a-z0-9-]{1,40}$/.test(i.id))||new Set(items.map(i=>i.id)).size<items.length)throw new Error('The company could not be read. Please open the panel again.');
  const names=items.map(i=>i.name.toLowerCase()),twice=items.find((i,n)=>names.indexOf(i.name.toLowerCase())!==n);if(twice)throw new Error(`There are two ${what} called “${twice.name}”.`);
 };
 const departments=list(v.departments).map(d=>({id:String(d.id),name:text(d.name),floor:OFFICE_FLOORS.find(f=>f===d.floor)??OFFICE_FLOORS[0],teams:list(d.teams).map(t=>({id:String(t.id),name:text(t.name)}))}));
 unique('departments',departments,30);if(!departments.length)throw new Error('A company needs at least one department.');for(const d of departments)unique('teams',d.teams,40);
 const roles=list(v.roles).map(r=>({id:String(r.id),name:text(r.name),department:departments.some(d=>d.id===r.department)?String(r.department):'',can:complete(cleanCan(r.can,true))}));
 unique('roles',[...Object.entries(BUILT_IN).map(([id,b])=>({id,name:b.name})),...roles],60);
 const l=(v.leaders&&typeof v.leaders==='object'?v.leaders:{}) as Record<string,unknown>;
 return {departments,roles,leaders:Object.fromEntries(LEADERS.map(k=>[k,Array.isArray(l[k])?complete(cleanCan(l[k])):base.leaders[k]])) as Structure['leaders']};
}

/** One person in a company, as stored. `role` is a built-in role or the id of one made by an administrator. */
export type Member={email:string;name?:string;approved:boolean;role:string;department:string;team:string;floors:FloorId[];managedFloors:FloorId[];/** Responsible for the whole company instead of a department or floor. */wide:boolean;/** Asked for access and is still waiting. */requested?:boolean};
/** What somebody may do, worked out from their role. */
export type Access={email:string;approved:boolean;role:string;title:string;department:string;team:string;floors:FloorId[];/** The floors they are responsible for. */managedFloors:FloorId[];can:Permission[];wide:boolean};
export const roleName=(s:Structure,role:string)=>BUILT_IN[role as Leader]?.name??s.roles.find(r=>r.id===role)?.name??BUILT_IN.member.name;
export const departmentNamed=(s:Structure,name:string)=>s.departments.find(d=>d.name===name);
/** Before there were teams, people had a team's name as their department. That still leads to the right place. */
export function placeOf(s:Structure,department:string,team=''):{department:string;team:string}{
 const d=departmentNamed(s,department);if(d)return {department,team:d.teams.some(t=>t.name===team)?team:''};
 const home=s.departments.find(d=>d.teams.some(t=>t.name===department));return home?{department:home.name,team:department}:{department,team:''};
}
const floors=(...all:(readonly FloorId[]|undefined)[])=>OFFICE_FLOORS.filter(f=>all.some(a=>a?.includes(f)));
export function accessOf(s:Structure,m:Member):Access{
 const custom=s.roles.find(r=>r.id===m.role),owner=m.role==='owner',leader=isLeader(m.role),place=placeOf(s,m.department,m.team);
 const role=owner||leader||custom?m.role:'member',can=!m.approved?[]:owner?[...ALL]:leader?s.leaders[m.role as Leader]:custom?.can??[];
 const wide=owner||leader&&m.wide,home=departmentNamed(s,place.department)?.floor;
 const managed=wide?[...OFFICE_FLOORS]:role==='floor-manager'?floors(m.managedFloors):home&&(leader||can.includes('rooms'))?[home]:[];
 return {email:m.email,approved:m.approved,role,title:roleName(s,role),...place,floors:!m.approved?[]:can.includes('every-floor')?[...OFFICE_FLOORS]:floors(m.floors,role==='floor-manager'?m.managedFloors:[]),managedFloors:managed,can:[...can],wide};
}
/** The three levels the office itself knows. */
export const officeRole=(a:Pick<Access,'role'>):Role=>a.role==='owner'?'owner':isLeader(a.role)?'administrator':'member';

/** Something this person is not allowed to do. The text is shown to them. */
export class NotAllowed extends Error {}
export const opensPanel=(a:Pick<Access,'approved'|'role'>)=>a.approved&&(a.role==='owner'||isLeader(a.role));
/** The departments somebody is responsible for. A floor manager: those on the floors they manage. */
export const domain=(s:Structure,a:Access)=>s.departments.filter(d=>a.wide||opensPanel(a)&&(a.role==='floor-manager'?a.managedFloors.includes(d.floor):d.name===a.department));
const responsible=(s:Structure,a:Access,department:string)=>a.wide||domain(s,a).some(d=>d.name===placeOf(s,department).department);
/** Waiting at the door and not in any department yet: anyone who lets people in can take them. */
const unplaced=(s:Structure,m:Member)=>!m.approved&&!departmentNamed(s,placeOf(s,m.department,m.team).department);
export const sees=(s:Structure,a:Access,m:Member)=>m.email===a.email||responsible(s,a,m.department)||unplaced(s,m)&&a.can.includes('approve');
/** Whether somebody may change this person at all. Leaders and owners are an owner's business; nobody changes themselves. */
export const mayChange=(s:Structure,a:Access,m:Member)=>opensPanel(a)&&m.email!==a.email&&m.role!=='owner'&&(a.role==='owner'||!isLeader(m.role))&&(a.can.includes('approve')||a.can.includes('assign'))&&(responsible(s,a,m.department)||unplaced(s,m));
/** The roles somebody may give: never one that can do more than they can. */
export const rolesToGive=(s:Structure,a:Access,department:string)=>[...a.role==='owner'?LEADERS.map(id=>({id:id as string,name:BUILT_IN[id].name})):[],{id:'member',name:BUILT_IN.member.name},...s.roles.filter(r=>(!r.department||s.departments.find(d=>d.id===r.department)?.name===department)&&r.can.every(p=>a.can.includes(p)))];
/** The floors somebody may open for others. */
export const floorsToGive=(s:Structure,a:Access)=>a.wide?[...OFFICE_FLOORS]:floors(a.managedFloors,domain(s,a).map(d=>d.floor));
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** One change to a person. Gives back how they should be stored, or says why not. */
export function changePerson(s:Structure,a:Access,before:Member|null,wanted:Record<string,unknown>):Member{
 const email=text(wanted.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Enter a valid email address.');
 const old:Member=before??{email,approved:false,role:'member',department:'',team:'',floors:[],managedFloors:[],wide:false};
 if(!opensPanel(a))throw new NotAllowed('Administrator access required.');
 if(email===a.email)throw new NotAllowed('You cannot change your own access.');
 if(old.role==='owner')throw new NotAllowed('An owner’s access cannot be changed here.');
 if(isLeader(old.role)&&a.role!=='owner')throw new NotAllowed('Only an owner can change department heads, floor managers and social media managers.');
 if(!mayChange(s,a,old))throw new NotAllowed('This person is in another part of the company.');
 const was=placeOf(s,old.department,old.team),known=Boolean(departmentNamed(s,was.department));
 const approved=wanted.approved===undefined?old.approved:wanted.approved===true;
 if(approved!==old.approved&&!a.can.includes('approve'))throw new NotAllowed('You cannot let people in or take their access away.');
 // Only taking access away: everything else stays as it was, for when they come back.
 if(!approved&&old.approved)return {...old,...was,approved:false,requested:false};
 const role=text(wanted.role??old.role,40)||'member',department=text(wanted.department??was.department),teamName=text(wanted.team??(department===was.department?was.team:''));
 const home=departmentNamed(s,department);if(!home)throw new Error('Choose a department.');
 if(teamName&&!home.teams.some(t=>t.name===teamName))throw new Error('Choose a team of that department.');
 if(!responsible(s,a,department))throw new NotAllowed('You can only place people in your own part of the company.');
 const offered=rolesToGive(s,a,department);
 if(role!==old.role&&!offered.some(r=>r.id===role)){if(role==='owner'||isLeader(role))throw new NotAllowed('Only an owner can make someone a department head, floor manager or social media manager.');throw new NotAllowed('You cannot give that role.');}
 if(role===old.role&&!isLeader(role)&&role!=='member'){const r=s.roles.find(r=>r.id===role);if(r?.department&&r.department!==home.id)throw new Error(`The role “${r.name}” belongs to another department. Choose a role for ${home.name}.`);}
 // Floors out of reach of the one who changes it stay as they are.
 const reach=floorsToGive(s,a),asked=Array.isArray(wanted.floors)?wanted.floors as FloorId[]:before&&known?old.floors:[home.floor];
 const managedFloors=role!=='floor-manager'?[]:floors(Array.isArray(wanted.managedFloors)?wanted.managedFloors as FloorId[]:old.managedFloors);
 if(role==='floor-manager'&&!managedFloors.length)throw new Error('Choose at least one floor for a floor manager.');
 const open=OFFICE_FLOORS.filter(f=>managedFloors.includes(f)||(reach.includes(f)?asked.includes(f):old.floors.includes(f)));
 const next:Member={email,approved,role,department,team:teamName,floors:open,managedFloors,wide:a.role==='owner'&&isLeader(role)?(wanted.wide===undefined?old.wide:wanted.wide===true):false,requested:approved?false:old.requested};
 const newcomer=!known&&role==='member'&&same(open,[home.floor]);
 if(!a.can.includes('assign')&&!newcomer&&!same([role,department,teamName,open],[old.role,was.department,was.team,floors(old.floors)]))throw new NotAllowed('You cannot change roles, teams or floors.');
 return next;
}

/** A department or team that got another name: the people in it, and the rooms kept for it, move along. */
export type Rename={department:string;/** Empty for the department itself. */team:string;to:string;/** Whether rooms kept for the old name should follow. */rooms:boolean};
/** Changes to departments, teams, roles and permissions. `people` is everyone in the company, to protect what is in use. */
export function changeStructure(s:Structure,a:Access,wanted:unknown,people:readonly Member[]):{structure:Structure;renames:Rename[]}{
 if(!opensPanel(a))throw new NotAllowed('Administrator access required.');
 if(!wanted||typeof wanted!=='object'||!Array.isArray((wanted as Structure).departments))throw new Error('The company could not be read. Please open the panel again.');
 const next=cleanStructure(wanted),mine=new Set(domain(s,a).map(d=>d.id)),outline=(x:Structure)=>x.departments.map(({id,name,floor})=>({id,name,floor}));
 if(!same(s.departments,next.departments)){
  if(!a.can.includes('structure'))throw new NotAllowed('You cannot change departments or teams.');
  if(!a.wide&&!same(outline(s),outline(next)))throw new NotAllowed('Departments can only be changed with company-wide access.');
  for(const d of next.departments){const old=s.departments.find(o=>o.id===d.id);if(old&&!same(old.teams,d.teams)&&!a.wide&&!mine.has(d.id))throw new NotAllowed(`You are not responsible for ${old.name}.`);}
 }
 if(!same(s.leaders,next.leaders)&&a.role!=='owner')throw new NotAllowed('Only an owner can change what department heads, floor managers and social media managers may do.');
 for(const id of new Set([...s.roles,...next.roles].map(r=>r.id))){const old=s.roles.find(r=>r.id===id),now=next.roles.find(r=>r.id===id);if(same(old,now))continue;
  // A role whose department has just been removed simply becomes one for nobody else to touch; that is an owner's change anyway.
  if(!a.can.includes('roles'))throw new NotAllowed('You cannot create or change roles.');
  for(const r of [old,now])if(r){if(!a.wide&&!mine.has(r.department))throw new NotAllowed('You can only create roles for your own department.');const more=r.can.find(p=>!a.can.includes(p));if(more)throw new NotAllowed(`“${PERMISSIONS.find(p=>p.id===more)!.name}” is more than you may do yourself, so you cannot give it to others.`);}}
 const count=(test:(m:Member,p:{department:string;team:string})=>boolean)=>people.filter(m=>test(m,placeOf(s,m.department,m.team))).length,inUse=(n:number,what:string)=>{if(n)throw new Error(`${what} still has ${n===1?'one person':`${n} people`}. Move them first.`);};
 for(const r of s.roles)if(!next.roles.some(n=>n.id===r.id))inUse(count(m=>m.role===r.id),`The role “${r.name}”`);
 for(const r of next.roles){if(!r.department)continue;const old=s.roles.find(o=>o.id===r.id);if(old&&old.department!==r.department){const name=next.departments.find(d=>d.id===r.department)!.name;const was=s.departments.find(d=>d.id===r.department)?.name;const others=count((m,p)=>m.role===r.id&&p.department!==was);if(others)throw new Error(`The role “${r.name}” is used outside ${name}. Change those people first.`);}}
 const renames:Rename[]=[],names=(x:Structure)=>x.departments.flatMap(d=>[d.name,...d.teams.map(t=>t.name)]);
 for(const d of s.departments){const now=next.departments.find(n=>n.id===d.id);if(!now){inUse(count((_,p)=>p.department===d.name),d.name);continue;}
  for(const t of d.teams){const to=now.teams.find(n=>n.id===t.id);if(!to)inUse(count((_,p)=>p.department===d.name&&p.team===t.name),`The team ${t.name}`);else if(to.name!==t.name)renames.push({department:d.name,team:t.name,to:to.name,rooms:!names(next).includes(t.name)});}
  if(now.name!==d.name)renames.push({department:d.name,team:'',to:now.name,rooms:!names(next).includes(d.name)});}
 // Two that swap names would chase each other through the list of people.
 if(renames.some(r=>renames.some(o=>o!==r&&o.to===r.team||o!==r&&!r.team&&!o.team&&o.to===r.department)))throw new Error('Two names were swapped. Please rename them one at a time.');
 return {structure:next,renames};
}
/** How a person is stored after the renames. The database does the same in `save_company`. */
export const renamed=(m:Member,renames:readonly Rename[]):Member=>renames.reduce((p,r)=>r.team?p.department===r.department&&p.team===r.team||!p.team&&p.department===r.team?{...p,department:r.department,team:r.to}:p:p.department===r.department?{...p,department:r.to}:p,m);
/** Muting or removing someone who is in the office: people one is responsible for, or who are on a floor one manages. */
export const mayModerate=(s:Structure,a:Access,target:{email:string;role:string;department:string;floor:FloorId})=>opensPanel(a)&&a.can.includes('moderate')&&target.email!==a.email&&target.role!=='owner'&&(a.role==='owner'||!isLeader(target.role))&&(responsible(s,a,target.department)||a.managedFloors.includes(target.floor));
/** Reports about somebody go to those responsible for them. */
export const readsReports=(s:Structure,a:Access,department:string|undefined)=>opensPanel(a)&&a.can.includes('reports')&&(a.wide||department!==undefined&&responsible(s,a,department));
/** What everyone in the company may see: the departments and teams, by name. */
export const outlineOf=(s:Structure)=>s.departments.map(d=>({name:d.name,floor:d.floor,teams:d.teams.map(t=>t.name)}));
