import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVITIES,DEFAULT_AVATAR,newGame,dropDisc} from '../shared/world';
import {OfficeEngine} from '../shared/engine';

const engine=(...ids:string[])=>{const e=new OfficeEngine(false);for(const id of ids)e.add(id,id,id.toUpperCase(),DEFAULT_AVATAR,'owner','IT');return e;};
const at=(e:OfficeEngine,id:string,activity:string)=>{const a=ACTIVITIES.find(a=>a.id===activity)!;Object.assign(e.players.get(id)!,{floor:'1',floors:['1'],...a.position,room:a.room,inElevator:false,grounded:true});};

test('Connect Four records the last disc and every cell of the winning line',()=>{
 const g=newGame();g.players=['a','b'];for(const [p,c] of [['a',0],['b',6],['a',1],['b',6],['a',2],['b',6]] as const)dropDisc(g,p,c);
 dropDisc(g,'a',3);assert.equal(g.winner,1);assert.equal(g.last,5*7+3);assert.deepEqual([...g.line].sort((x,y)=>x-y),[35,36,37,38]);
 assert.equal(dropDisc(g,'b',5),false,'no moves after a win');
});

test('Connect Four rematch hands the first move to the other colour',()=>{
 const e=engine('a','b'),id='it-connect4-commons';for(const p of['a','b'])at(e,p,id);for(const p of['a','b'])e.action(p,'game:join',{activity:id});
 const before=e.itGames.connect4[id];assert.equal(before.turn,1);before.winner=1;e.action('a','game:reset',{activity:id});
 const g=e.itGames.connect4[id];assert.equal(g.first,2);assert.equal(g.turn,2);assert.deepEqual(g.players,['a','b']);
 assert.equal(dropDisc(g,'a',0),false,'red waits');assert.ok(dropDisc(g,'b',0),'yellow opens');
});

test('chess is 1 v 1: a third player cannot join, resigning hands the win over, and rematches swap colours',()=>{
 const e=engine('w','b','x'),id='it-chess-commons';for(const p of['w','b','x'])at(e,p,id);for(const p of['w','b','x'])e.action(p,'game:join',{activity:id});
 assert.deepEqual(e.itGames.chess[id].players,['w','b']);
 e.action('w','game:chess',{activity:id,from:'e2',to:'e4'});e.action('w','game:chess',{activity:id,from:'d2',to:'d4'});assert.deepEqual(e.itGames.chess[id].history,['e4'],'only on your turn');
 e.action('b','game:resign',{activity:id});assert.equal(e.itGames.chess[id].result,'Black resigned');assert.equal(e.itGames.chess[id].winner,'w');
 e.action('b','game:reset',{activity:id});assert.deepEqual(e.itGames.chess[id].players,['b','w'],'colours swap');assert.equal(e.itGames.chess[id].result,'');
});

test('chess checkmate credits the player who delivered it',()=>{
 const e=engine('w','b'),id='it-chess-commons';for(const p of['w','b'])at(e,p,id);for(const p of['w','b'])e.action(p,'game:join',{activity:id});
 for(const [p,from,to] of [['w','f2','f3'],['b','e7','e5'],['w','g2','g4'],['b','d8','h4']])e.action(p,'game:chess',{activity:id,from,to});
 assert.equal(e.itGames.chess[id].result,'Checkmate');assert.equal(e.itGames.chess[id].winner,'b');
});
