// Serializable game state and rules. Physics lives in the lazily loaded sports-physics module.
export type Ball={id:number;x:number;z:number;pocket:number|null};
export type PoolMode='solo'|'1v1'|'2v2';
export type PoolGroup='solids'|'stripes';
/** Seats per mode. 2v2 seats alternate teams (A1, B1, A2, B2), so the shooting order alternates teams too. */
export const POOL_SEATS:Record<PoolMode,number>={solo:1,'1v1':2,'2v2':4};
/** Online eight-ball shot clock: let it run out and the next shooter gets ball in hand. Solo has no clock. */
export const SHOT_CLOCK_MS=45_000;
/**
 * One table's rack. `players` holds one entry per seat ('' while a seat is open); `turn` is the seat to shoot.
 * Sides: solo is side 0; 1v1 seat 0/1 is side 0/1; 2v2 seats 0 and 2 are Team A (side 0), seats 1 and 3 Team B.
 * `groups` and `winner` are per side. `shots`/`fouls` count the rack (solo shows them as its score).
 */
export type PoolGame={mode:PoolMode;players:string[];turn:number;breaker:number;phase:'lobby'|'aim'|'rolling'|'finished';balls:Ball[];groups:(PoolGroup|null)[];break:boolean;inHand:'table'|'kitchen'|null;winner:number|null;message:string;confirm:string[];shot:number;turnAt:number;shots:number;fouls:number};
export const groupOf=(id:number):PoolGroup=>id<8?'solids':'stripes';
export const POCKETS=[{x:-1.8,z:-.85},{x:0,z:-.85},{x:1.8,z:-.85},{x:-1.8,z:.85},{x:0,z:.85},{x:1.8,z:.85}];
/** Felt is 3.6 x 1.7 m; the head string (kitchen line) is a quarter of the way up from the head rail. */
export const POOL_FELT={x:1.8,z:.85},HEAD_STRING=-.9,HEAD_SPOT={x:-1.05,z:0},FOOT_SPOT={x:.55,z:0},BALL_R=.055;
export function rackBalls():Ball[]{const balls:Ball[]=[{id:0,x:HEAD_SPOT.x,z:HEAD_SPOT.z,pocket:null}];const order=[1,9,2,10,8,3,11,4,12,5,6,13,7,14,15];let i=0;for(let row=0;row<5;row++)for(let c=0;c<=row;c++)balls.push({id:order[i++],x:FOOT_SPOT.x+row*.098,z:(c-row/2)*.113,pocket:null});return balls;}
export const poolSide=(g:PoolGame,seat=g.turn)=>g.mode==='solo'?0:seat%2;
export const newPool=(mode:PoolMode='1v1'):PoolGame=>({mode,players:[],turn:0,breaker:0,phase:'lobby',balls:rackBalls(),groups:[null,null],break:true,inHand:'kitchen',winner:null,message:'Pick solo, 1v1 or 2v2 to open the table.',confirm:[],shot:0,turnAt:0,shots:0,fouls:0});
/** Racks a fresh game for whoever is seated; `breaker` breaks from the kitchen with ball in hand. */
export function rackPool(g:PoolGame,breaker:number,now=Date.now()){Object.assign(g,{turn:breaker,breaker,phase:'aim',balls:rackBalls(),groups:[null,null],break:true,inHand:'kitchen',winner:null,confirm:[],turnAt:now,shots:0,fouls:0,message:'Break! Place the cue ball behind the line, then shoot.'});}
/** The shooter may play the eight: their group is cleared (solo: every other ball is down). */
export function onEight(g:PoolGame,side=poolSide(g)){if(g.break)return false;const live=g.balls.filter(b=>b.id>0&&b.id!==8&&b.pocket===null);if(g.mode==='solo')return !live.length;const own=g.groups[side];return !!own&&!live.some(b=>groupOf(b.id)===own);}
const clear=(g:PoolGame,b:Ball,x:number,z:number)=>!g.balls.some(q=>q!==b&&q.pocket===null&&Math.hypot(q.x-x,q.z-z)<BALL_R*2.05);
/** Ball in hand: anywhere on the felt clear of other balls; after a break scratch, only behind the head string. */
export function canPlaceCue(g:PoolGame,x:number,z:number){const cue=g.balls.find(b=>b.id===0)!;return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=POOL_FELT.x-BALL_R-.056&&Math.abs(z)<=POOL_FELT.z-BALL_R-.056&&(g.inHand!=='kitchen'||x<=HEAD_STRING)&&clear(g,cue,x,z);}
/** Puts a ball back on the table at `at`, sliding along the long string until it is clear. */
function spot(g:PoolGame,b:Ball,at:{x:number;z:number}){for(let n=0;n<40;n++){const x=at.x+(n%2?-1:1)*Math.ceil(n/2)*BALL_R*2.1;if(Math.abs(x)<POOL_FELT.x-BALL_R&&clear(g,b,x,at.z)){Object.assign(b,{x,z:at.z,pocket:null});return;}}Object.assign(b,{...at,pocket:null});}
export type PoolOutcome={first:number|null;rail:boolean;railBalls:number[];pockets:{id:number;pocket:number}[];calledPocket:number|null;eightAllowed:boolean;offTable?:number[]};
/**
 * Applies one finished shot under online eight-ball (WPA-style) rules:
 * - Break: pocket a ball or drive four object balls to a cushion. The table stays open after the break; the 8 on the break is spotted.
 * - Fouls: scratch, any ball off the table, no contact, wrong ball first (the 8 first on an open table), or no cushion after contact.
 *   A foul hands the next shooter ball in hand anywhere (behind the head string after a scratch on the break).
 * - The first ball legally pocketed on an open table sets the groups. Pocketing your own group keeps you at the table.
 * - Only the 8 is called. The 8 in the called pocket once your group is clear wins; early, in the wrong pocket, or with a foul loses.
 * - Solo: clear the table with the 8 last. An early or fouled 8 is spotted and counted as a foul instead of ending the rack.
 */
