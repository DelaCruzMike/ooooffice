import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canModerate,companyView,mayReadReport,MemoryCompany,savePerson,saveStructure} from '../server/company';
import {companyOf,HOME_COMPANY,memberOf,officeAccess,rememberCompany,rowOf,type Identity} from '../server/services';
import {MemoryReports,reportsFor} from '../server/reports';
import {newStructure,type Member} from '../shared/company';
import {DEFAULT_AVATAR} from '../shared/world';

const IT='IT Department',SM='Social Media / Marketing';
const person=(name:string,role:string,department:string,more:Partial<Member>={}):Member=>({email:`${name}@x.test`,approved:true,role,department,team:'',floors:['3'],managedFloors:[],wide:false,requested:false,...more});
const people=[person('boss','owner',''),person('ina','head',IT,{floors:['1']}),person('omar','member',IT,{floors:['1']}),person('ana','smm',SM,{wide:true}),person('dino','member',SM),person('jo','member','',{approved:false,floors:[],requested:true})];
const setup=()=>{rememberCompany({id:HOME_COMPANY,name:'Test company',structure:newStructure(),version:1});return new MemoryCompany(new Map(people.map(p=>[p.email,{...p}])));};
const who=async(store:MemoryCompany,name:string):Promise<Identity>=>{const m=(await store.person(`${name}@x.test`))!.member;return {id:name,email:m.email,name,avatar:DEFAULT_AVATAR,...officeAccess(HOME_COMPANY,(await companyOf(HOME_COMPANY)).structure,m)};};

test('nobody gets to see the address of someone they are not responsible for',async()=>{
 const store=setup(),seen=async(name:string)=>(await companyView(store,await who(store,name))).people.map(p=>p.email.split('@')[0]).sort().join(' ');
 assert.equal(await seen('boss'),'ana boss dino ina jo omar');assert.equal(await seen('ana'),'ana boss dino ina jo omar');assert.equal(await seen('ina'),'ina jo omar');
 await assert.rejects(seen('dino'),/Administrator access/);await assert.rejects(seen('jo'),/Administrator access/);
});

test('changes are saved, checked on the server, and count from then on',async()=>{
 const store=setup();await savePerson(store,await who(store,'ina'),{email:'JO@x.test',approved:true,department:IT,team:'IT Employees'});
 const jo=await who(store,'jo');assert.deepEqual([jo.approved,jo.department,jo.team,jo.floors,jo.role],[true,IT,'IT Employees',['1'],'member']);
 await assert.rejects(savePerson(store,await who(store,'ina'),{email:'dino@x.test',approved:false}),/another part/);await assert.rejects(savePerson(store,await who(store,'omar'),{email:'jo@x.test',approved:false}),/Administrator access/);
 store.person=async email=>({company:'some-other-company',member:person('x','member',IT,{email})});await assert.rejects(savePerson(store,await officeIdentity(),{email:'x@x.test',department:IT}),/another company/);
 async function officeIdentity(){return who(setup(),'boss');}
});

test('two administrators changing the company at once: the second has another look',async()=>{
 const store=setup(),boss=await who(store,'boss'),x=newStructure();x.departments[0].name='Tech';
 await saveStructure(store,boss,{structure:x,version:1});assert.equal((await companyOf(HOME_COMPANY)).version,2);assert.equal((await who(store,'omar')).department,'Tech','people come along');assert.equal((await who(store,'ina')).access!.managedFloors.join(),'1');
 await assert.rejects(saveStructure(store,boss,{structure:newStructure(),version:1}),/Someone just changed/);await assert.rejects(saveStructure(store,boss,{structure:{},version:2}),/could not be read/);assert.equal((await companyOf(HOME_COMPANY)).structure.departments[0].name,'Tech');
 store.saveStructure=async()=>null;await assert.rejects(saveStructure(store,boss,{structure:newStructure(),version:2}),/Someone just changed/);setup();
});

test('reports and muting follow the same lines',async()=>{
 const store=setup(),reports=new MemoryReports(),about=(name:string)=>({by:'someone@x.test',byName:'S',about:`${name}@x.test`,aboutName:name,reason:'Spam or a scam',details:'',message:''});for(const n of ['dino','ana','boss'])await reports.add(about(n));
 const read=async(name:string)=>(await reportsFor(reports,await who(store,name))).map(r=>r.aboutName).join(' ');assert.equal(await read('boss'),'dino ana');assert.equal(await read('ana'),'dino boss');assert.equal(await read('dino'),'');
 assert.equal(await mayReadReport(await who(store,'ina'),'omar@x.test',IT),true);assert.equal(await mayReadReport(await who(store,'ina'),'dino@x.test',SM),false);assert.equal(await mayReadReport(await who(store,'ina'),'ina@x.test',IT),false);
 assert.equal(await canModerate(await who(store,'ina'),await who(store,'dino'),'3'),false);assert.equal(await canModerate(await who(store,'ina'),await who(store,'dino'),'1'),true);assert.equal(await canModerate(await who(store,'ana'),await who(store,'ina'),'1'),false);await assert.rejects(canModerate(await who(store,'omar'),await who(store,'dino'),'1'),/Administrator access/);
 assert.equal(await canModerate(await who(store,'boss'),{...await who(store,'dino'),company:'some-other-company'},'3'),false);
});

test('the version of the server before this one still understands everybody, and the other way round',()=>{
 for(const [role,level] of [['owner','owner'],['smm','administrator'],['head','member'],['floor-manager','member'],['member','member'],['a1b2c3','member']]){const m=person('p',role,IT,{managedFloors:role==='floor-manager'?['1']:[]}),row=rowOf(HOME_COMPANY,m);assert.equal(row.role,level);assert.deepEqual(memberOf(row),m,role);}
 // Changed by the older version while the newer columns stayed behind.
 assert.equal(memberOf({email:'a',role:'administrator',company_role:'member'}).role,'smm');assert.equal(memberOf({email:'a',role:'member',company_role:'smm',company_wide:true}).role,'member');assert.equal(memberOf({email:'a',role:'owner',company_role:'member'}).role,'owner');assert.equal(memberOf({email:'a',role:'member',company_role:'owner'}).role,'member');
 assert.equal(memberOf({email:'a'}).approved,false);
});

test('every administration route is behind the panel and its own permission; tables stay closed to browsers',()=>{
 const index=readFileSync('server/index.ts','utf8'),gate=index.indexOf("app.use('/api/admin'");for(const m of index.matchAll(/app\.(get|post)\('\/api\/admin/g))assert.ok(m.index!>gate);assert.match(index,/admin\/links'[\s\S]{0,80}needs\(req, 'links'\)/);assert.match(index,/admin\/participant'[\s\S]{0,400}canModerate/);
 const sql=readFileSync('supabase/migrations/20261227090000_company_admin.sql','utf8');assert.match(sql,/alter table public\.companies enable row level security/);assert.match(sql,/revoke all on public\.companies from anon, authenticated/);assert.match(sql,/revoke all on function public\.save_company\(text, jsonb, integer, jsonb\) from public, anon, authenticated/);assert.doesNotMatch(sql,/@/,'no addresses in a public repository');
});
