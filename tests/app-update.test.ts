import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {findUpdate,readRelease} from '../src/app-update';
test('update pop-up: a newer website first, then a newer installation file, and nothing for everybody else',()=>{
 const live={build:'b2',apk:3};
 assert.deepEqual(findUpdate({build:'b1',app:0},live),{kind:'website',id:'b2'});
 assert.deepEqual(findUpdate({build:'b1',app:2},live),{kind:'website',id:'b2'},'the website is updated first');
 assert.deepEqual(findUpdate({build:'b2',app:2},live),{kind:'app',id:'app-3'});
 assert.equal(findUpdate({build:'b2',app:3},live),null,'up to date');assert.equal(findUpdate({build:'b2',app:4},live),null,'never backwards');
 assert.equal(findUpdate({build:'b2',app:0},live),null,'in a browser there is no app to update');
 assert.equal(findUpdate({build:'b2',app:2},{build:'b2',apk:0}),null,'no installation file in this release');
 assert.equal(findUpdate({build:'b1',app:1},null),null,'offline');
});
test('update pop-up: a half-published or strange version.json is ignored',()=>{
 for(const v of [null,undefined,'x',{},{build:''},{build:5}])assert.equal(readRelease(v),null);
 assert.deepEqual(readRelease({build:'b'}),{build:'b',apk:0});assert.deepEqual(readRelease({build:'b',apk:-1}),{build:'b',apk:0});assert.deepEqual(readRelease({build:'b',apk:2,more:1}),{build:'b',apk:2});
});
test('ooooffice.org/app: every part the page script needs is on the page, and it runs no scripts written into the page',()=>{
 const page=readFileSync('public/app.html','utf8'),script=readFileSync('public/app-page.js','utf8');
 for(const [,id] of script.matchAll(/\$\('([a-z-]+)'\)/g))assert.ok(page.includes(`id="${id}"`),id);
 for(const id of ['install-android','install-computer'])assert.ok(page.includes(`id="${id}"`),id);
 for(const d of ['android','iphone','computer'])assert.ok(page.includes(`data-for="${d}"`),d);
 assert.ok(!/<script(?![^>]*src=)/.test(page));for(const [,file] of page.matchAll(/(?:src|href)="((?!https?:|ooooffice\.apk|\.\/)[^"#]+)"/g))assert.ok(existsSync(`public/${file}`),file);
 assert.match(readFileSync('android/version.txt','utf8').trim(),/^[1-9]\d*$/);
});
