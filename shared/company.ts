import {FLOOR_IDS,type FloorId} from './building.js';
import {ALL,OPEN_PERMISSIONS,PERMISSIONS,type Permission} from './permissions.js';
export * from './permissions.js';
import type {Role} from './world.js';
/**
 * How a company is organised, and who may do what: departments, each with its own roles, and the people in them. The same
 * rules run on the server (which decides) and in the console and the local preview (which only show what is possible).
 * Every company has its own copy; nothing in here is about one company in particular.
 */
export const OFFICE_FLOORS=FLOOR_IDS.filter(f=>f!=='G');
/** The roles every company has. Only these open the admin console; `owner` and these are given by an owner alone. */
export const LEADERS=['head','floor-manager','smm'] as const;
export type Leader=typeof LEADERS[number];
export const isLeader=(role:string):role is Leader=>(LEADERS as readonly string[]).includes(role);
export const BUILT_IN:Record<Leader|'owner'|'member',{name:string;about:string}>={
 owner:{name:'Owner',about:'Everything, in the whole company.'},
 head:{name:'Department Head',about:'Runs their own department: its people and its roles.'},
 'floor-manager':{name:'Floor Manager',about:'Runs the departments on the floors they manage.'},
 smm:{name:'Social Media Manager',about:'Runs the social media department.'},
 member:{name:'Member',about:'In the department, without a specific role yet.'},
};
export type Department={id:string;name:string;floor:FloorId};
/** A role that belongs to one department. Administrators make and change these themselves. */
export type CustomRole={id:string;name:string;/** A department's id. */department:string;can:Permission[]};
export type Structure={departments:Department[];roles:CustomRole[];leaders:Record<Leader,Permission[]>};
/** Social media managers only exist in this department. */
const SOCIAL='social-media';
export const leadersOf=(d:Department)=>LEADERS.filter(l=>l!=='smm'||d.id===SOCIAL);
export const rolesOf=(s:Structure,d:Department)=>s.roles.filter(r=>r.department===d.id);
const role=(department:string,id:string,name:string,can:Permission[]=[]):CustomRole=>({id,name,department,can});
/** What a company starts with: the building as it stands. */
export const newStructure=():Structure=>({
 departments:[
  {id:SOCIAL,name:'Social Media / Marketing',floor:'3'},
  {id:'sales',name:'Sales / Chatting',floor:'4'},
  {id:'hr',name:'Admin / HR',floor:'2'},
  {id:'it',name:'IT / Engineering',floor:'1'},
 ],
 roles:[
  role(SOCIAL,'csm','Creator Support Member (CSM)'),role(SOCIAL,'editor','Editor'),role(SOCIAL,'sm-qa','Quality Assurance (QA)'),role(SOCIAL,'poster','Poster'),role(SOCIAL,'rnd','Research & Development (R&D)'),
  role('sales','sales-qa','Sales QA'),role('sales','sales-rep','Sales Representative'),role('sales','sales-trainee','Sales Trainee'),
  role('hr','operations-manager','Operations Manager',['tasks-assign']),role('hr','operations-assistant','Operations / HR Assistant'),role('hr','executive-assistant','Executive Assistant'),role('hr','human-resources','Human Resources'),role('hr','admin-hr','Admin / HR'),role('hr','finance-admin','Finance & Admin'),role('hr','bookkeeping','Bookkeeping'),role('hr','security','Security'),role('hr','maintenance','Maintenance'),role('hr','custodian','Custodian'),role('hr','roving-custodian','Roving Custodian'),
  role('it','it-help-desk','IT Help Desk'),role('it','systems-admin-assistant','Systems Admin Assistant / QA Tester'),role('it','engineering','Engineering & Development'),role('it','lead-engineer','Lead Software Engineer',['tasks-assign']),role('it','software-engineer','Software Engineer'),
 ],
 leaders:{
  head:['approve','assign','moderate','structure','roles','rooms','tasks-assign'],
  'floor-manager':['approve','assign','moderate','structure','roles','rooms','tasks-assign'],
  smm:['approve','assign','moderate','structure','roles','links','every-floor','rooms','tasks-assign'],
 },
});
const text=(v:unknown,max=48)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const list=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const cleanCan=(v:unknown,open=false)=>ALL.filter(p=>Array.isArray(v)&&v.includes(p)&&(!open||OPEN_PERMISSIONS.includes(p)));
const builtIn=Object.entries(BUILT_IN).map(([id,b])=>({id,name:b.name}));
/** Whatever arrives, from a browser or the database, comes out of here well-formed or not at all. */
export function cleanStructure(value:unknown):Structure{
 const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>,base=newStructure();
 if(!Array.isArray(v.departments))return base;
 const ids=(items:{id:string}[])=>{if(items.some(i=>!/^[a-z0-9-]{1,40}$/.test(i.id))||new Set(items.map(i=>i.id)).size<items.length)throw new Error('The company could not be read. Please open the console again.');};
 const names=(what:string,items:{name:string}[],most:number,where='')=>{
  if(items.length>most)throw new Error(`That is more ${what} than fit (${most}).`);
  if(items.some(i=>!i.name))throw new Error(`Every one of the ${what} needs a name.`);
  const all=items.map(i=>i.name.toLowerCase()),twice=items.find((i,n)=>all.indexOf(i.name.toLowerCase())!==n);if(twice)throw new Error(`There are two ${what} called “${twice.name}”${where}.`);
 };
 const departments=list(v.departments).map(d=>({id:String(d.id),name:text(d.name),floor:OFFICE_FLOORS.find(f=>f===d.floor)??OFFICE_FLOORS[0]}));
 ids(departments);names('departments',departments,30);if(!departments.length)throw new Error('A company needs at least one department.');
 // Roles go with their department.
 const roles=list(v.roles).map(r=>({id:String(r.id),name:text(r.name),department:String(r.department),can:cleanCan(r.can,true)})).filter(r=>departments.some(d=>d.id===r.department));
 ids([...builtIn,...roles]);for(const d of departments)names('roles',[...builtIn,...roles.filter(r=>r.department===d.id)],builtIn.length+40,` in ${d.name}`);
 const l=(v.leaders&&typeof v.leaders==='object'?v.leaders:{}) as Record<string,unknown>;
 return {departments,roles,leaders:Object.fromEntries(LEADERS.map(k=>[k,Array.isArray(l[k])?cleanCan(l[k]):base.leaders[k]])) as Structure['leaders']};
}