export function resolvePool(g:PoolGame,o:PoolOutcome,now=Date.now()){
 const side=poolSide(g),solo=g.mode==='solo',own=g.groups[side],off=o.offTable??[],wasBreak=g.break;
 const potted=o.pockets.filter(b=>b.id>0&&b.id!==8).map(b=>b.id),cueOff=off.includes(0),scratch=cueOff||o.pockets.some(b=>b.id===0);
 const eight=o.pockets.find(b=>b.id===8)??(off.includes(8)?{id:8,pocket:-1}:undefined);
 const wrongFirst=o.first!==null&&!wasBreak&&(o.eightAllowed?o.first!==8:o.first===8||(!solo&&!!own&&groupOf(o.first)!==own));
 let foul=cueOff?'the cue ball left the table':scratch?'scratch':off.some(id=>id>0)?'a ball left the table':o.first===null?'no ball was hit'
  :wrongFirst?(o.eightAllowed?'the 8 ball must be hit first':o.first===8?'the 8 ball was hit first':`a ${own==='solids'?'stripe':'solid'} was hit first`)
  :wasBreak&&!o.pockets.some(b=>b.id>0)&&new Set(o.railBalls.filter(id=>id>0)).size<4?'illegal break (pocket a ball or drive four to a cushion)'
  :!o.pockets.length&&!o.rail?'no ball reached a cushion after contact':'';
 for(const id of off)if(id>0&&id!==8)spot(g,g.balls.find(b=>b.id===id)!,FOOT_SPOT);
 g.shots++;g.inHand=null;
 if(eight&&!wasBreak){const legal=o.eightAllowed&&!foul&&eight.pocket===o.calledPocket;
  if(legal||!solo){if(foul)g.fouls++;g.phase='finished';g.winner=legal?side:1-side;g.turnAt=0;
   g.message=solo?`Table cleared in ${g.shots} shot${g.shots===1?'':'s'} with ${g.fouls} foul${g.fouls===1?'':'s'}.`:legal?'8 ball in the called pocket. Rack won!':foul?`Foul on the 8 ball (${foul}). Rack lost.`:!o.eightAllowed?'8 ball pocketed early. Rack lost.':'8 ball in the wrong pocket. Rack lost.';return;}
  foul||=o.eightAllowed?'8 ball in the wrong pocket':'8 ball pocketed early';
 }
 if(eight)spot(g,g.balls.find(b=>b.id===8)!,FOOT_SPOT);
 if(foul)g.fouls++;
 let claimed:PoolGroup|null=null;if(!solo&&!wasBreak&&!foul&&!own&&potted.length){claimed=groupOf(potted[0]);g.groups[side]=claimed;g.groups[1-side]=claimed==='solids'?'stripes':'solids';}
 const keep=!foul&&(wasBreak||solo?potted.length>0:potted.some(id=>groupOf(id)===g.groups[side]));
 g.break=false;g.phase='aim';g.turnAt=now;if(!keep)g.turn=(g.turn+1)%Math.max(1,g.players.length);
 if(scratch)spot(g,g.balls.find(b=>b.id===0)!,HEAD_SPOT);
 if(foul)g.inHand=wasBreak&&scratch?'kitchen':'table';
 const cap=foul[0]?.toUpperCase()+foul.slice(1);
 g.message=foul?`Foul: ${cap}. Ball in hand${wasBreak&&scratch?' behind the line':''}.`:claimed?`${claimed==='solids'?'Solids':'Stripes'} claimed. Keep shooting.`:keep?'Nice pot. Shoot again.':potted.length?'No ball of your group went down. Turn passes.':solo?'No pot. Go again.':'No pot. Turn passes.';
}
/** Runs the shot clock; returns true when it expired and the turn passed with ball in hand. */
export function poolShotClock(g:PoolGame,now=Date.now()){if(g.mode==='solo'||g.phase!=='aim'||!g.turnAt||now-g.turnAt<SHOT_CLOCK_MS)return false;g.turn=(g.turn+1)%g.players.length;g.inHand=g.break?'kitchen':'table';g.turnAt=now;g.fouls++;g.message=`Shot clock ran out. Foul: ball in hand${g.break?' behind the line':''}.`;return true;}
export type Pin={id:number;x:number;y:number;z:number;qx:number;qy:number;qz:number;qw:number;down:boolean};
export type BowlingGame={players:string[];turn:number;phase:'lobby'|'aim'|'rolling'|'finished';rolls:Record<string,number[]>;pins:Pin[];ball:{x:number;y:number;z:number};message:string;shot:number;winner:string[]};
export const rackPins=():Pin[]=>{const p:Pin[]=[];let id=0;for(let row=0;row<4;row++)for(let c=0;c<=row;c++)p.push({id:id++,x:(c-row/2)*.29,y:.36,z:-2.7-row*.29,qx:0,qy:0,qz:0,qw:1,down:false});return p;};
export const newBowling=():BowlingGame=>({players:[],turn:0,phase:'lobby',rolls:{},pins:rackPins(),ball:{x:0,y:.24,z:4.1},message:'Join, then start a ten-frame game.',shot:0,winner:[]});
export function bowlingFrames(rolls:number[]){const frames:{rolls:number[];score:number|null;total:number|null}[]=[];let at=0,total=0,known=true;for(let f=0;f<10;f++){
 const a=rolls[at];if(a===undefined){frames.push({rolls:[],score:null,total:null});continue;}let used:number,need:number,score:number|null=null;
 if(f===9){used=a===10||a+(rolls[at+1]??0)===10?3:2;need=used;if(rolls.length>=at+need)score=rolls.slice(at,at+need).reduce((a,b)=>a+b,0);}else{used=a===10?1:2;need=a===10?3:a+(rolls[at+1]??0)===10?3:2;if(rolls.length>=at+need)score=rolls.slice(at,at+need).reduce((a,b)=>a+b,0);}
 const r=rolls.slice(at,at+used);if(score===null)known=false;else total+=score;frames.push({rolls:r,score,total:known?total:null});at+=used;
 }return frames;}
