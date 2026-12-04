import test from 'node:test';
import assert from 'node:assert/strict';
import {newPool,rackPool,resolvePool,poolShotClock,canPlaceCue,onEight,SHOT_CLOCK_MS,type PoolGame,type PoolMode,type PoolOutcome} from '../shared/sports';
import {ACTIVITIES,DEFAULT_AVATAR,POOL_TABLE,activityDistance} from '../shared/world';
import {OfficeEngine} from '../shared/engine';
import {floorCanStand} from '../shared/building';
import {initSports} from '../shared/sports-physics';

/** A racked table with seats filled; `open` skips the break so the table is open. */
function table(mode:PoolMode='1v1',open=true){const g=newPool(mode);g.players=mode==='solo'?['a']:mode==='1v1'?['a','b']:['a1','b1','a2','b2'];rackPool(g,0,1000);if(open){g.break=false;g.inHand=null;}return g;}
const shot=(o:Partial<PoolOutcome>):PoolOutcome=>({first:null,rail:true,railBalls:[],pockets:[],calledPocket:null,eightAllowed:false,...o});
/** Marks balls as already down (before the shot being resolved). */
const down=(g:PoolGame,ids:number[])=>{for(const id of ids)g.balls.find(b=>b.id===id)!.pocket=1;};
/** Pockets balls during the shot, as physics would. */
const sink=(g:PoolGame,pockets:{id:number;pocket:number}[])=>{for(const p of pockets)g.balls.find(b=>b.id===p.id)!.pocket=p.pocket;return pockets;};
const SOLIDS=[1,2,3,4,5,6,7],STRIPES=[9,10,11,12,13,14,15];

test('break: a pot keeps the breaker shooting on an open table; the 8 on the break is spotted',()=>{
 const g=table('1v1',false);resolvePool(g,shot({first:1,pockets:sink(g,[{id:3,pocket:0},{id:8,pocket:5}])}));
 assert.equal(g.turn,0);assert.deepEqual(g.groups,[null,null],'table stays open after the break');assert.equal(g.balls.find(b=>b.id===8)!.pocket,null);assert.equal(g.inHand,null);assert.equal(g.phase,'aim');
});

test('break fouls: fewer than four balls to a cushion, or a scratch (ball in hand behind the line)',()=>{
 const weak=table('1v1',false);resolvePool(weak,shot({first:1,railBalls:[1,2,1]}));assert.equal(weak.turn,1);assert.equal(weak.inHand,'table');assert.match(weak.message,/illegal break/i);
 const legal=table('1v1',false);resolvePool(legal,shot({first:1,railBalls:[1,2,3,4]}));assert.equal(legal.turn,1);assert.equal(legal.inHand,null,'a legal break with no pot just passes the turn');
 const scratch=table('1v1',false);resolvePool(scratch,shot({first:1,pockets:sink(scratch,[{id:0,pocket:3},{id:5,pocket:1}])}));assert.equal(scratch.turn,1);assert.equal(scratch.inHand,'kitchen');assert.equal(scratch.balls[0].pocket,null,'cue ball comes back');
});

test('the first legally pocketed ball claims the group; potting your own group keeps the turn',()=>{
 const g=table();resolvePool(g,shot({first:10,pockets:sink(g,[{id:10,pocket:2},{id:4,pocket:3}])}));
 assert.deepEqual(g.groups,['stripes','solids']);assert.equal(g.turn,0);
 resolvePool(g,shot({first:11,pockets:sink(g,[{id:2,pocket:1}])}));assert.equal(g.turn,1,"only the opponent's ball went down: turn passes, no foul");assert.equal(g.inHand,null);
 const fouled=table();resolvePool(fouled,shot({first:9,pockets:sink(fouled,[{id:9,pocket:2},{id:0,pocket:1}])}));assert.deepEqual(fouled.groups,[null,null],'a foul claims nothing');
});

test('fouls give the next player ball in hand anywhere: wrong ball first, 8 first on an open table, no contact, no cushion',()=>{
 const cases:[string,(g:PoolGame)=>PoolOutcome][]=[
  ['wrong group first',g=>{g.groups=['solids','stripes'];return shot({first:12,rail:true});}],
  ['8 first on an open table',()=>shot({first:8})],
  ['no ball hit',()=>shot({first:null,rail:true})],
  ['no cushion after contact',()=>shot({first:3,rail:false})],
  ['object ball off the table',g=>{g.balls.find(b=>b.id===6)!.pocket=-1;return shot({first:3,offTable:[6]});}],
 ];
 for(const [name,make] of cases){const g=table(),o=make(g);resolvePool(g,o);assert.equal(g.turn,1,name);assert.equal(g.inHand,'table',name);assert.equal(g.fouls,1,name);assert.match(g.message,/^Foul/,name);assert.ok(g.balls.every(b=>b.id===0||b.pocket===null||b.pocket>=0),`${name}: jumped balls are spotted`);}
});

