import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accessOf,ALL,BUILT_IN,changePerson,changeStructure,cleanStructure,floorsToGive,LEADERS,may,mayChange,mayModerate,newStructure,NotAllowed,opensPanel,placeOf,readsReports,renamed,rolesToGive,sees,type Member,type Permission,type Structure} from '../shared/company';
import {mayEnter,mayManageFloor} from '../shared/building';
import {DEFAULT_AVATAR,entrance,ROOMS} from '../shared/world';
import {OfficeEngine} from '../shared/engine';
import {cleanRoomSettings} from '../shared/room-settings';
import {mayAssignTasks,mayUseTasks} from '../shared/tasks';

const IT='IT Department',HR='Administration & HR',SM='Social Media / Marketing',SALES='Chatting / Sales';
const person=(email:string,role='member',department=SM,more:Partial<Member>={}):Member=>({email:email+'@x.test',approved:true,role,department,team:'',floors:['3'],managedFloors:[],wide:false,...more});
const base=():Structure=>({...newStructure(),roles:[{id:'coord',name:'Task coordinator',department:'',can:['tasks','tasks-assign']},{id:'qa-lead',name:'QA lead',department:'social-media',can:['rooms']}]});
const s=base(),as=(m:Member,x=s)=>accessOf(x,m);
const owner=as(person('boss','owner','')),head=as(person('head','head',IT,{floors:['1']})),floor=as(person('floor','floor-manager',HR,{floors:['2'],managedFloors:['1','2']})),smm=as(person('smm','smm')),wide=as(person('wide','smm',SM,{wide:true})),member=as(person('mem')),coord=as(person('coord','coord',HR,{floors:['2']}));
const refuses=(run:()=>unknown,why:RegExp)=>assert.throws(run,(e:Error)=>e instanceof NotAllowed&&why.test(e.message));

test('only owners, department heads, floor managers and social media managers open the panel',()=>{
 for(const a of [owner,head,floor,smm,wide])assert.ok(opensPanel(a),a.role);for(const a of [member,coord])assert.equal(opensPanel(a),false);
 assert.equal(opensPanel(as(person('gone','head',IT,{approved:false}))),false,'without access, nothing');assert.deepEqual(as(person('gone','owner','',{approved:false})).can,[]);
 // A made-up role never carries what belongs in the panel, whatever is sent.
 const x=cleanStructure({...base(),roles:[{id:'sneaky',name:'Sneaky',department:'',can:[...ALL,'fly']}]});assert.deepEqual(x.roles[0].can,['every-floor','rooms','tasks','tasks-assign']);
 assert.deepEqual(as(person('odd','no-such-role')).can,[],'a role that is gone is a plain member');assert.equal(as(person('odd','no-such-role')).title,'Member');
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
 const inn=changePerson(s,head,waiting,{email:waiting.email,approved:true,department:IT,team:'IT Employees',floors:['1']});
 assert.deepEqual(inn,{...waiting,approved:true,requested:false,department:IT,team:'IT Employees',floors:['1'],managedFloors:[],wide:false,role:'member'});
 assert.equal(changePerson(s,head,null,{email:' New2@X.test ',approved:true,department:IT}).email,'new2@x.test');assert.deepEqual(changePerson(s,head,null,{email:'n@x.test',approved:true,department:IT}).floors,['1'],'their department’s floor by itself');
 refuses(()=>changePerson(s,head,waiting,{email:waiting.email,approved:true,department:HR}),/own part/);
 refuses(()=>changePerson(s,head,person('h','member',HR),{email:'h@x.test',approved:false}),/another part/);
 assert.throws(()=>changePerson(s,owner,waiting,{email:waiting.email,approved:true,department:'Moon base'}),/Choose a department/);assert.throws(()=>changePerson(s,owner,waiting,{email:waiting.email,approved:true,department:IT,team:'Posters'}),/team of that department/);assert.throws(()=>changePerson(s,owner,null,{email:'nonsense',department:IT}),/valid email/);
 const out=changePerson(s,head,{...inn,role:'coord'},{email:inn.email,approved:false,role:'member'});assert.equal(out.approved,false);assert.equal(out.role,'coord','how they were is kept for when they come back');
});

