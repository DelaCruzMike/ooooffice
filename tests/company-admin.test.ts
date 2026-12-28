import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accessOf,ALL,BUILT_IN,changePerson,changeStructure,cleanStructure,floorsToGive,LEADERS,leadersOf,may,mayChange,mayEditRole,mayModerate,newStructure,NotAllowed,opensPanel,outlineOf,renamed,roleInDepartment,rolesOf,rolesToGive,sees,type Member,type Permission,type Structure} from '../shared/company';
import {mayEnter,mayManageFloor} from '../shared/building';
import {DEFAULT_AVATAR,entrance,ROOMS} from '../shared/world';
import {OfficeEngine} from '../shared/engine';
import {cleanRoomSettings} from '../shared/room-settings';
import {mayAssignTasks,mayUseTasks} from '../shared/tasks';

const IT='IT / Engineering',HR='Admin / HR',SM='Social Media / Marketing',SALES='Sales / Chatting';
const person=(email:string,role='member',department=SM,more:Partial<Member>={}):Member=>({email:email+'@x.test',approved:true,role,department,floors:['3'],managedFloors:[],wide:false,...more});
const base=():Structure=>{const s=newStructure();s.roles.push({id:'coord',name:'Task coordinator',department:'hr',can:['every-floor','tasks-assign']},{id:'qa-lead',name:'QA lead',department:'social-media',can:['rooms']});return s;};
const s=base(),as=(m:Member,x=s)=>accessOf(x,m),change=(f:(x:Structure)=>void)=>{const x=structuredClone(s);f(x);return x;};
const owner=as(person('boss','owner','')),head=as(person('head','head',IT,{floors:['1']})),floor=as(person('floor','floor-manager',HR,{floors:['2'],managedFloors:['1','2']})),smm=as(person('smm','smm')),wide=as(person('wide','smm',SM,{wide:true})),member=as(person('mem')),coord=as(person('coord','coord',HR,{floors:['2']}));
const refuses=(run:()=>unknown,why:RegExp)=>assert.throws(run,(e:Error)=>e instanceof NotAllowed&&why.test(e.message));

test('four departments to begin with, each with its own roles',()=>{
 assert.deepEqual(outlineOf(newStructure()).map(d=>[d.name,d.floor]),[[SM,'3'],[SALES,'4'],[HR,'2'],[IT,'1']]);
 const names=(name:string)=>{const d=s.departments.find(d=>d.name===name)!;return rolesOf(newStructure(),d).map(r=>r.name);};
 assert.deepEqual(names(SM),['Creator Support Member (CSM)','Editor','Quality Assurance (QA)','Poster','Research & Development (R&D)']);assert.deepEqual(names(IT),['IT Help Desk','Systems Admin Assistant / QA Tester','Engineering & Development','Lead Software Engineer','Software Engineer']);assert.deepEqual(names(SALES),['Sales QA','Sales Representative','Sales Trainee']);assert.equal(names(HR).length,11);
 assert.deepEqual(s.departments.map(d=>leadersOf(d).includes('smm')),[true,false,false,false],'social media managers belong to one department');
 // The same name may exist in two departments, never twice in one.
 assert.ok(cleanStructure(change(x=>x.roles.push({id:'e2',name:'Editor',department:'sales',can:[]}))));assert.throws(()=>cleanStructure(change(x=>x.roles.push({id:'e2',name:' editor ',department:'social-media',can:[]}))),/two roles called .* in Social Media/);
});

test('only owners, department heads, floor managers and social media managers open the console',()=>{
 for(const a of [owner,head,floor,smm,wide])assert.ok(opensPanel(a),a.role);for(const a of [member,coord])assert.equal(opensPanel(a),false);
 assert.equal(opensPanel(as(person('gone','head',IT,{approved:false}))),false,'without access, nothing');assert.deepEqual(as(person('gone','owner','',{approved:false})).can,[]);
 // A made-up role never carries what belongs in the console, whatever is sent.
 const x=cleanStructure(change(x=>x.roles=[{id:'sneaky',name:'Sneaky',department:'it',can:[...ALL,'fly'] as Permission[]}]));assert.deepEqual(x.roles[0].can,['every-floor','rooms','tasks-assign']);
 for(const odd of [person('odd','no-such-role'),person('odd','coord',SM)]){assert.deepEqual(as(odd).can,[],'a role that is gone, or of another department, is a plain member');assert.equal(as(odd).title,'Member');}
});

