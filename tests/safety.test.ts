import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {OfficeEngine} from '../shared/engine';
import {chatZone} from '../shared/chat';
import {DEFAULT_AVATAR,PROTOCOL_VERSION} from '../shared/world';
import {REPORT_DAYS,REPORTABLE_MS} from '../shared/reports';
import {MemoryReports,RecentChat,closeReport,fileReport,reportsFor} from '../server/reports.js';
import {deleteAccount,type AccountStore} from '../server/account.js';
import type {Identity} from '../server/services.js';
const read=(f:string)=>readFileSync(f,'utf8');
const who=(id:string,role:Identity['role']='member'):Identity=>({id,email:`${id}@example.invalid`,role,name:id,department:'Team',approved:true,avatar:DEFAULT_AVATAR});

test('a chat line says whose account wrote it, so it can be hidden and reported',()=>{
 const e=new OfficeEngine(),p=e.add('seat','account-1','Alex',DEFAULT_AVATAR,'member','Team');
 assert.equal(e.action('seat','chat',{text:'hello',zone:chatZone(p).id})?.from,'account-1');
});
test('a report carries what was really said, reaches the administrators, and never the person it is about',async()=>{
 const store=new MemoryReports(),chat=new RecentChat(),now=Date.now(),ann=who('ann'),bob=who('bob','administrator'),om=who('om','owner');
 chat.add({id:'m1',email:bob.email,name:'Bob',text:'the real words',at:now});
 await fileReport(store,ann,{message:'m1',reason:'Bullying or harassment',details:' please look ',text:'made up words'},chat,()=>undefined,now);
 assert.equal(store.entries[0].message,'the real words');assert.equal(store.entries[0].details,'please look');
 assert.equal((await reportsFor(store,om)).length,1);assert.equal((await reportsFor(store,bob)).length,0,'not shown to the person it is about');
 await assert.rejects(closeReport(store,bob,1),/already closed/,'who also cannot close it');
 await closeReport(store,om,1);assert.equal((await reportsFor(store,om)).length,0);await assert.rejects(closeReport(store,om,1));
});
test('reports are refused when they make no sense, and cannot flood the administrators',async()=>{
 const store=new MemoryReports(),chat=new RecentChat(),cat=who('cat'),dan={email:'dan@example.invalid',name:'Dan'},here=(id:string)=>id==='seat-dan'?dan:id==='seat-cat'?{email:cat.email,name:'Cat'}:undefined,now=Date.now(),reason='Spam or a scam';
 for(const body of [{person:'seat-dan'},{person:'seat-dan',reason:'x'},{person:'gone',reason},{person:'seat-cat',reason},{message:'unknown',reason},{reason}])await assert.rejects(fileReport(store,cat,body,chat,here,now));
 chat.add({id:'old',email:dan.email,name:'Dan',text:'x',at:now-REPORTABLE_MS-1});assert.equal(chat.tidy(now),0,'forgotten after half an hour');await assert.rejects(fileReport(store,cat,{message:'old',reason},chat,here,now),/too old/);
 for(let i=0;i<10;i++)await fileReport(store,cat,{person:'seat-dan',reason},chat,here,now);
 await assert.rejects(fileReport(store,cat,{person:'seat-dan',reason},chat,here,now),/many reports/);assert.equal(store.entries.length,10);
 await fileReport(store,cat,{person:'seat-dan',reason},chat,here,now+3600001);
});
test('deleting an account: out of the office first, then the data, the sign-in last, and trying again finishes the job',async()=>{
 const done:string[]=[];let fail=true;
 const store:AccountStore={owners:async()=>['om@example.invalid'],forget:async(email,alias)=>{assert.match(alias,/^former-[0-9a-f-]{36}$/);done.push('forget '+email);},removeLogin:async id=>{if(fail){fail=false;throw new Error('once more');}done.push('login '+id);}};
 const leave=async()=>done.push('leave');
 await assert.rejects(deleteAccount(store,who('eve'),leave),/once more/);await deleteAccount(store,who('eve'),leave);
 assert.deepEqual(done,['leave','forget eve@example.invalid','leave','forget eve@example.invalid','login eve']);
 done.length=0;await assert.rejects(deleteAccount(store,who('om','owner'),leave),/only owner/);assert.deepEqual(done,[],'nothing happens to the last owner');
 store.owners=async()=>['om@example.invalid','om2@example.invalid'];await deleteAccount(store,who('om','owner'),leave);assert.equal(done.length,3);
});
test('the database script covers every place a person is written down, and keeps browsers out',()=>{
 const sql=read('supabase/migrations/20261226230000_accounts_and_reports.sql'),before=read('supabase/migrations/20261226190000_task_board.sql'),forget=sql.slice(sql.indexOf('function public.forget_person'));
 // Columns that hold a person: *_by, *_by_person, owner columns.
 const people=[...before.matchAll(/^  (\w*(?:_by|by_person|owner)) text/gm)].map(m=>m[1]);assert.equal(people.length,10);
 for(const c of people)assert.match(forget,new RegExp(`${c} = case when ${c} = person then alias else ${c} end`),c);
 for(const c of ['by_person','about_person','handled_by'])assert.match(forget,new RegExp(`${c} = alias[^;]*where ${c} = person`),c);
 assert.match(forget,/delete from public\.memberships where email = person/);
 assert.match(sql,/alter table public.reports enable row level security/);assert.match(sql,/revoke all on public.reports from anon, authenticated/);assert.match(sql,/revoke all on function public.forget_person\(text, text\) from public, anon, authenticated/);assert.doesNotMatch(sql,/create policy|insert into|security definer/i);
 const code=read('server/reports.ts');for(const c of ['by_person','by_name','about_person','about_name','reason','details','message','handled_at','handled_by']){assert.match(sql,new RegExp(`^  ${c} `,'m'),c);assert.ok(code.includes(c),c);}
});
test('the written pages say what the office does, and the store can reach account deletion',()=>{
 for(const f of ['privacy','terms','delete-account']){const html=read(`public/${f}.html`);assert.ok(html.includes('support@ooooffice.org'),f);assert.doesNotMatch(html,/<script|gmail\.com|style="/i,f);for(const [,href] of html.matchAll(/(?:href|src)="([\w./-]+)(?:#[\w-]*)?"/g))assert.ok(existsSync('public/'+href),`${f}: ${href}`);}
 assert.ok(read('public/privacy.html').includes(`${REPORT_DAYS} days`)&&read('public/privacy.html').includes('last half hour'));assert.equal(REPORTABLE_MS,30*60000);
 assert.ok(read('public/delete-account.html').includes('./#delete-account')&&read('src/App.tsx').includes("location.hash==='#delete-account'"));
 assert.ok(read('src/CompanyPicker.tsx').includes('you accept the'),'the rules are accepted before anyone can chat or talk');
});
test('the Android app and the website name each other',()=>{
 const gradle=read('android/app/build.gradle.kts'),manifest=read('android/app/src/main/AndroidManifest.xml'),id=gradle.match(/applicationId = "([\w.]+)"/)![1];
 assert.equal(id,'org.ooooffice.app');assert.ok(manifest.includes('android:host="ooooffice.org"')&&read('android/app/src/main/res/values/strings.xml').includes('https://ooooffice.org'));
 // Empty until Google Play shows the app's fingerprints; see android/README.md.
 const links=JSON.parse(read('public/.well-known/assetlinks.json'));assert.ok(Array.isArray(links));
 for(const l of links){assert.equal(l.target.package_name,id);assert.deepEqual(l.relation,['delegate_permission/common.handle_all_urls']);for(const f of l.target.sha256_cert_fingerprints)assert.match(f,/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);}
 // Newer versions of this step leave out folders that start with a dot, and .well-known with them.
 assert.match(read('.github/workflows/pages.yml'),/upload-pages-artifact@v3\n|include-hidden-files: true/);
 assert.ok(read('.github/workflows/pages.yml').includes(`health.protocol === ${PROTOCOL_VERSION}`));
});
