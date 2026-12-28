import {accessOf,changePerson,changeStructure,newStructure,officeRole,outlineOf,renamed,sees,type Access,type Member,type Structure} from '../shared/company';
import {companyName,companySlug,COMPANIES,HOME_COMPANY,type CompanyEntry} from '../shared/companies';
import type {CompanySource,CompanyView} from './AdminConsole';
/** A made-up company for the local preview and the showroom, with the real rules. Nothing leaves the page. ?preview-role=owner, head, floor, smm or member shows it as that person sees it. */
export const PREVIEW_ROLES={owner:'owner',head:'head',floor:'floor-manager',smm:'smm',member:'poster'} as const;
export type PreviewRole=keyof typeof PREVIEW_ROLES;
const ME='you@example.com';
const person=(name:string,department:string,role='member',more:Partial<Member>={}):Member=>({email:`${name.toLowerCase().replace(/[^a-z]/g,'')}@example.com`,name,approved:true,role,department,floors:[],managedFloors:[],wide:false,...more});
export class PreviewCompany implements CompanySource{
 private structure:Structure=newStructure();private version=1;private people:Member[];
 private entries:CompanyEntry[]=[{id:HOME_COMPANY,name:companyName(COMPANIES[0]),listed:true,people:15,owners:[ME]},{id:'sample-agency',name:'Sample Agency',listed:false,people:1,owners:['boss@example.com']}];
 constructor(private as:PreviewRole='owner',/** Seen by people from outside: another name, and no page about companies. */private showroom=false){
  const [sm,sales,hr,it]=this.structure.departments.map(d=>d.name),role=PREVIEW_ROLES[as];
  this.people=[
   {email:ME,name:'',approved:true,role,department:as==='owner'?'':sm,floors:['3'],managedFloors:as==='floor'?['3','4']:[],wide:false},
   person('Ana',sm,'smm',{floors:['3'],wide:true}),person('Ben',sm,'smm',{floors:['3']}),person('Cara',sm,'editor',{floors:['3']}),person('Dino',sm,'poster',{floors:['3']}),person('Elle',sm,'csm',{floors:['3']}),person('Finn',sm,'rnd',{floors:['3'],approved:false}),person('Mia',sm,'sm-qa',{floors:['3','4']}),
   person('Gail',sales,'head',{floors:['4']}),person('Hugo',sales,'member',{floors:['4']}),person('Iris',sales,'member',{floors:['3','4']}),
   person('Ruth',hr,'floor-manager',{floors:['2'],managedFloors:['2']}),person('Theo',hr,'member',{floors:['2']}),
   person('Ines',it,'head',{floors:['1']}),person('Omar',it,'engineering',{floors:['1']}),person('Pia',it,'it-help-desk',{floors:['1','3']}),
   person('Jo','','member',{approved:false,requested:true}),person('Kai','','member',{approved:false,requested:true}),
  ];
 }
 /** You, as the rest of the office sees you. */
 get me():Access{return accessOf(this.structure,this.people.find(p=>p.email===ME)!);}
 get player(){const a=this.me;return {role:officeRole(a),can:a.can,title:a.title,department:a.department||'Team',approved:true,floors:a.floors,managedFloors:a.managedFloors};}
 get outline(){return outlineOf(this.structure);}
 private get view():CompanyView{const me=this.me;return structuredClone({company:this.showroom?{id:'your-company',name:'Your Company'}:{id:HOME_COMPANY,name:companyName(COMPANIES[0])},runsApp:this.as==='owner'&&!this.showroom,structure:this.structure,version:this.version,me,people:this.people.filter(p=>sees(this.structure,me,p))});}
 async load(){return this.view;}
 async person(d:Record<string,unknown>){const i=this.people.findIndex(p=>p.email===String(d.email).trim().toLowerCase()),next=changePerson(this.structure,this.me,i<0?null:this.people[i],d);if(i<0)this.people.push(next);else this.people[i]={...next,name:this.people[i].name};return this.view;}
 async save(d:{structure:Structure;version:number}){if(d.version!==this.version)throw new Error('Someone just changed the company. Have another look and try again.');const {structure,renames}=changeStructure(this.structure,this.me,d.structure,this.people);this.structure=structure;this.version++;this.people=this.people.map(p=>renamed(p,renames));return this.view;}
 async companies(d:Record<string,unknown>){
  const owner=String(d.owner??'').trim().toLowerCase(),entry=this.entries.find(e=>e.id===d.id);
  if(d.action==='add'){const name=String(d.name).trim(),id=companySlug(name);if(this.entries.some(e=>e.id===id))throw new Error(`There already is a company called ${name}.`);this.entries.push({id,name,listed:false,people:1,owners:[owner]});}
  if(d.action==='list'&&entry)entry.listed=d.listed===true;if(d.action==='owner'&&entry){entry.owners.push(owner);entry.people++;}
  return structuredClone(this.entries);
 }
}