test('everyone sees and changes only the people they are responsible for',()=>{
 const it=person('i','member',IT),hr=person('h','member',HR),sm=person('s'),sales=person('c','member',SALES),waiting=person('w','member','Team',{approved:false,floors:[]});
 const can=(a:typeof owner)=>[it,hr,sm,sales,waiting].map(m=>[sees(s,a,m),mayChange(s,a,m)]).map(([x,y])=>{assert.equal(x,y);return x?1:0;}).join('');
 assert.equal(can(owner),'11111');assert.equal(can(wide),'11111');assert.equal(can(head),'10001');assert.equal(can(floor),'11001');assert.equal(can(smm),'00101');assert.equal(can(member),'00000');assert.equal(can(coord),'00000');
 for(const a of [head,floor,smm,wide])assert.equal(mayChange(s,a,person('other','head',a.department)),false,'leaders are an owner’s business');
 assert.ok(mayChange(s,owner,person('other','head',IT)));assert.equal(mayChange(s,owner,person('boss2','owner','')),false);assert.equal(mayChange(s,owner,person('boss')),false,'nobody changes themselves');
});

test('letting someone in, moving them and taking access away',()=>{
 const waiting=person('new','member','Team',{approved:false,floors:[],requested:true});
 const inn=changePerson(s,head,waiting,{email:waiting.email,approved:true,department:IT,role:'it-help-desk',floors:['1']});
 assert.deepEqual(inn,{...waiting,approved:true,requested:false,department:IT,floors:['1'],managedFloors:[],wide:false,role:'it-help-desk'});assert.equal(as(inn).title,'IT Help Desk');
 assert.equal(changePerson(s,head,null,{email:' New2@X.test ',approved:true,department:IT}).email,'new2@x.test');assert.deepEqual(changePerson(s,head,null,{email:'n@x.test',approved:true,department:IT}).floors,['1'],'their department’s floor by itself');
 refuses(()=>changePerson(s,head,waiting,{email:waiting.email,approved:true,department:HR}),/own part/);
 refuses(()=>changePerson(s,head,person('h','member',HR),{email:'h@x.test',approved:false}),/another part/);
 assert.throws(()=>changePerson(s,owner,waiting,{email:waiting.email,approved:true,department:'Moon base'}),/Choose a department/);assert.throws(()=>changePerson(s,owner,waiting,{email:waiting.email,approved:true,department:IT,role:'poster'}),/Choose a role of IT/);assert.throws(()=>changePerson(s,owner,null,{email:'nonsense',department:IT}),/valid email/);
 const out=changePerson(s,head,inn,{email:inn.email,approved:false,role:'member'});assert.equal(out.approved,false);assert.equal(out.role,'it-help-desk','how they were is kept for when they come back');
});