/** One person in a company, as stored. `role` is a built-in role or the id of one of their department's. */
export type Member={email:string;name?:string;approved:boolean;role:string;department:string;floors:FloorId[];managedFloors:FloorId[];/** Responsible for the whole company instead of a department or floor. */wide:boolean;/** Asked for access and is still waiting. */requested?:boolean};
/** What somebody may do, worked out from their role. */
export type Access={email:string;approved:boolean;role:string;title:string;department:string;floors:FloorId[];/** The floors they are responsible for. */managedFloors:FloorId[];can:Permission[];wide:boolean};
export const departmentNamed=(s:Structure,name:string)=>s.departments.find(d=>d.name===name);
/** Somebody's own role. One that belongs to another department does not count. */
const customRole=(s:Structure,id:string,department:string)=>s.roles.find(r=>r.id===id&&r.department===departmentNamed(s,department)?.id);
export const roleName=(s:Structure,id:string)=>BUILT_IN[id as Leader]?.name??s.roles.find(r=>r.id===id)?.name??BUILT_IN.member.name;
const floors=(...all:(readonly FloorId[]|undefined)[])=>OFFICE_FLOORS.filter(f=>all.some(a=>a?.includes(f)));
export function accessOf(s:Structure,m:Member):Access{
 const custom=customRole(s,m.role,m.department),owner=m.role==='owner',leader=isLeader(m.role);
 const role=owner||leader||custom?m.role:'member',can=!m.approved?[]:owner?[...ALL]:leader?s.leaders[m.role as Leader]:custom?.can??[];
 const wide=owner||leader&&m.wide,home=departmentNamed(s,m.department)?.floor;
 const managed=wide?[...OFFICE_FLOORS]:role==='floor-manager'?floors(m.managedFloors):home&&(leader||can.includes('rooms'))?[home]:[];
 return {email:m.email,approved:m.approved,role,title:roleName(s,role),department:m.department,floors:!m.approved?[]:can.includes('every-floor')?[...OFFICE_FLOORS]:floors(m.floors,role==='floor-manager'?m.managedFloors:[]),managedFloors:managed,can:[...can],wide};
}
/** The three levels the office itself knows. */
export const officeRole=(a:Pick<Access,'role'>):Role=>a.role==='owner'?'owner':isLeader(a.role)?'administrator':'member';