test('the 8 decides the rack: called pocket wins; early, wrong pocket, or with a foul loses',()=>{
 const onThe8=()=>{const g=table();g.groups=['solids','stripes'];down(g,SOLIDS);return g;};
 const win=onThe8();assert.ok(onEight(win));resolvePool(win,shot({first:8,eightAllowed:true,calledPocket:2,pockets:sink(win,[{id:8,pocket:2}])}));assert.equal(win.phase,'finished');assert.equal(win.winner,0);
 const wrong=onThe8();resolvePool(wrong,shot({first:8,eightAllowed:true,calledPocket:2,pockets:sink(wrong,[{id:8,pocket:5}])}));assert.equal(wrong.winner,1);
 const scratch=onThe8();resolvePool(scratch,shot({first:8,eightAllowed:true,calledPocket:2,pockets:sink(scratch,[{id:8,pocket:2},{id:0,pocket:4}])}));assert.equal(scratch.winner,1);
 const early=table();early.groups=['solids','stripes'];resolvePool(early,shot({first:1,pockets:sink(early,[{id:8,pocket:0}])}));assert.equal(early.winner,1);
 // Clearing the group and sinking the 8 on the same shot is still an early 8.
 const same=table();same.groups=['solids','stripes'];down(same,[1,2,3,4,5,6]);resolvePool(same,shot({first:7,eightAllowed:false,calledPocket:1,pockets:sink(same,[{id:7,pocket:1},{id:8,pocket:1}])}));assert.equal(same.winner,1);
 const offTable=onThe8();offTable.balls.find(b=>b.id===8)!.pocket=-1;resolvePool(offTable,shot({first:8,eightAllowed:true,calledPocket:2,offTable:[8]}));assert.equal(offTable.winner,1);
});

test('once a group is clear the 8 must be hit first',()=>{
 const g=table();g.groups=['stripes','solids'];down(g,STRIPES);resolvePool(g,shot({first:3,eightAllowed:true,calledPocket:0}));assert.equal(g.turn,1);assert.equal(g.inHand,'table');
});

test('2v2: shooters alternate teams A1, B1, A2, B2 and each team shares its group',()=>{
 const g=table('2v2'),order:number[]=[];for(let i=0;i<5;i++){order.push(g.turn);resolvePool(g,shot({first:3,rail:true}));}
 assert.deepEqual(order,[0,1,2,3,0]);
 g.turn=2;resolvePool(g,shot({first:13,pockets:sink(g,[{id:13,pocket:4}])}));assert.deepEqual(g.groups,['stripes','solids'],'seat 3 claims for Team A');assert.equal(g.turn,2);
 g.turn=3;assert.equal(onEight(g),false);resolvePool(g,shot({first:13,rail:true}));assert.equal(g.inHand,'table','Team B must hit solids');
});

test('solo: an early 8 is spotted as a foul; clearing the table with the 8 last finishes the rack',()=>{
 const g=table('solo');resolvePool(g,shot({first:8,pockets:sink(g,[{id:8,pocket:1}])}));
 assert.equal(g.phase,'aim');assert.equal(g.balls.find(b=>b.id===8)!.pocket,null);assert.equal(g.fouls,1);assert.equal(g.turn,0);assert.equal(g.inHand,'table');
 down(g,[...SOLIDS,...STRIPES]);assert.ok(onEight(g));resolvePool(g,shot({first:8,eightAllowed:true,calledPocket:3,pockets:sink(g,[{id:8,pocket:3}])}));
 assert.equal(g.phase,'finished');assert.equal(g.winner,0);assert.match(g.message,/cleared in 2 shots with 1 foul/i);
});

test('shot clock: running out in 1v1 or 2v2 passes the turn with ball in hand; solo has no clock',()=>{
 const g=table();assert.equal(poolShotClock(g,1000+SHOT_CLOCK_MS-1),false);assert.equal(poolShotClock(g,1000+SHOT_CLOCK_MS),true);assert.equal(g.turn,1);assert.equal(g.inHand,'table');
 const breakTimeout=table('1v1',false);poolShotClock(breakTimeout,1000+SHOT_CLOCK_MS);assert.equal(breakTimeout.inHand,'kitchen');assert.equal(breakTimeout.break,true);
 const solo=table('solo');assert.equal(poolShotClock(solo,1000+SHOT_CLOCK_MS*3),false);
});

test('ball in hand must be on the felt, clear of other balls, and behind the line after a break scratch',()=>{
 const g=table();g.inHand='table';assert.ok(canPlaceCue(g,0,.5));assert.equal(canPlaceCue(g,1.79,0),false);const one=g.balls.find(b=>b.id===1)!;assert.equal(canPlaceCue(g,one.x+.05,one.z),false);
 g.inHand='kitchen';assert.equal(canPlaceCue(g,0,.5),false);assert.ok(canPlaceCue(g,-1.3,.2));
});

const near=(e:OfficeEngine,id:string,activity:string)=>{const a=ACTIVITIES.find(a=>a.id===activity)!,p=e.players.get(id)!;Object.assign(p,{floor:'1',floors:['1'],...a.position,room:a.room,inElevator:false,grounded:true});};
const engine=(practice=false,...ids:string[])=>{const e=new OfficeEngine(practice);for(const id of ids)e.add(id,id,id.toUpperCase(),DEFAULT_AVATAR,'owner','IT');return e;};