test('nobody can give away more than they have: leaders, company-wide access, floors, roles',()=>{
 const it=person('i','member',IT,{floors:['1','4']}),hr=person('h','member',HR);
 for(const role of ['owner',...LEADERS])for(const a of [head,wide,floor])refuses(()=>changePerson(s,a,it,{email:it.email,role,managedFloors:['1']}),/Only an owner/);
 refuses(()=>changePerson(s,owner,it,{email:it.email,role:'owner'}),/cannot give that role/);assert.throws(()=>changePerson(s,owner,it,{email:it.email,role:'smm'}),/Choose a role of IT/,'no social media manager in IT');
 refuses(()=>changePerson(s,floor,hr,{email:hr.email,role:'coord'}),/more than you may yourself/);assert.equal(changePerson(s,owner,hr,{email:hr.email,role:'coord'}).role,'coord');
 assert.equal(changePerson(s,owner,it,{email:it.email,role:'head',wide:true}).wide,true);assert.equal(changePerson(s,wide,it,{email:it.email,wide:true}).wide,false);assert.equal(changePerson(s,owner,hr,{email:hr.email,role:'coord',wide:true}).wide,false,'only for leaders');
 // Floor 4 was given by somebody else: a head of IT can neither add floors elsewhere nor take that one away.
 assert.deepEqual(changePerson(s,head,it,{email:it.email,floors:['1','2','3']}).floors,['1','4']);assert.deepEqual(changePerson(s,owner,it,{email:it.email,floors:['2','G','9']}).floors,['2']);
 assert.throws(()=>changePerson(s,owner,it,{email:it.email,role:'floor-manager'}),/at least one floor/);const fm=changePerson(s,owner,it,{email:it.email,role:'floor-manager',floors:[],managedFloors:['2']});assert.deepEqual([fm.floors,fm.managedFloors],[['2'],['2']],'they can enter what they manage');
 assert.deepEqual(changePerson(s,owner,fm,{email:it.email,role:'member'}).managedFloors,[]);
 const own=['csm','editor','sm-qa','poster','rnd'];
 assert.deepEqual(rolesToGive(s,owner,SM).map(r=>r.id),[...LEADERS,...own,'qa-lead','member']);assert.deepEqual(rolesToGive(s,head,IT).map(r=>r.id),['it-help-desk','systems-admin-assistant','engineering','lead-engineer','software-engineer','member']);assert.deepEqual(rolesToGive(s,smm,SM).map(r=>r.id),[...own,'qa-lead','member']);assert.ok(!rolesToGive(s,floor,HR).map(r=>r.id).includes('coord'),'no role that goes further than their own');
 assert.deepEqual(floorsToGive(s,head),['1']);assert.deepEqual(floorsToGive(s,floor),['1','2']);assert.deepEqual(floorsToGive(s,wide),['1','2','3','4']);
 // Another department needs another role when this one belongs to the old one.
 const qa=person('q','qa-lead');assert.throws(()=>changePerson(s,owner,qa,{email:qa.email,department:IT}),/Choose a role of IT/);assert.equal(changePerson(s,owner,qa,{email:qa.email,department:IT,role:'member'}).department,IT);
});

test('approving without assigning, and the other way round',()=>{
 const x=base();x.leaders.head=['approve'];const a=as(person('head','head',IT),x),waiting=person('w','member','',{approved:false,floors:[]});
 assert.equal(changePerson(x,a,waiting,{email:waiting.email,approved:true,department:IT}).approved,true);const it=person('i','member',IT,{floors:['1']});refuses(()=>changePerson(x,a,it,{email:it.email,role:'engineering'}),/cannot change roles/);
 x.leaders.head=['assign'];const b=as(person('head','head',IT),x);refuses(()=>changePerson(x,b,it,{email:it.email,approved:false}),/cannot let people in/);assert.equal(changePerson(x,b,it,{email:it.email,role:'engineering'}).role,'engineering');
});

test('departments: only with company-wide access, and never while somebody is in one',()=>{
 const people=[person('p','poster'),person('q','qa-lead')],dep=change(x=>x.departments.push({id:'legal',name:'Legal',floor:'2'}));
 for(const a of [owner,wide])assert.equal(changeStructure(s,a,dep,people).structure.departments.length,5);for(const a of [head,floor,smm])refuses(()=>changeStructure(s,a,dep,people),/company-wide/);refuses(()=>changeStructure(s,member,dep,people),/Administrator/);
 assert.throws(()=>changeStructure(s,owner,change(x=>x.departments.splice(0,1)),people),/still has 2 people/);
 const less=changeStructure(s,owner,change(x=>x.departments.splice(3,1)),people).structure;assert.equal(less.departments.length,3);assert.equal(less.roles.some(r=>r.department==='it'),false,'its roles go along');
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.departments[1].name=' it /  engineering ';}),people),/two departments/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.departments[1].name='  ';}),people),/needs a name/);
 for(const junk of [null,{},'x',{departments:'x'}])assert.throws(()=>changeStructure(s,owner,junk,people),/could not be read/,'nonsense never resets a company');
});