/** Something this person is not allowed to do. The text is shown to them. */
export class NotAllowed extends Error {}
export const opensPanel=(a:Pick<Access,'approved'|'role'>)=>a.approved&&(a.role==='owner'||isLeader(a.role));
/** The departments somebody is responsible for. A floor manager: those on the floors they manage. */
export const domain=(s:Structure,a:Access)=>s.departments.filter(d=>a.wide||opensPanel(a)&&(a.role==='floor-manager'?a.managedFloors.includes(d.floor):d.name===a.department));
const responsible=(s:Structure,a:Access,department:string)=>a.wide||domain(s,a).some(d=>d.name===department);
/** Waiting at the door and not in any department yet: anyone who lets people in can take them. */
const unplaced=(s:Structure,m:Member)=>!m.approved&&!departmentNamed(s,m.department);
export const sees=(s:Structure,a:Access,m:Member)=>m.email===a.email||responsible(s,a,m.department)||unplaced(s,m)&&a.can.includes('approve');
/** Whether somebody may change this person at all. Leaders and owners are an owner's business; nobody changes themselves. */
export const mayChange=(s:Structure,a:Access,m:Member)=>opensPanel(a)&&m.email!==a.email&&m.role!=='owner'&&(a.role==='owner'||!isLeader(m.role))&&(a.can.includes('approve')||a.can.includes('assign'))&&(responsible(s,a,m.department)||unplaced(s,m));
/** The roles somebody may give in a department: never one that can do more than they can. */
export function rolesToGive(s:Structure,a:Access,department:string):{id:string;name:string}[]{
 const d=departmentNamed(s,department);if(!d)return [];
 return [...a.role==='owner'?leadersOf(d).map(id=>({id:id as string,name:BUILT_IN[id].name})):[],...rolesOf(s,d).filter(r=>r.can.every(p=>a.can.includes(p))),{id:'member',name:BUILT_IN.member.name}];
}
/** The roles somebody may change or remove. */
export const mayEditRole=(s:Structure,a:Access,r:CustomRole)=>a.can.includes('roles')&&(a.wide||domain(s,a).some(d=>d.id===r.department))&&r.can.every(p=>a.can.includes(p));
/** The floors somebody may open for others. */
export const floorsToGive=(s:Structure,a:Access)=>a.wide?[...OFFICE_FLOORS]:floors(a.managedFloors,domain(s,a).map(d=>d.floor));
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** One change to a person. Gives back how they should be stored, or says why not. */
export function changePerson(s:Structure,a:Access,before:Member|null,wanted:Record<string,unknown>):Member{
 const email=text(wanted.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Enter a valid email address.');
 const old:Member=before??{email,approved:false,role:'member',department:'',floors:[],managedFloors:[],wide:false};
 if(!opensPanel(a))throw new NotAllowed('Administrator access required.');
 if(email===a.email)throw new NotAllowed('You cannot change your own access.');
 if(old.role==='owner')throw new NotAllowed('An owner’s access cannot be changed here.');
 if(isLeader(old.role)&&a.role!=='owner')throw new NotAllowed('Only an owner can change department heads, floor managers and social media managers.');
 if(!mayChange(s,a,old))throw new NotAllowed('This person is in another part of the company.');
 const known=Boolean(departmentNamed(s,old.department)),approved=wanted.approved===undefined?old.approved:wanted.approved===true;
 if(approved!==old.approved&&!a.can.includes('approve'))throw new NotAllowed('You cannot let people in or take their access away.');
 // Only taking access away: everything else stays as it was, for when they come back.
 if(!approved&&old.approved)return {...old,approved:false,requested:false};
 const role=text(wanted.role??old.role,40)||'member',department=text(wanted.department??old.department),home=departmentNamed(s,department);if(!home)throw new Error('Choose a department.');
 if(!responsible(s,a,department))throw new NotAllowed('You can only place people in your own part of the company.');
 const moved=role!==old.role||department!==old.department;
 if(moved&&!rolesToGive(s,a,department).some(r=>r.id===role)){
  if(a.role!=='owner'&&(role==='owner'||isLeader(role)))throw new NotAllowed('Only an owner can make someone a department head, floor manager or social media manager.');
  if(role==='owner')throw new NotAllowed('You cannot give that role.');
  if(!isLeader(role)&&s.roles.find(r=>r.id===role)?.department===home.id)throw new NotAllowed('That role may do more than you may yourself, so you cannot give it.');
  throw new Error(`Choose a role of ${home.name}.`);
 }
 // Floors out of reach of the one who changes it stay as they are.
 const reach=floorsToGive(s,a),asked=Array.isArray(wanted.floors)?wanted.floors as FloorId[]:before&&known?old.floors:[home.floor];
 const managedFloors=role!=='floor-manager'?[]:floors(Array.isArray(wanted.managedFloors)?wanted.managedFloors as FloorId[]:old.managedFloors);
 if(role==='floor-manager'&&!managedFloors.length)throw new Error('Choose at least one floor for a floor manager.');
 const open=OFFICE_FLOORS.filter(f=>managedFloors.includes(f)||(reach.includes(f)?asked.includes(f):old.floors.includes(f)));
 const next:Member={email,approved,role,department,floors:open,managedFloors,wide:a.role==='owner'&&isLeader(role)?(wanted.wide===undefined?old.wide:wanted.wide===true):false,requested:approved?false:old.requested};
 const newcomer=!known&&role==='member'&&same(open,[home.floor]);
 if(!a.can.includes('assign')&&!newcomer&&!same([role,department,open],[old.role,old.department,floors(old.floors)]))throw new NotAllowed('You cannot change roles, departments or floors.');
 return next;
}

/** A room can be kept for a department, or for one role in it: this is how the second is written down. */
export const roleInDepartment=(department:string,role:string)=>`${department} · ${role}`;
/** Something got another name. People (their department) and rooms kept for the old name move along. */
export type Rename={from:string;to:string;people:boolean};
/** Changes to departments, roles and permissions. `people` is everyone in the company, to protect what is in use. */
export function changeStructure(s:Structure,a:Access,wanted:unknown,people:readonly Member[]):{structure:Structure;renames:Rename[]}{
 if(!opensPanel(a))throw new NotAllowed('Administrator access required.');
 if(!wanted||typeof wanted!=='object'||!Array.isArray((wanted as Structure).departments))throw new Error('The company could not be read. Please open the console again.');
 const next=cleanStructure(wanted),mine=new Set(domain(s,a).map(d=>d.id));
 if(!same(s.departments,next.departments)&&!(a.wide&&a.can.includes('structure')))throw new NotAllowed('Departments can only be changed with company-wide access.');
 if(!same(s.leaders,next.leaders)&&a.role!=='owner')throw new NotAllowed('Only an owner can change what department heads, floor managers and social media managers may do.');
 for(const id of new Set([...s.roles,...next.roles].map(r=>r.id))){const old=s.roles.find(r=>r.id===id),now=next.roles.find(r=>r.id===id);if(same(old,now))continue;
  if(!a.can.includes('roles'))throw new NotAllowed('You cannot create or change roles.');
  for(const r of [old,now])if(r){if(!a.wide&&!mine.has(r.department))throw new NotAllowed('You can only create and change roles in your own department.');const more=r.can.find(p=>!a.can.includes(p));if(more)throw new NotAllowed(`“${PERMISSIONS.find(p=>p.id===more)!.name}” is more than you may do yourself, so you cannot give it to others.`);}
  if(old&&now&&old.department!==now.department)throw new Error('A role stays in its department. Create a new one instead.');}
 const inUse=(n:number,what:string)=>{if(n)throw new Error(`${what} still has ${n===1?'one person':`${n} people`}. Move them first.`);};
 for(const d of s.departments)if(!next.departments.some(n=>n.id===d.id))inUse(people.filter(m=>m.department===d.name).length,d.name);
 for(const r of s.roles)if(!next.roles.some(n=>n.id===r.id))inUse(people.filter(m=>m.role===r.id).length,`The role “${r.name}”`);
 const renames:Rename[]=[];
 for(const d of s.departments){const now=next.departments.find(n=>n.id===d.id);if(!now)continue;
  for(const r of rolesOf(s,d)){const to=next.roles.find(n=>n.id===r.id);if(to&&(to.name!==r.name||now.name!==d.name))renames.push({from:roleInDepartment(d.name,r.name),to:roleInDepartment(now.name,to.name),people:false});}
  if(now.name!==d.name)renames.push({from:d.name,to:now.name,people:true});}
 // Two that swap names would chase each other through the list of people.
 if(renames.some(r=>renames.some(o=>o!==r&&o.to===r.from)))throw new Error('Two names were swapped. Please rename them one at a time.');
 return {structure:next,renames};
}
/** How a person is stored after the renames. The database does the same in `save_company`. */
export const renamed=(m:Member,renames:readonly Rename[]):Member=>{const r=renames.find(r=>r.people&&r.from===m.department);return r?{...m,department:r.to}:m;};
/** Muting or removing someone who is in the office: people one is responsible for, or who are on a floor one manages. */
export const mayModerate=(s:Structure,a:Access,target:{email:string;role:string;department:string;floor:FloorId})=>opensPanel(a)&&a.can.includes('moderate')&&target.email!==a.email&&target.role!=='owner'&&(a.role==='owner'||!isLeader(target.role))&&(responsible(s,a,target.department)||a.managedFloors.includes(target.floor));
/** What everyone in the company may see: the departments and their roles, by name. */
export const outlineOf=(s:Structure)=>s.departments.map(d=>({name:d.name,floor:d.floor,roles:[...leadersOf(d).map(l=>BUILT_IN[l].name),...rolesOf(s,d).map(r=>r.name)]}));
