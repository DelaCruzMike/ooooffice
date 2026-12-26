import {touchScreen} from './device';
import {useEffect,useRef,useState} from 'react';
import BowlingLane from './BowlingLane';
import {bowlingFrames,bowlingProgress,newBowling} from '../shared/sports';
import type {Snapshot,Activity} from '../shared/world';

type Stage='position'|'aim'|'power'|'spin';
const STAGES:{id:Stage;label:string;tip:string}[]=[
 {id:'position',label:'Position',tip:'Drag left or right (or use ←/→) to line up, then tap.'},
 {id:'aim',label:'Direction',tip:'The arrow swings. Tap when it points where you want to roll.'},
 {id:'power',label:'Power',tip:'Tap to stop the power meter. Higher is faster.'},
 {id:'spin',label:'Spin',tip:'Tap to stop the spin meter. Off centre hooks the ball left or right.'},
];
const MAX_X=.8,MAX_ANGLE=.17;
/** Scorecard marks: X strike, / spare, − miss. A fresh rack follows a strike or a completed pair (also in the tenth frame). */
function marks(rolls:number[]){const out:string[]=[];let first:number|null=null;for(const n of rolls){if(first===null){out.push(n===10?'X':n===0?'−':String(n));if(n<10)first=n;}else{out.push(first+n===10?'/':n===0?'−':String(n));first=null;}}return out.join(' ');}
/** 0 to 1 and back, `period` seconds per cycle. */
const swing=(seconds:number,period:number)=>.5-.5*Math.cos(seconds/period*Math.PI*2);

