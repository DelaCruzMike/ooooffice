import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Client} from '@colyseus/core';
import {changeCompanies,enterCompany,lobbyList,MemoryBook} from '../server/companies';
import {canModerate,companyView,MemoryCompany,savePerson} from '../server/company';
import {OfficeRoom} from '../server/OfficeRoom';
import {companyOf,configKey,officeAccess,rememberCompany,voiceRoom,type Identity} from '../server/services';
import {HOME_COMPANY} from '../shared/companies';
import {newStructure,type Member} from '../shared/company';
import {DEFAULT_AVATAR} from '../shared/world';
const SM='Social Media / Marketing',OTHER='other-agency';
const person=(name:string,role:string,department:string,more:Partial<Member>={}):Member=>({email:`${name}@x.test`,approved:true,role,department,floors:['3'],managedFloors:[],wide:false,requested:false,...more});
function setup(){
 const members=new Map([person('boss','owner',''),person('ana','smm',SM,{wide:true}),person('dino','member',SM),person('jo','member','',{approved:false}),person('gone','smm',SM,{approved:false}),person('zoe','owner',''),person('zed','member',SM)].map(p=>[p.email,p])),of=new Map<string,string>([...members.keys()].map(e=>[e,/^z/.test(e)?OTHER:HOME_COMPANY]));
 for(const id of [HOME_COMPANY,OTHER])rememberCompany({id,name:id,structure:newStructure(),version:1});
 const book=new MemoryBook([{id:HOME_COMPANY,name:'Home',listed:true},{id:OTHER,name:'Other Agency',listed:false}],members,of),store=new MemoryCompany(members,of);
 const who=async(name:string,runsApp=false):Promise<Identity>=>{const p=await store.person(`${name}@x.test`),base={id:name,email:`${name}@x.test`,name,avatar:DEFAULT_AVATAR,runsApp};
  return p?{...base,...officeAccess(p.company,(await companyOf(p.company)).structure,p.member)}:{...base,role:'member',department:'',approved:false,floors:[],managedFloors:[]};};
 return {members,of,book,store,who};
}
test('everybody gets into their own company only; newcomers wait at the door they picked',async()=>{
 const {book,who,of,members}=setup();
 assert.equal((await enterCompany(book,await who('dino'),HOME_COMPANY)).approved,true);
 for(const name of ['dino','boss','zed'])await assert.rejects(enterCompany(book,await who(name),name==='zed'?HOME_COMPANY:OTHER),/does not belong to/,name);
 await assert.rejects(enterCompany(book,await who('gone'),OTHER),/does not belong to/,'whoever ran a company is not moved by themselves');
 await assert.rejects(enterCompany(book,await who('dino'),'nope'),/no office here/);await assert.rejects(enterCompany(book,await who('dino'),undefined),/Choose your company/);
 const fresh=await enterCompany(book,await who('newbie'),OTHER);assert.deepEqual([fresh.company,fresh.approved,of.get('newbie@x.test'),members.get('newbie@x.test')!.approved],[OTHER,false,OTHER,false]);
 assert.equal((await enterCompany(book,await who('jo'),OTHER)).approved,false);assert.equal(of.get('jo@x.test'),OTHER,'still waiting, so free to pick another');
});
test('an administrator sees, invites and mutes only in their own company',async()=>{
 const {store,who,book,of}=setup(),names=async(n:string)=>(await companyView(store,await who(n))).people.map(p=>p.email.split('@')[0]).sort().join(' ');
 assert.equal(await names('boss'),'ana boss dino gone jo');assert.equal(await names('zoe'),'zed zoe');
 await assert.rejects(savePerson(store,await who('zoe'),{email:'dino@x.test',approved:false}),/another company/);await assert.rejects(savePerson(store,await who('zoe'),{email:'gone@x.test',department:SM,role:'member'}),/another company/);
 assert.equal(await canModerate(await who('zoe'),await who('dino'),'3'),false);assert.equal(await canModerate(await who('zoe'),await who('zed'),'3'),true);
 await enterCompany(book,await who('newbie'),HOME_COMPANY);await savePerson(store,await who('zoe'),{email:'newbie@x.test',approved:true,department:SM,role:'member',floors:['3']});assert.equal(of.get('newbie@x.test'),OTHER,'picked the wrong door, invited by the right company');
});
test('an office refuses somebody of another company, also when they move while inside',async()=>{
 const {who}=setup(),room=new OfficeRoom();room.company=OTHER;let removed='';
 const client=(id:string)=>({sessionId:id,send:(t:string,m:unknown)=>{if(t==='removed')removed=String(m);},leave:()=>{}}) as unknown as Client;
 let now=await who('dino');room.identityResolver=async()=>now;
 await assert.rejects(room.onJoin(client('a'),{},{identity:now,token:'t'}),/another company/);assert.equal(room.engine.players.size,0);
 now=await who('zed');await room.onJoin(client('b'),{},{identity:now,token:'t'});assert.equal(room.engine.players.size,1);
 now={...now,company:HOME_COMPANY};await room.revalidate();assert.equal(room.engine.players.size,0,'moved to another company: out');void removed;
});
test('voice channels, rooms and links of two companies can never be the same',()=>{
 assert.equal(configKey(HOME_COMPANY,'links'),'links','as it was before');assert.equal(voiceRoom(HOME_COMPANY,'3:proximity:v0'),'ooooffice-3:proximity:v0');
 const zones=['3:proximity:v0','3:private:qa:v1','commons'],names=[HOME_COMPANY,OTHER,'3','other'].flatMap(c=>zones.map(z=>voiceRoom(c,z)));assert.equal(new Set(names).size,names.length);
 assert.equal(configKey(OTHER,'room:qa'),'other-agency/room:qa');assert.ok(!configKey(OTHER,'room:qa').startsWith('room:'),'not read by the first company');
});
test('only the owner of the app adds companies; the list gives away no staff',async()=>{
 const {book,who,of}=setup(),me=await who('boss',true);
 for(const name of ['boss','ana','zoe'])for(const body of [{},{action:'add',name:'X',owner:'x@x.test'},{action:'list',id:OTHER,listed:true}])await assert.rejects(changeCompanies(book,await who(name),body),/Only the owner of Ooooffice/,name);
 const list=await changeCompanies(book,me,{});assert.deepEqual(list.map(c=>[c.id,c.people,c.owners.join()]),[[HOME_COMPANY,3,'boss@x.test'],[OTHER,2,'zoe@x.test']]);
 const next=await changeCompanies(book,me,{action:'add',name:' Third   Agency ',owner:'Tia@X.test'});assert.deepEqual(next.at(-1),{id:'third-agency',name:'Third Agency',listed:false,people:1,owners:['tia@x.test']});
 await assert.rejects(changeCompanies(book,me,{action:'add',name:'Third agency',owner:'t@x.test'}),/already is a company/);await assert.rejects(changeCompanies(book,me,{action:'add',name:'Fourth',owner:'dino@x.test'}),/another company/);assert.ok(!(await book.known()).some(c=>c.id==='fourth'),'both or neither');
 await assert.rejects(changeCompanies(book,me,{action:'add',name:'Fifth',owner:'nobody'}),/valid email/);await assert.rejects(changeCompanies(book,me,{action:'add',name:'???',owner:'t@x.test'}),/name/);await assert.rejects(changeCompanies(book,me,{action:'owner',id:HOME_COMPANY,owner:'t@x.test'}),/Members/);
 await assert.rejects(changeCompanies(book,me,{action:'owner',id:OTHER,owner:'ana@x.test'}),/another company/);assert.equal(of.get('ana@x.test'),HOME_COMPANY);
 assert.deepEqual((await lobbyList(book)).map(c=>c.id),[HOME_COMPANY],'still being set up');assert.deepEqual((await lobbyList(book,OTHER)).at(-1),{id:OTHER,name:'Other Agency'},'with its own link');
 await changeCompanies(book,me,{action:'list',id:OTHER,listed:true});assert.deepEqual((await lobbyList(book)).map(c=>c.id),[HOME_COMPANY,OTHER]);assert.deepEqual(Object.keys((await lobbyList(book))[0]),['id','name']);
});
test('every route works on the office of whoever is asking, and the new database functions stay closed to browsers',()=>{
 const index=readFileSync('server/index.ts','utf8');assert.doesNotMatch(index,/import \{[^}]*\boffice\b[^}]*\} from '\.\/OfficeRoom/);for(const m of index.matchAll(/key:\s*('[^']+'|[a-z]\w*\()/g))assert.equal(m[1],'configKey(',m[0]);
 assert.ok(index.indexOf("'/api/admin/companies'")>index.indexOf("app.use('/api/admin'"));
 const sql=readFileSync('supabase/migrations/20261229090000_more_companies.sql','utf8');for(const f of ['add_company_owner(text, text)','add_company(text, text, text)','save_company(text, jsonb, integer, jsonb)'])assert.ok(sql.includes(`revoke all on function public.${f} from public, anon, authenticated;`),f);assert.doesNotMatch(sql,/@/,'no addresses in a public repository');assert.doesNotMatch(sql,/security definer/);
});
test('tasks, shifts and recurring tasks of a company never leave it',()=>{
 const code=readFileSync('server/tasks.ts','utf8'),asks=[...code.matchAll(/\.from\((?:'(\w+)'|table)\)[^;]*;/g)];assert.ok(asks.length>12);
 // The history of one task is asked for by its number, after the task itself was found in this company.
 for(const [ask,table] of asks)if(table!=='task_log')assert.ok(ask.includes('company: this.company')||ask.includes("eq('company', this.company)"),ask);
 assert.ok(code.includes("eq('tasks.company', this.company)"));assert.match(readFileSync('shared/task-board.ts','utf8'),/if \(!task \|\| !maySee\(task, me, people\)\) throw[^;]*;\n  const events = await store\.events/);
});
test('the preview of the page about companies works, and the showroom has none and shows no real company',async()=>{
 const {PreviewCompany}=await import('../src/preview-company');
 const mine=new PreviewCompany(),view=await mine.load();assert.equal(view.runsApp,true);assert.equal((await mine.companies({action:'add',name:'Sunny Side Agency',owner:'tia@example.com'})).at(-1)!.id,'sunny-side-agency');assert.equal((await new PreviewCompany('head').load()).runsApp,false);
 const shown=await new PreviewCompany('owner',true).load();assert.equal(shown.runsApp,false);assert.ok(!JSON.stringify(shown).includes('Creator Support PH'));assert.ok(shown.people.every(p=>p.email.endsWith('@example.com')));
});