test('multiplayer lobby: the first player picks the mode, others take seats, and the rack starts when every seat is full',()=>{
 const e=engine(false,'a','b','c','d','x'),id='it-pool-commons';for(const p of['a','b','c','d','x'])near(e,p,id);const g=()=>e.itGames.pool[id];
 e.action('b','game:join',{activity:id});assert.equal(g().players.length,0,'joining an empty table needs a mode');
 e.action('a','game:join',{activity:id,mode:'party'});assert.equal(g().players.length,0);
 e.action('a','game:join',{activity:id,mode:'2v2'});assert.deepEqual(g().players,['a','','','']);assert.equal(g().phase,'lobby');
 e.action('b','game:join',{activity:id,seat:2});e.action('c','game:join',{activity:id});assert.deepEqual(g().players,['a','c','b','']);assert.equal(g().phase,'lobby');
 e.action('d','game:join',{activity:id});assert.equal(g().phase,'aim');assert.equal(g().turn,0);e.action('x','game:join',{activity:id});assert.ok(!g().players.includes('x'),'table is full');
 // Only the seat on turn may shoot; a teammate leaving mid-rack forfeits for that team.
 e.action('c','game:shot',{activity:id,angle:0,power:.5});assert.equal(g().phase,'aim');
 e.action('b','game:leave',{activity:id});assert.equal(g().phase,'finished');assert.equal(g().winner,1,'Team B wins when Team A’s player walks away');assert.equal(g().players[2],'');
 e.dispose();
});

test('rematch: every seated player confirms, and the break alternates',()=>{
 const e=engine(false,'a','b'),id='it-pool-commons';for(const p of['a','b'])near(e,p,id);e.action('a','game:join',{activity:id,mode:'1v1'});e.action('b','game:join',{activity:id});
 const g=e.itGames.pool[id];Object.assign(g,{phase:'finished',winner:0});e.action('a','game:reset',{activity:id});assert.equal(g.phase,'finished');e.action('b','game:reset',{activity:id});
 assert.equal(g.phase,'aim');assert.equal(g.breaker,1);assert.equal(g.turn,1);assert.equal(g.break,true);e.dispose();
});

test('preview: the host plays every seat of 1v1 and 2v2 and must call a pocket for the 8',async()=>{
 await initSports();const e=engine(true,'me'),id='it-pool-commons';near(e,'me',id);
 e.action('me','game:join',{activity:id,mode:'2v2'});const g=e.itGames.pool[id];assert.deepEqual(g.players,['me','guest-1','guest-2','guest-3']);assert.equal(g.phase,'aim');
 Object.assign(g,{break:false,inHand:null,turn:3,groups:['solids','stripes']});down(g,STRIPES);
 e.action('me','game:shot',{activity:id,angle:0,power:.4});assert.equal(g.phase,'aim','no pocket called');
 e.action('me','game:shot',{activity:id,angle:0,power:.4,pocket:7});assert.equal(g.phase,'aim','no such pocket');
 e.action('me','game:shot',{activity:id,angle:0,power:.4,pocket:2});assert.equal(g.phase,'rolling');e.dispose();
});

test('the two IT tables are separate racks with separate physics',async()=>{
 await initSports();const e=engine(true,'n','s'),north='it-pool-commons-2',south='it-pool-commons';near(e,'n',north);near(e,'s',south);
 assert.ok(floorCanStand(ACTIVITIES.find(a=>a.id===north)!.position,'1'),'north table has a standing spot');
 e.action('n','game:join',{activity:north,mode:'solo'});e.action('s','game:join',{activity:south,mode:'1v1'});
 assert.equal(e.itGames.pool[north].mode,'solo');assert.equal(e.itGames.pool[south].mode,'1v1');
 e.action('n','game:shot',{activity:north,angle:0,power:.9});e.action('s','game:shot',{activity:south,angle:.05,power:.9});
 await new Promise(r=>setTimeout(r,50));// physics loads asynchronously, then each table simulates its own shot
 for(let i=0;i<1500&&[north,south].some(id=>e.itGames.pool[id].phase==='rolling');i++)e.tick(1/60);
 for(const id of[north,south]){const g=e.itGames.pool[id];assert.equal(g.phase,'aim',id);assert.equal(g.shots,1,id);assert.equal(g.break,false,id);}
 assert.notDeepEqual(e.itGames.pool[north].balls.map(b=>[b.x,b.z]),e.itGames.pool[south].balls.map(b=>[b.x,b.z]));e.dispose();
});

test('pool tables can be played from any side, within about 1.6 m of the rail',()=>{
 const a=ACTIVITIES.find(a=>a.id==='it-pool-commons')!,{w,d}=POOL_TABLE;
 for(const p of[{x:a.board.x,z:a.board.z+d/2+1.5},{x:a.board.x,z:a.board.z-d/2-1.5},{x:a.board.x-w/2-1.5,z:a.board.z},a.position])assert.ok(activityDistance(a,p)<3,JSON.stringify(p));
 assert.ok(activityDistance(a,{x:a.board.x,z:a.board.z+d/2+1.8})>3);
});
