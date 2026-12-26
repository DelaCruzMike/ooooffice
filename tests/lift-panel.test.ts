import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR} from '../shared/world';
import {press,tap} from '../src/touch';
const rider=()=>{const e=new OfficeEngine(),p=e.add('a','a','a',DEFAULT_AVATAR,'owner','X');Object.assign(p,{floor:'G',floors:['1','2','3','4'],inElevator:true,room:'elevator'});e.elevator.state.occupants=['a'];return e;};
const run=(e:OfficeEngine,seconds:number)=>{for(let t=0;t<seconds;t+=.05)e.tick(.05);};

test('every floor answers: also while the lift moves, and the floor you are on opens the doors',()=>{
 const e=rider(),s=e.elevator.state;e.action('a','elevator:select',{floor:'2'});e.action('a','elevator:close',{});run(e,1);assert.equal(s.phase,'moving');assert.equal(s.destination,'2');
 e.action('a','elevator:select',{floor:'G'});e.action('a','elevator:select',{floor:'G'});e.action('a','elevator:select',{floor:'2'});assert.deepEqual(s.queue,['G'],'the lobby is next, once');
 run(e,4);assert.equal(s.floor,'2');run(e,12);assert.equal(s.floor,'G','then it goes back to the lobby');run(e,6);assert.equal(s.phase,'idle');
 e.action('a','elevator:select',{floor:'G'});assert.equal(s.phase,'opening');run(e,.3);e.action('a','elevator:select',{floor:'G'});run(e,.25);assert.equal(s.phase,'open','pressing again does not hold the doors up');assert.deepEqual(s.queue,[]);
});

test('a tap by any finger counts once: with a thumb on the walking stick browsers make no click of it',()=>{
 let n=0;const el={getBoundingClientRect:()=>({left:0,right:100,top:0,bottom:50})},touch=(x=50,y=20)=>({pointerType:'touch',currentTarget:el,clientX:x,clientY:y}) as never,click={currentTarget:el} as never;
 const jump=press(()=>n++);jump.onPointerDown(touch());assert.equal(n,1,'at once');jump.onClick(click);assert.equal(n,1,'the click that follows a single finger is the same tap');
 jump.onPointerDown({pointerType:'mouse',currentTarget:el} as never);assert.equal(n,1);jump.onClick(click);assert.equal(n,2,'mouse and keyboard click');
 const floor=tap(()=>n++);floor.onPointerUp(touch());assert.equal(n,3);floor.onClick(click);assert.equal(n,3);floor.onPointerUp(touch(400,20));assert.equal(n,3,'slid off the button');
});

test('the touch buttons and the lift use it',()=>{
 const app=readFileSync('src/App.tsx','utf8'),panel=readFileSync('src/BuildingPanel.tsx','utf8');
 assert.match(app,/className="touch-jump"[^>]*\{\.\.\.press\(/);assert.match(app,/touch-sprint[^>]*\{\.\.\.press\(/);assert.match(app,/touch-interact[\s\S]{0,60}\{\.\.\.press\(/);assert.match(panel,/lift-buttons[\s\S]*\{\.\.\.tap\(\(\)=>choose\(f\.id\)\)\}/);
});