test('nobody can give away more than they have: leaders, company-wide access, floors, roles',()=>{
 const it=person('i','member',IT,{floors:['1','4']});
 for(const role of ['owner',...LEADERS])for(const a of [head,wide,floor])refuses(()=>changePerson(s,a,it,{email:it.email,role,managedFloors:['1']}),/Only an owner/);
 refuses(()=>changePerson(s,owner,it,{email:it.email,role:'owner'}),/Only an owner/);
 refuses(()=>changePerson(s,head,it,{email:it.email,role:'coord'}),/cannot give/);assert.equal(changePerson(s,owner,it,{email:it.email,role:'coord'}).role,'coord');
 assert.equal(changePerson(s,owner,it,{email:it.email,role:'head',wide:true}).wide,true);assert.equal(changePerson(s,wide,it,{email:it.email,wide:true}).wide,false);assert.equal(changePerson(s,owner,it,{email:it.email,role:'coord',wide:true}).wide,false,'only for leaders');
 // Floor 4 was given by somebody else: a head of IT can neither add floors elsewhere nor take that one away.
 assert.deepEqual(changePerson(s,head,it,{email:it.email,floors:['1','2','3']}).floors,['1','4']);assert.deepEqual(changePerson(s,owner,it,{email:it.email,floors:['2','G','9']}).floors,['2']);
 assert.throws(()=>changePerson(s,owner,it,{email:it.email,role:'floor-manager'}),/at least one floor/);const fm=changePerson(s,owner,it,{email:it.email,role:'floor-manager',floors:[],managedFloors:['2']});assert.deepEqual([fm.floors,fm.managedFloors],[['2'],['2']],'they can enter what they manage');
 assert.deepEqual(changePerson(s,owner,fm,{email:it.email,role:'member'}).managedFloors,[]);
 assert.deepEqual(rolesToGive(s,owner,SM).map(r=>r.id),[...LEADERS,'member','coord','qa-lead']);assert.deepEqual(rolesToGive(s,head,IT).map(r=>r.id),['member']);assert.deepEqual(rolesToGive(s,smm,SM).map(r=>r.id),['member','qa-lead'],'no role that hands out tasks from someone who cannot');
 assert.deepEqual(floorsToGive(s,head),['1']);assert.deepEqual(floorsToGive(s,floor),['1','2']);assert.deepEqual(floorsToGive(s,wide),['1','2','3','4']);
 // Another department needs another role when this one belongs to the old one.
 const qa=person('q','qa-lead');assert.throws(()=>changePerson(s,owner,qa,{email:qa.email,department:IT}),/belongs to another department/);
});

test('approving without assigning, and the other way round',()=>{
 const x=base();x.leaders.head=['approve'];const a=as(person('head','head',IT),x),waiting=person('w','member','',{approved:false,floors:[]});
 assert.equal(changePerson(x,a,waiting,{email:waiting.email,approved:true,department:IT}).approved,true);const it=person('i','member',IT,{floors:['1']});refuses(()=>changePerson(x,a,it,{email:it.email,team:'IT Employees'}),/cannot change roles/);
 x.leaders.head=['assign'];const b=as(person('head','head',IT),x);refuses(()=>changePerson(x,b,it,{email:it.email,approved:false}),/cannot let people in/);assert.equal(changePerson(x,b,it,{email:it.email,team:'IT Employees'}).team,'IT Employees');
});

