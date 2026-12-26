import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {COMPANIES,companyName,requestedCompany} from '../shared/companies';
import {floorConfig} from '../shared/building';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR} from '../shared/world';
import {LocalPreview,PREVIEW_ID} from '../src/preview';
import {rememberCompany,takeCompany} from '../src/company-entry';
const second={...COMPANIES[0],id:'another'};
test('companies: known ones are let in, made-up ones are not, and an old page is only assumed while there is one company',()=>{
 assert.equal(companyName(COMPANIES[0]),'Creator Support PH OPC');
 assert.equal(requestedCompany('creator-support-ph')?.id,'creator-support-ph');
 for(const id of ['nope','',null,7,{}])assert.equal(requestedCompany(id),undefined,String(id));
 assert.equal(requestedCompany(undefined)?.id,'creator-support-ph');assert.equal(requestedCompany(undefined,[...COMPANIES,second]),undefined,'with two companies nobody is guessed into one');
 for(const c of COMPANIES)assert.ok(existsSync('public/'+c.logo),c.logo);
});
test('the lift refuses visitors, by button and on foot, and takes approved people',()=>{
 for(const approved of [false,true]){
  const e=new OfficeEngine(true);e.add('a','a','A',DEFAULT_AVATAR,'member','Team');const p=e.players.get('a')!,landing=floorConfig('G').landing;let refused=0;e.liftRefused=()=>{refused++;};
  Object.assign(p,{floor:'G',approved,floors:approved?['3']:[],x:landing.x,z:landing.z+1.2,room:'G:hallway'});
  e.action('a','elevator:enter',{});assert.equal(p.inElevator,approved,'button');if(approved)continue;
  for(let i=0;i<40;i++){e.input('a',{x:0,z:-1} as never);e.tick(.05);}
  assert.equal(p.inElevator,false,'on foot');assert.ok(refused>0,'the page is told, so it can offer the login');
  e.action('a','elevator:call',{});assert.deepEqual(e.elevator.state.queue,[],'a visitor cannot call it either');
 }
});
test('without a login you are a visitor in the lobby; the lift is what asks for your company',()=>{
 const visitor=new LocalPreview();assert.equal(visitor.me.floor,'G');assert.equal(visitor.me.approved,false);
 const landing=floorConfig('G').landing;Object.assign(visitor.me,{x:landing.x,z:landing.z+1.2});for(let i=0;i<40;i++)visitor.step(.05,{x:0,z:-1} as never);
 assert.equal(visitor.me.inElevator,false);assert.equal(visitor.askedForLift,true);
 visitor.action('elevator:enter',{});visitor.action('elevator:select',{floor:'3'});assert.equal(visitor.snapshot.players.find(p=>p.id===PREVIEW_ID)!.floor,'G');
 assert.equal(new LocalPreview(undefined,{member:true}).me.approved,true);
});
test('the company picked before going to Google is used once on return, and forgotten after a while',()=>{
 const store=new Map<string,string>(),now=Date.now;(globalThis as {sessionStorage?:unknown}).sessionStorage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v),removeItem:(k:string)=>void store.delete(k)};
 try{assert.equal(takeCompany(),null);rememberCompany('creator-support-ph');assert.equal(takeCompany(),'creator-support-ph');assert.equal(takeCompany(),null,'only once');
  rememberCompany('creator-support-ph');Date.now=()=>now()+11*60000;assert.equal(takeCompany(),null,'too old');
 }finally{Date.now=now;delete (globalThis as {sessionStorage?:unknown}).sessionStorage;}
});