/** Ten-pin bowling with classic bowling-game controls: set your position, then tap to lock direction, power and spin in turn. */
export default function BowlingPanel({activity,snapshot,myId,practice,action}:{activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void}){
 const g=snapshot.games.bowling[activity.id]??newBowling(),send=(type:string,data:Record<string,unknown>={})=>action(type,{...data,activity:activity.id}),name=(id:string)=>id===myId?'You':snapshot.players.find(p=>p.id===id)?.name||'Player';
 const joined=g.players.includes(myId),can=joined&&(practice||g.players[g.turn]===myId)&&g.phase==='aim';
 const[stage,setStage]=useState<Stage>('position'),[x,setX]=useState(0),[locked,setLocked]=useState({angle:0,power:0}),[clock,setClock]=useState(0);const start=useRef(performance.now()),dragFrom=useRef(0),moved=useRef(false);
 // Meters run only while you are choosing; each stage restarts its meter from the low end.
 useEffect(()=>{if(!can||stage==='position')return;let frame=0;const loop=()=>{setClock((performance.now()-start.current)/1000);frame=requestAnimationFrame(loop);};frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);},[can,stage]);
 useEffect(()=>{setStage('position');},[g.shot,g.turn,g.phase]);
 const aimNow=(swing(clock,2.2)*2-1)*MAX_ANGLE,powerNow=.15+.85*swing(clock,1.5),spinNow=swing(clock,1.7)*2-1;
 const angle=stage==='aim'?aimNow:stage==='position'?0:locked.angle;
 function advance(){if(!can)return;const go=(next:Stage)=>{start.current=performance.now();setClock(0);setStage(next);};
  if(stage==='position')go('aim');else if(stage==='aim'){setLocked(l=>({...l,angle:aimNow}));go('power');}else if(stage==='power'){setLocked(l=>({...l,power:powerNow}));go('spin');}
  else{send('game:shot',{x:-x,angle:-locked.angle,power:locked.power,hook:-spinNow,timing:0});setStage('position');}}
 const frames=(id:string)=>bowlingFrames(g.rolls[id]||[]);
 const current=STAGES.findIndex(s=>s.id===stage);
 return <><span className="eyebrow">THE COMMONS · TEN-PIN BOWLING</span><h2>{g.phase==='lobby'?'Lace up.':g.phase==='finished'?'Game over.':g.phase==='rolling'?'Rolling…':can?'Your roll.':`${name(g.players[g.turn]||'')} to bowl.`}</h2>
  <p className="muted">{practice?'Solo ten-frame game.':`${g.players.length}/4 bowlers · spectators welcome`} {g.message}</p>
  {g.phase!=='lobby'&&<div className={`bowling-stage ${can?'live':''}`} tabIndex={0} onKeyDown={e=>{if(!can)return;if(stage==='position'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();setX(v=>Math.max(-MAX_X,Math.min(MAX_X,v+(e.key==='ArrowRight'?.05:-.05))));}if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();advance();}}}>
   <BowlingLane game={g} x={x} angle={angle} showArrow={can&&stage!=='position'} onPointer={can?(kind,dx)=>{if(kind==='down'){dragFrom.current=x;moved.current=false;}if(stage==='position'&&kind!=='down'){if(Math.abs(dx)>.01)moved.current=true;setX(Math.max(-MAX_X,Math.min(MAX_X,dragFrom.current+dx*3)));}if(kind==='up'&&!moved.current)advance();}:undefined}/>
   {can&&<><ol className="bowling-steps">{STAGES.map((s,i)=><li key={s.id} className={i<current?'done':i===current?'now':''}>{i+1} {s.label}</li>)}</ol>
    {(stage==='power'||stage==='spin')&&<div className="bowling-power" aria-label="Power meter"><i style={{height:`${(stage==='power'?powerNow:locked.power)*100}%`}}/><b>POWER</b></div>}
    {stage==='spin'&&<div className="bowling-spin" aria-label="Spin meter"><span>◀ hook</span><div><i style={{left:`${(spinNow+1)*50}%`}}/></div><span>hook ▶</span></div>}
    <span className="bowling-tip">{touchScreen()?STAGES[current].tip.replace(' (or use ←/→)',''):STAGES[current].tip}</span></>}
  </div>}
  {can&&<button className="button primary full bowling-tap" onClick={advance}>{stage==='position'?'Lock position':stage==='aim'?'Lock direction':stage==='power'?'Lock power':'Lock spin and bowl'} <small>(or tap the lane<span className="keys-only">, or press Space</span>)</small></button>}
  {g.players.length>0&&<div className="bowling-scorecards">{g.players.map(id=>{const fs=frames(id),p=bowlingProgress(g.rolls[id]||[]);return <div key={id} className={g.players[g.turn]===id&&g.phase!=='finished'?'active':''}><strong>{name(id)} · {p.done?`Final ${fs.at(-1)?.total??0}`:`Frame ${p.frame+1}`}</strong><div className="bowling-frames">{fs.map((f,i)=><div key={i}><small>{i+1}</small><span>{marks(f.rolls)||' '}</span><b>{f.total??''}</b></div>)}</div></div>;})}</div>}
  {g.phase==='finished'&&<p className="game-result">{`${g.winner.map(name).join(' and ')} ${g.winner.length>1||g.winner[0]===myId?'win':'wins'}.`}</p>}
  <div className="game-actions">{!joined?<button className="button primary" disabled={g.players.length>=4||g.phase!=='lobby'} onClick={()=>send('game:join')}>{g.phase==='lobby'?'Join the lane':'Game in progress'}</button>:<button className="button" onClick={()=>send('game:leave')}>Leave game</button>}{g.phase==='lobby'&&g.players[0]===myId&&<button className="button primary" onClick={()=>send('game:start')}>Start ten frames</button>}{joined&&g.phase==='finished'&&<button className="button primary" onClick={()=>send('game:reset')}>Play again</button>}{g.phase==='lobby'&&<span className="muted">Up to four bowlers. The first to join starts the game.</span>}</div>
  <details className="game-rules"><summary>How to play</summary><ul>
   <li><b>1 Position</b>: drag the ball left or right along the foul line (or ←/→), then tap.</li>
   <li><b>2 Direction</b>: the arrow swings across the lane; tap to lock it.</li>
   <li><b>3 Power</b>: tap to stop the power meter. More power, more pin action.</li>
   <li><b>4 Spin</b>: tap to stop the spin meter. Left or right of centre curves the ball that way near the pins.</li>
   <li>Ten frames. A strike scores 10 plus your next two rolls; a spare scores 10 plus your next roll. Strike or spare in the tenth frame earns bonus rolls. Gutter balls score zero.</li>
  </ul><p>Office movement pauses while this panel is open. Walking away from the lane leaves the game.</p></details></>;
}
