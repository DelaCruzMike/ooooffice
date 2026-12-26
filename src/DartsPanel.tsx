import {useEffect,useRef,useState} from 'react';
import {DART_SECTORS,dartHit} from '../shared/aim';
import type {Snapshot,Activity} from '../shared/world';

type Aim={x:number;y:number};
/**
 * How far the aim drifts while you hold, in board units (1 = the double ring). Your hand settles over the first
 * second, stays steady for a moment, then starts to tire: release in the steady window for the tightest throw.
 */
export function swayAmount(held:number){return held<1.1?.075-(.075-.022)*(held/1.1):held<2.6?.022:Math.min(.1,.022+(held-2.6)*.035);}
export function sway(held:number,amount=swayAmount(held)):Aim{return {x:amount*(Math.sin(held*1.7)+.5*Math.sin(held*3.9+1))/1.5,y:amount*(Math.cos(held*2.3)+.5*Math.cos(held*4.7+2))/1.5};}
const clampAim=(a:Aim)=>({x:Math.max(-1.15,Math.min(1.15,a.x)),y:Math.max(-1.15,Math.min(1.15,a.y))});

/** 301 darts with press-and-hold throwing: hold on the board to raise the dart, drag to aim, let go to throw. */
export default function DartsPanel({activity,snapshot,myId,practice,action}:{activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void}){
 const g=snapshot.games.darts[activity.id],send=(type:string,data:Record<string,unknown>={})=>action(type,{...data,activity:activity.id});
 const joined=g.players.includes(myId),ready=joined&&(practice||g.players.length===2),canThrow=ready&&!g.winner&&(practice||g.players[g.turn]===myId);
 const name=(id:string)=>id===myId?'You':snapshot.players.find(p=>p.id===id)?.name||'Player';
 const[aim,setAim]=useState<Aim>({x:0,y:-.6}),[hold,setHold]=useState<{start:number;offset:number}|null>(null),[now,setNow]=useState(0),[flash,setFlash]=useState<{label:string;score:number;key:number}|null>(null);
 const board=useRef<SVGSVGElement>(null),last=useRef(g.throws.length+':'+g.darts+':'+g.turn);
 useEffect(()=>{if(!hold)return;let frame=0;const loop=()=>{setNow(performance.now());frame=requestAnimationFrame(loop);};frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);},[hold]);
 // Announce each dart as it lands ("T20 · 60").
 useEffect(()=>{const key=g.throws.length+':'+g.darts+':'+g.turn;if(key===last.current)return;last.current=key;const t=g.throws.at(-1);if(t){const hit=dartHit(t.x,t.y);setFlash({label:hit.label,score:t.score,key:Date.now()});}},[g.throws,g.darts,g.turn]);
 useEffect(()=>{if(!flash)return;const timer=setTimeout(()=>setFlash(null),1400);return()=>clearTimeout(timer);},[flash]);
 const held=hold?(now-hold.start)/1000:0,drift=hold?sway(held):{x:0,y:0},reticle=clampAim({x:aim.x+drift.x,y:aim.y+drift.y-(hold?.offset||0)}),steady=hold?swayAmount(held):0;
 const toBoard=(e:{clientX:number;clientY:number})=>{const r=board.current!.getBoundingClientRect();return clampAim({x:((e.clientX-r.left)/r.width*240-120)/100,y:((e.clientY-r.top)/r.height*240-120)/100});};
 function start(offset:number){if(!canThrow)return;const t=performance.now();setNow(t);setHold({start:t,offset});}
 function release(){if(!hold||!canThrow){setHold(null);return;}const at=reticle;setHold(null);send('game:dart',{x:at.x,y:at.y,power:.72,timing:0});}
 const turnDarts=g.throws.slice(-(g.darts||3));
 return <><span className="eyebrow">THE COMMONS · DARTS 301</span><h2>{g.winner?`${name(g.winner)} ${g.winner===myId?'win':'wins'}!`:canThrow?'Your throw.':ready?`${name(g.players[g.turn])} to throw.`:'Step up to the oche.'}</h2>
  <p className="muted">{practice?'Solo 301 · three darts a turn.':`${g.players.length}/2 players · spectators welcome`}</p>
  <div className="dart-scores">{(practice?[0]:[0,1]).map(i=><div key={i} className={g.turn===i&&!g.winner?'active':''}><small>{practice?'Your score':g.players[i]?name(g.players[i]):'Open'}</small><strong>{g.scores[i]}</strong></div>)}<span>{g.winner?'Finished':`Dart ${g.darts+1} of 3`}<br/><b>{turnDarts.map(t=>t.score).join(' + ')||'—'}</b></span></div>
  <div className="darts-stage">
   <svg ref={board} viewBox="-120 -120 240 240" className={`darts-board ${canThrow?'can-throw':''} ${hold?'holding':''}`} role="button" tabIndex={0} aria-label="Dartboard: press and hold to aim, drag to adjust, let go to throw. Keyboard: arrows aim, hold Space and release to throw."
    onPointerDown={e=>{if(!canThrow)return;e.currentTarget.setPointerCapture(e.pointerId);setAim(toBoard(e));start(e.pointerType==='touch'?.32:0);}}
    onPointerMove={e=>{if(hold)setAim(toBoard(e));}} onPointerUp={release} onPointerCancel={()=>setHold(null)}
    onKeyDown={e=>{if(!canThrow)return;const d=({ArrowUp:[0,-.04],ArrowDown:[0,.04],ArrowLeft:[-.04,0],ArrowRight:[.04,0]} as Record<string,number[]>)[e.key];if(d){e.preventDefault();setAim(a=>clampAim({x:a.x+d[0],y:a.y+d[1]}));}if(e.key===' '&&!e.repeat){e.preventDefault();start(0);}if(e.key==='Escape')setHold(null);}}
    onKeyUp={e=>{if(e.key===' '){e.preventDefault();release();}}}>
    <circle r="118" fill="#1c2421"/>
    {DART_SECTORS.map((n,i)=>{const a=(i-.5)*Math.PI/10,b=(i+.5)*Math.PI/10,arc=(r0:number,r1:number)=>`M ${Math.sin(a)*r1} ${-Math.cos(a)*r1} A ${r1} ${r1} 0 0 1 ${Math.sin(b)*r1} ${-Math.cos(b)*r1} L ${Math.sin(b)*r0} ${-Math.cos(b)*r0} ${r0?`A ${r0} ${r0} 0 0 0 ${Math.sin(a)*r0} ${-Math.cos(a)*r0}`:''} Z`,dark=i%2===0;
     return <g key={n}><path d={arc(0,100)} fill={dark?'#22302b':'#efe6cc'}/><path d={arc(94,100)} fill={dark?'#c8473b':'#3d8a5c'}/><path d={arc(57,63)} fill={dark?'#c8473b':'#3d8a5c'}/><text x={Math.sin(i*Math.PI/10)*109} y={-Math.cos(i*Math.PI/10)*109+3} textAnchor="middle" fontSize="9" fontWeight="600" fill="#e9e3cf">{n}</text></g>;})}
    {Array.from({length:20},(_,i)=>{const a=(i-.5)*Math.PI/10;return <line key={i} x1={Math.sin(a)*9.4} y1={-Math.cos(a)*9.4} x2={Math.sin(a)*100} y2={-Math.cos(a)*100} stroke="#b9b39e" strokeWidth=".5"/>;})}
    {[100,94,63,57].map(r=><circle key={r} r={r} fill="none" stroke="#b9b39e" strokeWidth=".6"/>)}<circle r="9.4" fill="#3d8a5c" stroke="#b9b39e" strokeWidth=".6"/><circle r="3.7" fill="#c8473b"/>
    {g.throws.map((t,i)=><g key={`${i}:${t.x}:${t.y}`} className="dart-stuck"><circle cx={t.x*100} cy={t.y*100} r="2.2" fill="#2a2a2a"/><path d={`M ${t.x*100} ${t.y*100} l 7 9 l 2.5 -1.5 l -9 -7.5`} fill="#d9a441"/><path d={`M ${t.x*100+6} ${t.y*100+8} l 6 3 l -2 -6 Z`} fill="#4f86c6"/></g>)}
    {canThrow&&<g className="dart-reticle" transform={`translate(${reticle.x*100} ${reticle.y*100})`}><circle r={Math.max(3,steady*100)} fill="none" stroke={hold?steady<=.025?'#8fe07a':'#f5df90':'#ffffff88'} strokeWidth="1.2" strokeDasharray={hold?'':'3 3'}/><path d="M -7 0 H -2.5 M 2.5 0 H 7 M 0 -7 V -2.5 M 0 2.5 V 7" stroke="#fff" strokeWidth="1.2"/><circle r="1" fill="#fff"/></g>}
   </svg>
   {flash&&<div key={flash.key} className="dart-flash"><strong>{flash.label}</strong><span>{flash.score}</span></div>}
   {canThrow&&<p className="dart-hint">{hold?steady<=.025?'Steady… let go now!':held>2.6?'Your arm is tiring. Let go!':'Hold still while your aim settles…':'Press and hold on the board, drag to aim, let go to throw.'}</p>}
  </div>
  <div className="game-actions">{!joined?<button className="button primary" disabled={g.players.length>=2} onClick={()=>send('game:join')}>{practice?'Start playing':'Join game'}</button>:<button className="button" onClick={()=>send('game:leave')}>Leave game</button>}{g.winner&&joined&&<button className="button primary" onClick={()=>send('game:reset')}>Play again</button>}<span className="muted">{!ready&&joined&&!practice?'Waiting for another player.':'Leaving the activity area releases the game.'}</span></div>
  <details className="game-rules"><summary>How to play</summary><ul>
   <li><b>Aim</b>: press and hold on the board. The ring shows your aim and how much your hand is drifting. Drag to adjust (on touch, the aim sits just above your finger).</li>
   <li><b>Throw</b>: let go. The ring shrinks and turns green as your hand settles; hold too long and it starts to drift again.</li>
   <li className="keys-only">Keyboard: arrows move the aim; hold Space and release to throw.</li>
   <li><b>301</b>: each player starts on 301 and throws three darts a turn. Treble ring scores 3×, double ring 2×, outer bull 25, bullseye 50.</li>
   <li>Finish on exactly zero. Going below zero is a bust: your score goes back to where the turn started.</li>
  </ul></details></>;
}
