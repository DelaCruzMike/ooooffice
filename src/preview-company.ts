import {accessOf,changePerson,changeStructure,newStructure,officeRole,renamed,sees,type Access,type Member,type Structure} from '../shared/company';
import type {CompanySource,CompanyView} from './CompanyAdmin';
/** A made-up company for the local preview, with the real rules. Nothing leaves the page. ?preview-role=owner, head, floor, smm or member shows it as that person sees it. */
export const PREVIEW_ROLES={owner:'owner',head:'head',floor:'floor-manager',smm:'smm',member:'member'} as const;
export type PreviewRole=keyof typeof PREVIEW_ROLES;
const ME='you@example.com';
const person=(name:string,department:string,team:string,role='member',more:Partial<Member>={}):Member=>({email:`${name.toLowerCase().replace(/[^a-z]/g,'')}@example.com`,name,approved:true,role,department,team,floors:[],managedFloors:[],wide:false,...more});
export class PreviewCompany implements CompanySource{
 private structure:Structure={...newStructure(),roles:[{id:'coordinator',name:'Shift coordinator',department:'',can:['tasks','tasks-assign']},{id:'studio',name:'Studio lead',department:'social-media',can:['rooms']}]};
 private version=1;private people:Member[];
 constructor(as:PreviewRole='owner'){
  const [it,hr,sm,sales]=this.structure.departments.map(d=>d.name),role=PREVIEW_ROLES[as];
  this.people=[
   {email:ME,name:'You',approved:true,role,department:as==='owner'?'':sm,team:'',floors:['3'],managedFloors:as==='floor'?['3','4']:[],wide:false},
   person('Ines',it,'','head',{floors:['1']}),person('Omar',it,'Engineering & Developers','member',{floors:['1']}),person('Pia',it,'IT Employees','member',{floors:['1','3']}),
   person('Ruth',hr,'','floor-manager',{floors:['2'],managedFloors:['2']}),person('Theo',hr,'Recruitment','member',{floors:['2']}),
   person('Ana',sm,'Social Media Managers','smm',{floors:['3'],wide:true}),person('Ben',sm,'Social Media Managers','smm',{floors:['3']}),person('Cara',sm,'Editors','studio',{floors:['3']}),person('Dino',sm,'Posters','member',{floors:['3']}),person('Elle',sm,'Posters','coordinator',{floors:['3']}),person('Finn',sm,'Creator Support','member',{floors:['3'],approved:false}),
   person('Gail',sales,'','head',{floors:['4']}),person('Hugo',sales,'Production','member',{floors:['4']}),person('Iris',sales,'Quality Assurance','member',{floors:['3','4']}),
   person('Jo','','','member',{approved:false,requested:true}),person('Kai','','','member',{approved:false,requested:true}),
  ];
 }
 /** You, as the rest of the office sees you. */
 get me():Access{return accessOf(this.structure,this.people.find(p=>p.email===ME)!);}
 get player(){const a=this.me;return {role:officeRole(a),can:a.can,title:a.title,department:a.department||'Team',team:a.team,approved:true,floors:a.floors,managedFloors:a.managedFloors};}
 get outline(){return this.structure.departments;}
 private get view():CompanyView{const me=this.me;return structuredClone({company:{id:'creator-support-ph',name:'Creator Support PH OPC'},structure:this.structure,version:this.version,me,people:this.people.filter(p=>sees(this.structure,me,p))});}
 async load(){return this.view;}
 async person(d:Record<string,unknown>){const i=this.people.findIndex(p=>p.email===String(d.email).trim().toLowerCase()),next=changePerson(this.structure,this.me,i<0?null:this.people[i],d);if(i<0)this.people.push(next);else this.people[i]={...next,name:this.people[i].name};return this.view;}
 async save(d:{structure:Structure;version:number}){if(d.version!==this.version)throw new Error('Someone just changed the company. Have another look and try again.');const {structure,renames}=changeStructure(this.structure,this.me,d.structure,this.people);this.structure=structure;this.version++;this.people=this.people.map(p=>renamed(p,renames));return this.view;}
}