test('departments and teams: company-wide for all of it, otherwise only the teams of your own',()=>{
 const change=(f:(x:Structure)=>void)=>{const x=structuredClone(s);f(x);return x;},people=[person('p','member',SM,{team:'Posters'}),person('q','qa-lead')];
 const plus=change(x=>x.departments[0].teams.push({id:'night',name:'Night shift'}));
 for(const a of [owner,wide,head,floor])assert.equal(changeStructure(s,a,plus,people).structure.departments[0].teams.length,3,a.role);refuses(()=>changeStructure(s,smm,plus,people),/not responsible/);refuses(()=>changeStructure(s,member,plus,people),/Administrator/);
 const dep=change(x=>x.departments.push({id:'legal',name:'Legal',floor:'2',teams:[]}));assert.equal(changeStructure(s,wide,dep,people).structure.departments.length,5);refuses(()=>changeStructure(s,head,dep,people),/company-wide/);
 assert.throws(()=>changeStructure(s,owner,change(x=>x.departments.splice(2,1)),people),/still has 2 people/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.departments[2].teams=[];}),people),/Posters still has one person/);
 assert.equal(changeStructure(s,owner,change(x=>x.departments.splice(3,1)),people).structure.departments.length,3);
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.departments[1].name=' it  department ';}),people),/two departments/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.departments[1].name='  ';}),people),/needs a name/);
 for(const junk of [null,{},'x',{departments:'x'}])assert.throws(()=>changeStructure(s,owner,junk,people),/could not be read/,'nonsense never resets a company');
});

test('a new name for a department or team takes its people and rooms along',()=>{
 const x=structuredClone(s);x.departments[2].name='Social Media';x.departments[2].teams.find(t=>t.id==='posters')!.name='Publishing';x.departments[3].teams[1].name='Call review';
 const {renames,structure}=changeStructure(s,owner,x,[]);assert.deepEqual(renames,[{department:SM,team:'Posters',to:'Publishing',rooms:true},{department:SM,team:'',to:'Social Media',rooms:true},{department:SALES,team:'Quality Assurance',to:'Call review',rooms:false}],'another department still has a Quality Assurance');
 const moved=renamed(person('p','member',SM,{team:'Posters'}),renames);assert.deepEqual([moved.department,moved.team],['Social Media','Publishing']);assert.equal(accessOf(structure,moved).department,'Social Media');
 const old=renamed(person('p','member','Posters'),renames);assert.deepEqual([old.department,old.team],['Social Media','Publishing'],'also people from before there were teams');
 const swap=structuredClone(s);swap.departments[0].name=HR;swap.departments[1].name=IT;assert.throws(()=>changeStructure(s,owner,swap,[]),/one at a time/);
 // The database does the same in one go.
 const sql=readFileSync('supabase/migrations/20261227090000_company_admin.sql','utf8');for(const part of ['version = expected','team = r.new_name','department = r.new_name',"'{department}'"])assert.ok(sql.includes(part),part);
});

test('roles made by an administrator: within their own limits and their own department',()=>{
 const change=(f:(x:Structure)=>void)=>{const x=structuredClone(s);f(x);return x;},role=(can:Permission[],department='it')=>change(x=>x.roles.push({id:'new',name:'New role',department,can}));
 assert.equal(changeStructure(s,head,role(['rooms']),[]).structure.roles.length,3);refuses(()=>changeStructure(s,head,role(['tasks']),[]),/more than you may do/);refuses(()=>changeStructure(s,head,role(['rooms'],''),[]),/own department/);refuses(()=>changeStructure(s,head,role([],'hr'),[]),/own department/);
 refuses(()=>changeStructure(s,wide,role(['tasks-assign'],''),[]),/more than you may do/);assert.ok(changeStructure(s,wide,role(['tasks','every-floor'],''),[]));
 refuses(()=>changeStructure(s,smm,change(x=>{x.roles[0].can=['tasks'];}),[]),/own department/);refuses(()=>changeStructure(s,wide,change(x=>{x.roles.shift();}),[]),/more than you may do/);
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles.shift();}),[person('c','coord',HR)]),/one person/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles[0].department='it';}),[person('c','coord',HR)]),/outside/);
 assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles[0].name='Department head';}),[]),/two roles/);assert.throws(()=>changeStructure(s,owner,change(x=>{x.roles[0].id='owner';}),[]),/could not be read/);
 for(const a of [head,wide])refuses(()=>changeStructure(s,a,change(x=>{x.leaders.head=[...ALL];}),[]),/Only an owner/);assert.equal(changeStructure(s,owner,change(x=>{x.leaders.head.push('tasks-assign');}),[]).structure.leaders.head.includes('tasks'),true,'handing out tasks brings the board');
});