test('a department head adds and edits the roles of their own department, within their own limits',()=>{
 const add=(can:Permission[],department='it')=>change(x=>x.roles.push({id:'new',name:'New role',department,can})),role=(id:string)=>s.roles.find(r=>r.id===id)!;
 const more=changeStructure(s,head,add(['rooms']),[]).structure;assert.equal(more.roles.at(-1)!.name,'New role');assert.ok(rolesToGive(more,head,IT).some(r=>r.id==='new'),'and can give it right away');
 assert.equal(changeStructure(s,head,change(x=>{x.roles.find(r=>r.id==='it-help-desk')!.name='Service Desk';}),[person('i','it-help-desk',IT)]).structure.roles.find(r=>r.id==='it-help-desk')!.name,'Service Desk');
 refuses(()=>changeStructure(s,head,add(['every-floor']),[]),/more than you may do/);assert.ok(changeStructure(s,head,add(['tasks-assign']),[]),'a team lead who hands out tasks');for(const d of ['hr','social-media'])refuses(()=>changeStructure(s,head,add([],d),[]),/own department/);refuses(()=>changeStructure(s,member,add([],'social-media'),[]),/Administrator/);
 assert.ok(changeStructure(s,floor,add([],'hr'),[]));assert.ok(changeStructure(s,smm,add(['tasks-assign'],'social-media'),[]));
 refuses(()=>changeStructure(s,floor,change(x=>{x.roles=x.roles.filter(r=>r.id!=='coord');}),[]),/more than you may do/);assert.deepEqual([head,floor,smm,wide,owner,member].map(a=>[mayEditRole(s,a,role('it-help-desk')),mayEditRole(s,a,role('coord'))].map(Number).join('')),['10','10','00','11','11','00']);
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles=x.roles.filter(r=>r.id!=='coord');}),[person('c','coord',HR)]),/one person/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles.at(-1)!.department='it';}),[]),/stays in its department/);
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles[0].name='Department head';}),[]),/two roles/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles[0].id='owner';}),[]),/could not be read/);
 for(const a of [head,wide])refuses(()=>changeStructure(s,a,change(x=>{x.leaders.head=[...ALL];}),[]),/Only an owner/);assert.equal(changeStructure(s,owner,change(x=>{x.leaders.head=x.leaders.head.filter(p=>p!=='tasks-assign');}),[]).structure.leaders.head.includes('tasks-assign'),false,'an owner can take it away again');
});

test('a new name for a department or role takes its people and rooms along',()=>{
 const only=(f:(x:Structure)=>void)=>changeStructure(newStructure(),owner,(()=>{const x=newStructure();f(x);return x;})(),[]);
 assert.deepEqual(only(x=>{x.roles.find(r=>r.id==='poster')!.name='Publisher';}).renames,[{from:roleInDepartment(SM,'Poster'),to:roleInDepartment(SM,'Publisher'),people:false}]);
 const {renames,structure}=only(x=>{x.departments[3].name='Tech';});assert.deepEqual(renames,[...rolesOf(s,s.departments[3]).map(r=>({from:`${IT} · ${r.name}`,to:`Tech · ${r.name}`,people:false})),{from:IT,to:'Tech',people:true}]);
 const moved=renamed(person('p','engineering',IT),renames);assert.deepEqual([moved.department,moved.role],['Tech','engineering']);assert.equal(accessOf(structure,moved).title,'Engineering & Development');assert.equal(renamed(person('q'),renames).department,SM);
 assert.throws(()=>only(x=>{x.departments[0].name=SALES;x.departments[1].name=SM;}),/one at a time/);
 // The database does the same in one go.
 const sql=readFileSync('supabase/migrations/20261227090000_company_admin.sql','utf8');for(const part of ['version = expected',"'{department}'"])assert.ok(sql.includes(part),part);
});

