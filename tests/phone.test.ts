import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustSharpness,drawnPixels,startSharpness,viewAngle} from '../src/sharpness';
import {readdirSync,readFileSync} from 'node:fs';
import {isPhone,TOUCH_QUERY} from '../src/device';
test('phone sharpness: a slow phone steps down and stays there, a fast one steps up, a steady 30 is left alone',()=>{
 let s=startSharpness(true,3);assert.equal(drawnPixels(s),1.25);
 for(let i=0;i<20;i++)s=adjustSharpness(s,60);assert.equal(drawnPixels(s),1.5,'low graphics stops at 1.5');
 s=adjustSharpness(s,18);assert.equal(drawnPixels(s),1.25);for(let i=0;i<20;i++)s=adjustSharpness(s,60);assert.equal(drawnPixels(s),1.25,'does not bounce back up');
 for(let i=0;i<20;i++)s=adjustSharpness(s,10);assert.equal(drawnPixels(s),.8);
 s=startSharpness(false,3);for(let i=0;i<20;i++)s=adjustSharpness(s,30);assert.equal(drawnPixels(s),1.5);
 assert.equal(drawnPixels(startSharpness(false,1)),1,'never finer than the screen');
});
test('phone view: upright screens open the camera up, wide ones are unchanged',()=>{
 assert.equal(viewAngle(16/9),.98);assert.equal(viewAngle(2.2),.98);
 const across=(a:number)=>2*Math.atan(Math.tan(viewAngle(a)/2)*a)*180/Math.PI;assert.ok(across(375/640)>45&&across(375/640)<55);assert.ok(viewAngle(.4)<=1.36);
});
test('landscape only applies to phones: not to tablets, and not to a narrow window on a computer',()=>{
 for(const [w,h] of [[375,812],[812,375],[430,932],[360,740]])assert.equal(isPhone(5,w,h),true,`${w}x${h}`);
 assert.equal(isPhone(5,768,1024),false,'tablet');assert.equal(isPhone(10,1440,900),false,'touch-screen laptop');assert.equal(isPhone(0,375,812),false,'computer');
});
test('phone or computer is decided by one rule: the style sheets and the app agree, and a wide phone that reports no finger still counts',()=>{
 assert.ok(TOUCH_QUERY.endsWith('(max-height:550px) and (orientation:landscape)'));
 const rules=readdirSync('src').filter(f=>f.endsWith('.css')).flatMap(f=>[...readFileSync(`src/${f}`,'utf8').matchAll(/@media([^{]*)\{/g)].map(m=>m[1].trim())).filter(q=>q.includes('pointer'));
 assert.ok(rules.length>4);for(const q of rules)assert.ok(q===TOUCH_QUERY||q==='not all and (pointer:coarse)',q);
});