export function bowlingProgress(rolls:number[]){let at=0;for(let f=0;f<9;f++){if(rolls[at]===undefined)return {frame:f,done:false,newRack:true};if(rolls[at]===10){at++;continue;}if(rolls[at+1]===undefined)return {frame:f,done:false,newRack:false};at+=2;}
 const r=rolls.slice(at);const done=r.length>=2&&r[0]!==10&&r[0]+r[1]<10||r.length>=3;
 return {frame:9,done,newRack:r.length===0||r.length===1&&r[0]===10||r.length===2&&(r[0]!==10&&r[0]+r[1]===10||r[0]===10&&r[1]===10)};}
export function finishBowlingRoll(g:BowlingGame,down:number[]){const id=g.players[g.turn];if(!id)return;const before=bowlingProgress(g.rolls[id]||[]),fresh=down.filter(id=>!g.pins.find(p=>p.id===id)?.down);g.rolls[id]??=[];g.rolls[id].push(fresh.length);g.pins.forEach(p=>{if(down.includes(p.id))p.down=true;});const after=bowlingProgress(g.rolls[id]);
 const frameEnded=after.done||after.frame!==before.frame;
 if(g.players.every(id=>bowlingProgress(g.rolls[id]||[]).done)){g.phase='finished';const scores=g.players.map(id=>bowlingFrames(g.rolls[id]).at(-1)!.total||0),max=Math.max(...scores);g.winner=g.players.filter((_,i)=>scores[i]===max);g.message=`Game complete. Top score: ${max}.`;return;}
 if(frameEnded){for(let n=1;n<=g.players.length;n++){const next=(g.turn+n)%g.players.length;if(!bowlingProgress(g.rolls[g.players[next]]||[]).done){g.turn=next;break;}}g.pins=rackPins();}else if(after.newRack)g.pins=rackPins();
 g.phase='aim';g.message=`${fresh.length} pin${fresh.length===1?'':'s'} down.`;g.ball={x:0,y:.24,z:4.1};
}