test('in the office: floors, rooms and tasks follow the permissions',()=>{
 const e=new OfficeEngine(),put=(id:string,a:typeof owner)=>Object.assign(e.add(id,id,id,DEFAULT_AVATAR,a.role==='owner'?'owner':opensPanel(a)?'administrator':'member',a.department),{approved:a.approved,floors:a.floors,managedFloors:a.managedFloors,can:a.can,title:a.title});
 const h=put('h',head),f=put('f',floor),w=put('w',wide),c=put('c',coord),m=put('m',member);
 assert.deepEqual((['1','2','3','4'] as const).map(x=>[h,f,w,c,m].map(p=>mayEnter(p,x)?1:0).join('')),['11110','01110','00111','00110'],'a department head is no longer everywhere at home');
 assert.deepEqual((['1','2','3'] as const).map(x=>[h,f,w,c,m].map(p=>mayManageFloor(p,x)?1:0).join('')),['11100','01100','00100']);
 assert.ok([h,f,w,c,m].every(p=>mayUseTasks(p)),'anyone can be given a task');assert.equal(mayUseTasks({approved:false}),false);assert.deepEqual([h,f,w,c,m].map(p=>mayAssignTasks(p)),[true,true,true,true,false]);
 // A room kept for one role: that role, whoever manages the floor, and those who may go everywhere.
 const room=ROOMS.find(r=>r.id==='social')!,door=entrance(room),kept=cleanRoomSettings('social',{access:'department',department:roleInDepartment(SM,'Poster')});e.roomSettings.social=kept;assert.equal(kept.department,`${SM} · Poster`);
 const enters=(a:typeof owner)=>{const id='x'+e.players.size,p=put(id,a);Object.assign(p,{floor:'3',x:door.x,z:door.z+(room.side==='south'?.6:-.6),room:'3:hallway'});for(let i=0;i<20;i++){e.input(id,{x:0,z:room.side==='south'?-1:1});e.tick(.05);}return p.room==='social';};
 assert.equal(enters(member),false);assert.equal(enters(as(person('p','editor'))),false);assert.equal(enters(as(person('p','poster'))),true);assert.equal(enters(wide),true);assert.equal(enters(as(person('q','qa-lead'))),true,'manages rooms on this floor');assert.equal(enters(smm),true);
 e.roomSettings.social=cleanRoomSettings('social',{access:'department',department:SM});assert.equal(enters(member),true,'the whole department');
});

test('muting and removing stay within reach',()=>{
 const target=(role:string,department:string,floor:'1'|'2'|'3')=>({email:'t@x.test',role,department,floor});
 assert.ok(mayModerate(s,head,target('member',IT,'3')),'their own people, anywhere');assert.ok(mayModerate(s,head,target('member',SM,'1')),'a visitor on their floor');assert.equal(mayModerate(s,head,target('member',SM,'3')),false);
 assert.equal(mayModerate(s,wide,target('smm',SM,'3')),false);assert.ok(mayModerate(s,owner,target('smm',SM,'3')));assert.equal(mayModerate(s,owner,target('owner','','3')),false);assert.equal(mayModerate(s,coord,target('member',HR,'2')),false);assert.equal(mayModerate(s,owner,{...target('member',SM,'3'),email:owner.email}),false);
});

test('nobody loses or gains anything the day this arrives',()=>{
 const x=newStructure(),admin=accessOf(x,person('a','smm',SM,{wide:true}));assert.deepEqual(admin.floors,['1','2','3','4']);for(const p of ['approve','assign','moderate','structure','roles','links','every-floor','rooms','tasks-assign'] as const)assert.ok(admin.can.includes(p),p);
 assert.deepEqual(accessOf(x,person('o','owner','Department Manager')).can,[...ALL]);for(const r of x.roles)assert.deepEqual(r.can,['lead-engineer','operations-manager'].includes(r.id)?['tasks-assign']:[],'the roles are names; two of them lead others');assert.equal(may({role:'member'},'tasks-assign'),false);
 // The database hands people roles that exist, in departments that exist.
 const sql=readFileSync('supabase/migrations/20261227090000_company_admin.sql','utf8');for(const [,role] of sql.matchAll(/when '[^']+' then '([a-z-]+)'/g))assert.ok(role in BUILT_IN||x.roles.some(r=>r.id===role),role);assert.ok(sql.includes(`'${SM}'`));
 assert.deepEqual(cleanStructure(null),newStructure());assert.deepEqual(cleanStructure(JSON.parse(JSON.stringify(s))),s,'what is saved comes back the same');assert.equal(Object.keys(BUILT_IN).length,LEADERS.length+2);
});
