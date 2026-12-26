import type {Role} from './world.js';
/** What people may do in a company. Who gets what is decided by their role: see company.ts. */
/** `leaders`: only useful in the administration panel, so only the roles that open it can have it. */
export const PERMISSIONS=[
 {id:'approve',group:'People',name:'Let people in',about:'Approve someone who is waiting, or take their access away.',leaders:true},
 {id:'assign',group:'People',name:'Set roles, teams and floors',about:'For the people they are responsible for.',leaders:true},
 {id:'moderate',group:'People',name:'Mute or remove people',about:'For the people in the office right now.',leaders:true},
 {id:'reports',group:'People',name:'Read reports',about:'What colleagues have reported.',leaders:true},
 {id:'structure',group:'Company',name:'Edit teams',about:'In their own department. With company-wide access: departments too.',leaders:true},
 {id:'roles',group:'Company',name:'Create roles',about:'Never with more than they may do themselves.',leaders:true},
 {id:'links',group:'Company',name:'Edit work links',about:'The links on the desks.',leaders:true},
 {id:'every-floor',group:'Office',name:'Enter every floor and room',about:'Also rooms that are kept for one department.',leaders:false},
 {id:'rooms',group:'Office',name:'Manage rooms on their floors',about:'Name, who may enter, voice, doors.',leaders:false},
 {id:'tasks',group:'Work',name:'Use the task dashboard',about:'See and do their own tasks, and hand them over.',leaders:false},
 {id:'tasks-assign',group:'Work',name:'Hand out and check tasks',about:'Create tasks for others, check them and close them.',leaders:false},
] as const;
export type Permission=typeof PERMISSIONS[number]['id'];
export const ALL:readonly Permission[]=PERMISSIONS.map(p=>p.id);
export const OPEN_PERMISSIONS:readonly Permission[]=PERMISSIONS.filter(p=>!p.leaders).map(p=>p.id);
/** May they? People from before permissions existed (tests, the local preview) go by their level. */
export const may=(p:{role:Role;can?:Permission[];approved?:boolean},permission:Permission)=>p.approved!==false&&(p.can?p.can.includes(permission):p.role==='owner'||p.role==='administrator'&&permission!=='tasks-assign');