test('in the office: floors, rooms and tasks follow the permissions',()=>{
 const e=new OfficeEngine(),put=(id:string,a:typeof owner)=>Object.assign(e.add(id,id,id,DEFAULT_AVATAR,a.role==='owner'?'owner':opensPanel(a)?'administrator':'member',a.department),{approved:a.approved,floors:a.floors,managedFloors:a.managedFloors,can:a.can,team:a.team});
 const h=put('h',head),f=put('f',floor),w=put('w',wide),c=put('c',coord),m=put('m',member);
 assert.deepEqual((['1','2','3','4'] as const).map(x=>[h,f,w,c,m].map(p=>mayEnter(p,x)?1:0).join('')),['11100','01110','00101','00100'],'a department head is no longer everywhere at home');
 assert.deepEqual((['1','2','3'] as const).map(x=>[h,f,w,c,m].map(p=>mayManageFloor(p,x)?1:0).join('')),['11100','01100','00100']);
 assert.deepEqual([h,f,w,c,m].map(p=>mayUseTasks(p)),[false,false,true,true,false]);assert.deepEqual([h,w,c].map(p=>mayAssignTasks(p)),[false,false,true]);
 // A room kept for a team: the team, whoever manages the floor, and those who may go everywhere.
 const room=ROOMS.find(r=>r.id==='social')!,door=entrance(room);e.roomSettings.social=cleanRoomSettings('social',{access:'department',department:'Posters'});
 const enters=(a:typeof owner)=>{const id='x'+e.players.size,p=put(id,a);Object.assign(p,{floor:'3',x:door.x,z:door.z+(room.side==='south'?.6:-.6),room:'3:hallway'});for(let i=0;i<20;i++){e.input(id,{x:0,z:room.side==='south'?-1:1});e.tick(.05);}return p.room==='social';};
 assert.equal(enters(member),false);assert.equal(enters(as(person('p','member',SM,{team:'Posters'}))),true);assert.equal(enters(wide),true);assert.equal(enters(as(person('q','qa-lead'))),true,'manages rooms on this floor');assert.equal(enters(smm),true);
});

test('muting, removing and reports stay within reach',()=>{
 const target=(role:string,department:string,floor:'1'|'2'|'3')=>({email:'t@x.test',role,department,floor});
 assert.ok(mayModerate(s,head,target('member',IT,'3')),'their own people, anywhere');assert.ok(mayModerate(s,head,target('member',SM,'1')),'a visitor on their floor');assert.equal(mayModerate(s,head,target('member',SM,'3')),false);
 assert.equal(mayModerate(s,wide,target('smm',SM,'3')),false);assert.ok(mayModerate(s,owner,target('smm',SM,'3')));assert.equal(mayModerate(s,owner,target('owner','','3')),false);assert.equal(mayModerate(s,coord,target('member',HR,'2')),false);assert.equal(mayModerate(s,owner,{...target('member',SM,'3'),email:owner.email}),false);
 assert.ok(readsReports(s,owner,undefined));assert.ok(readsReports(s,head,IT));assert.equal(readsReports(s,head,SM),false);assert.equal(readsReports(s,head,undefined),false);assert.equal(readsReports(s,member,SM),false);
});

test('nobody loses or gains anything the day this arrives',()=>{
 const x=newStructure();for(const team of ['Social Media Managers','Posters'])assert.deepEqual(placeOf(x,team),{department:SM,team});
 const admin=accessOf(x,person('a','smm','Social Media Managers',{wide:true}));assert.deepEqual(admin.floors,['1','2','3','4']);for(const p of ['approve','assign','moderate','reports','links','every-floor','rooms','tasks'] as const)assert.ok(admin.can.includes(p),p);assert.equal(admin.can.includes('tasks-assign'),false,'tasks are still handed out by the owners');
 assert.deepEqual(accessOf(x,person('o','owner','Department Manager')).can,[...ALL]);assert.deepEqual(accessOf(x,person('m')).can,[]);assert.equal(may({role:'member'},'tasks'),false);
 assert.deepEqual(cleanStructure(null),newStructure());assert.deepEqual(cleanStructure(JSON.parse(JSON.stringify(s))),s,'what is saved comes back the same');assert.equal(Object.keys(BUILT_IN).length,LEADERS.length+2);
});
