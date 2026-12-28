import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {OfficeEngine} from '../shared/engine';
import {chatZone} from '../shared/chat';
import {DEFAULT_AVATAR,PROTOCOL_VERSION} from '../shared/world';
import {deleteAccount,type AccountStore} from '../server/account.js';
import type {Identity} from '../server/services.js';
const read=(f:string)=>readFileSync(f,'utf8');
const who=(id:string,role:Identity['role']='member'):Identity=>({id,email:`${id}@example.invalid`,role,name:id,department:'Team',approved:true,avatar:DEFAULT_AVATAR});

test('a chat line says whose account wrote it, so it can be hidden',()=>{
 const e=new OfficeEngine(),p=e.add('seat','account-1','Alex',DEFAULT_AVATAR,'member','Team');
 assert.equal(e.action('seat','chat',{text:'hello',zone:chatZone(p).id})?.from,'account-1');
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
});
test('the written pages say what the office does, and the store can reach account deletion',()=>{
 for(const f of ['privacy','terms','delete-account']){const html=read(`public/${f}.html`);assert.ok(html.includes('support@ooooffice.org'),f);assert.doesNotMatch(html,/<script|gmail\.com|style="/i,f);for(const [,href] of html.matchAll(/(?:href|src)="([\w./-]+)(?:#[\w-]*)?"/g))assert.ok(existsSync('public/'+href),`${f}: ${href}`);}
 // Reports were taken out: no page may promise them.
 for(const f of ['privacy','terms','delete-account'])assert.doesNotMatch(read(`public/${f}.html`),/\breport/i,f);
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
