import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {COMPANIES,companyFrom,companyName,companySlug,HOME_COMPANY,isCompanyId} from '../shared/companies';
import {floorConfig} from '../shared/building';
import {OfficeEngine} from '../shared/engine';
import {DEFAULT_AVATAR} from '../shared/world';
import {LocalPreview,PREVIEW_ID} from '../src/preview';
import {rememberCompany,takeCompany} from '../src/company-entry';
test('companies: the first one is written down here, others come from the server by name',()=>{
 assert.equal(companyName(COMPANIES[0]),'Creator Support PH OPC');assert.equal(HOME_COMPANY,'creator-support-ph');
 for(const id of ['',null,undefined,7,{},'Big Agency','a/room:qa','a~b','x'.repeat(41)])assert.equal(isCompanyId(id),false,String(id));
 for(const [name,id] of [['Sunny Side Agency, Inc.','sunny-side-agency-inc'],['  Señor’s Café ','senors-cafe'],['!!!',''],['A'.repeat(39)+' b','a'.repeat(39)]]){assert.equal(companySlug(name),id);if(id)assert.ok(isCompanyId(id),id);}
 assert.equal(companyFrom({id:HOME_COMPANY,name:'Something else'}),COMPANIES[0]);const other=companyFrom({id:'second',name:'Second Agency'});assert.equal(companyName(other),'Second Agency');assert.equal(other.logo,undefined);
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
 try{assert.equal(takeCompany(),null);rememberCompany(COMPANIES[0]);assert.equal(takeCompany(),COMPANIES[0]);assert.equal(takeCompany(),null,'only once');
  rememberCompany({id:'second',name:['Second Agency',''],colour:'#000'});assert.equal(companyName(takeCompany()!),'Second Agency','also one that is not written down here');
  rememberCompany(COMPANIES[0]);Date.now=()=>now()+11*60000;assert.equal(takeCompany(),null,'too old');
 }finally{Date.now=now;delete (globalThis as {sessionStorage?:unknown}).sessionStorage;}
});
