import {useEffect,useRef,useState,type CSSProperties} from 'react';
import PoolTable,{BALL_COLORS,type TablePoint} from './PoolTable';
import {POCKETS,POOL_SEATS,SHOT_CLOCK_MS,HEAD_STRING,POOL_FELT,BALL_R,canPlaceCue,groupOf,onEight,poolSide,type PoolMode,type PoolGame} from '../shared/sports';
import type {Snapshot,Activity} from '../shared/world';

const MODES:{mode:PoolMode;title:string;text:string}[]=[
 {mode:'solo',title:'Solo practice',text:'Clear all fifteen balls, the 8 last. Shots and fouls are counted.'},
 {mode:'1v1',title:'1 v 1',text:'Classic eight-ball: solids or stripes, then call the 8.'},
 {mode:'2v2',title:'2 v 2',text:'Two teams of two. Shooters alternate A1, B1, A2, B2.'},
];
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

function Chip({id,down}:{id:number;down?:boolean}){const c=BALL_COLORS[id],style:CSSProperties=id>8?{background:`linear-gradient(#f4f1e6 26%,${c} 26% 74%,#f4f1e6 74%)`}:{background:c};return <i className={`pool-chip ${down?'down':''}`} style={style}><b>{id}</b></i>;}

/** Eight-ball at one table, with online-pool controls: drag on the table to aim, fine-tune on the wheel, pull the power bar and let go to shoot. */
export default function PoolPanel({activity,snapshot,myId,practice,action}:{activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void}){
 const g=snapshot.games.pool[activity.id],send=(type:string,data:Record<string,unknown>={})=>action(type,{...data,activity:activity.id});
 const seat=g.players.indexOf(myId),joined=seat>=0,seated=g.players.filter(Boolean).length,empty=!seated;
 const name=(id:string)=>!id?'Open seat':id===myId?'You':id.startsWith('guest-')?`Player ${Number(id.slice(6))+1}`:snapshot.players.find(p=>p.id===id)?.name||'Player';
 const sideName=(side:number)=>g.mode==='2v2'?`Team ${'AB'[side]}`:name(g.players[g.mode==='solo'?0:side]||'');
 const playing=g.phase==='aim'||g.phase==='rolling',myTurn=joined&&g.phase==='aim'&&(practice?g.players[0]===myId:g.players[g.turn]===myId),side=poolSide(g),own=g.groups[side],eight=g.phase==='aim'&&onEight(g);
 const cue=g.balls[0],legal=(id:number)=>g.break?true:eight?id===8:id!==8&&(g.mode==='solo'||!own||groupOf(id)===own);
 const[angle,setAngle]=useState(0),[pull,setPull]=useState(0),[preset,setPreset]=useState(.6),[spin,setSpin]=useState({x:0,y:0}),[spinOpen,setSpinOpen]=useState(false),[called,setCalled]=useState<number|null>(null),[drag,setDrag]=useState<TablePoint|null>(null),[hint,setHint]=useState(''),[now,setNow]=useState(Date.now()),[wheel,setWheel]=useState(0);
 const gesture=useRef<'aim'|'drag'|''>(''),pullRef=useRef({start:0,height:1,value:0,active:false}),wheelRef=useRef(0);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t);},[]);
 // Each new shot starts clean, as in online pool: centre spin, no pocket called, and the cue aimed at the nearest ball you may hit.
 useEffect(()=>{setCalled(null);setSpin({x:0,y:0});setPull(0);setHint('');if(!myTurn)return;const target=g.balls.filter(b=>b.id>0&&b.pocket===null&&legal(b.id)).sort((a,b)=>Math.hypot(a.x-cue.x,a.z-cue.z)-Math.hypot(b.x-cue.x,b.z-cue.z))[0];if(target)setAngle(Math.atan2(target.z-cue.z,target.x-cue.x));},[g.shot,g.turn,g.phase,myTurn]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{setDrag(null);},[cue.x,cue.z]);
 const cuePos=drag||cue,dragValid=!drag||canPlaceCue(g,drag.x,drag.z);
 function shoot(power:number){if(!myTurn||power<.03)return;if(drag){setHint('Let go of the cue ball first.');return;}if(eight&&called===null){setHint('Call your pocket: tap the pocket you will sink the 8 ball in.');return;}send('game:shot',{angle:wrap(angle),power,spinX:spin.x,spinY:spin.y,...(eight?{pocket:called}:{})});setSpinOpen(false);}
 function pointer(kind:'down'|'move'|'up',p:TablePoint){if(!myTurn)return;
  const inKitchen=g.inHand==='kitchen',limit={x:inKitchen?[-POOL_FELT.x+BALL_R+.06,HEAD_STRING]:[-POOL_FELT.x+BALL_R+.06,POOL_FELT.x-BALL_R-.06],z:POOL_FELT.z-BALL_R-.06},hold=(q:TablePoint)=>({x:clamp(q.x,limit.x[0],limit.x[1]),z:clamp(q.z,-limit.z,limit.z)});
  if(kind==='down'){setHint('');if(g.inHand&&Math.hypot(p.x-cuePos.x,p.z-cuePos.z)<.17){gesture.current='drag';setDrag(hold(p));return;}
   if(eight){const i=POCKETS.findIndex(q=>Math.hypot(q.x-p.x,q.z-p.z)<.22);if(i>=0){setCalled(i);gesture.current='';return;}}gesture.current='aim';}
  if(gesture.current==='drag'){if(kind==='up'){gesture.current='';const at=hold(p);if(canPlaceCue(g,at.x,at.z)){setDrag(at);send('game:place',at);}else{setDrag(null);setHint('That spot is blocked. Place the cue ball somewhere clear.');}}else setDrag(hold(p));return;}
  if(gesture.current==='aim'&&Math.hypot(p.x-cuePos.x,p.z-cuePos.z)>.03)setAngle(Math.atan2(p.z-cuePos.z,p.x-cuePos.x));if(kind==='up')gesture.current='';}
 const remaining=(side:number)=>{const group=g.mode==='solo'?null:g.groups[side];return g.balls.filter(b=>b.id>0&&b.id!==8&&(!group||groupOf(b.id)===group));};
 const clock=g.mode!=='solo'&&g.phase==='aim'&&g.turnAt?clamp(1-(now-g.turnAt)/SHOT_CLOCK_MS,0,1):null;

 const header=<><span className="eyebrow">THE COMMONS · EIGHT-BALL{activity.name?` · ${activity.name.toUpperCase()}`:''}</span><h2>{empty?'Rack them up.':g.phase==='lobby'?'Waiting for players.':g.phase==='finished'?'Rack over.':g.phase==='rolling'?'Balls rolling…':myTurn&&g.players[g.turn]===myId?'Your shot.':`${name(g.players[g.turn])} to shoot.`}</h2></>;
 if(empty)return <>{header}<p className="muted">Choose how you want to play this table.{practice?' In this preview you take every seat yourself.':''}</p>
  <div className="pool-modes">{MODES.map(m=><button key={m.mode} className="pool-mode" onClick={()=>send('game:join',{mode:m.mode})}><strong>{m.title}</strong><span>{m.text}</span><small>{POOL_SEATS[m.mode]} player{POOL_SEATS[m.mode]>1?'s':''}</small></button>)}</div><Rules/></>;
 if(g.phase==='lobby')return <>{header}<p className="muted">{g.mode==='2v2'?'2 v 2':'1 v 1'} · {seated}/{g.players.length} seated. The rack starts when every seat is taken; seat 1 breaks.</p>
  <div className={`pool-seats ${g.mode==='2v2'?'teams':''}`}>{g.players.map((id,i)=><div key={i} className={id?'taken':''}><small>{g.mode==='2v2'?`Team ${'AB'[i%2]} · seat ${Math.floor(i/2)+1}`:`Seat ${i+1}`}</small><strong>{name(id)}</strong>{!id&&!joined&&<button className="button small primary" onClick={()=>send('game:join',{seat:i})}>Take seat</button>}</div>)}</div>
  <div className="game-actions">{joined&&<button className="button" onClick={()=>send('game:leave')}>Leave table</button>}</div><Rules/></>;

 return <>{header}
  <div className={`pool-hud ${g.mode==='solo'?'solo':''}`}>{(g.mode==='solo'?[0]:[0,1]).map(s=>{const active=playing&&side===s,group=g.mode==='solo'?null:g.groups[s],balls=remaining(s),cleared=balls.every(b=>b.pocket!==null);
   return <div key={s} className={`pool-side ${active?'active':''} ${g.phase==='finished'&&g.winner===s?'won':''}`}><div className="pool-side-head"><strong>{sideName(s)}</strong><small>{g.mode==='solo'?`${g.shots} shot${g.shots===1?'':'s'} · ${g.fouls} foul${g.fouls===1?'':'s'}`:group?group==='solids'?'Solids 1–7':'Stripes 9–15':'Open table'}</small></div>
    {g.mode==='2v2'&&<div className="pool-team">{g.players.filter((_,i)=>i%2===s).map((id,i)=><span key={i} className={active&&g.players[g.turn]===id?'shooting':''}>{name(id)}</span>)}</div>}
    <div className="pool-chips">{g.mode==='solo'||group?<>{balls.map(b=><Chip key={b.id} id={b.id} down={b.pocket!==null}/>)}{cleared&&<Chip id={8}/>}</>:<em>Pot a ball to claim a group</em>}</div>
    {active&&clock!==null&&<div className={`pool-clock ${clock<.25?'low':''}`}><i style={{width:`${clock*100}%`}}/></div>}</div>;})}</div>
  <p className="pool-message" aria-live="polite">{hint||g.message}{myTurn&&eight&&called===null&&!hint?' Tap a pocket to call the 8.':''}</p>
  <div className={`pool-stage ${myTurn?'live':''}`} tabIndex={0} onKeyDown={e=>{if(!myTurn)return;const step=e.shiftKey?.002:.02;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setAngle(a=>a+(e.key==='ArrowLeft'?step:-step));}if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setPreset(v=>clamp(v+(e.key==='ArrowUp'?.05:-.05),.05,1));}if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();shoot(preset);}}}>
   <div className={`pool-power ${myTurn?'':'off'}`} aria-label="Power: drag down to pull the cue back, let go to shoot" role="slider" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pull*100)}
    onPointerDown={e=>{if(!myTurn)return;e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();pullRef.current={start:e.clientY,height:r.height*.85,value:0,active:true};setPull(0);}}
    onPointerMove={e=>{if(!pullRef.current.active)return;const v=clamp((e.clientY-pullRef.current.start)/pullRef.current.height,0,1);pullRef.current.value=v;setPull(v);}}
    onPointerUp={()=>{if(!pullRef.current.active)return;pullRef.current.active=false;const v=pullRef.current.value;setPull(0);shoot(v);}} onPointerCancel={()=>{pullRef.current.active=false;setPull(0);}}>
    <span className="pool-power-fill" style={{height:`${pull*100}%`}}/><span className="pool-power-preset" style={{top:`${preset*100}%`}}/><span className="pool-power-cue" style={{transform:`translateY(${pull*78}%)`}}/><b>{pull?`${Math.round(pull*100)}%`:'PULL'}</b></div>
   <div className="pool-table-wrap">
    <PoolTable game={g} angle={angle} pull={pull} aiming={myTurn} cue={drag} cueValid={dragValid} showHand={myTurn&&!!g.inHand} callPockets={myTurn&&eight} called={called} legal={legal} onPointer={myTurn?pointer:undefined} onWheel={d=>myTurn&&setAngle(a=>a-d*.0006)}/>
    {myTurn&&<button className="pool-spin-button" aria-label="Set cue ball spin" onClick={()=>setSpinOpen(v=>!v)}><svg viewBox="-1.1 -1.1 2.2 2.2"><circle r="1" fill="#f4f1e6"/><circle cx={spin.x} cy={-spin.y} r=".2" fill="#c8403a"/></svg><small>SPIN</small></button>}
    {myTurn&&spinOpen&&<div className="pool-spin-pad"><strong>Where the cue hits the ball</strong><svg role="slider" tabIndex={0} aria-label="Cue ball spin" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={spin.y} viewBox="-1.15 -1.15 2.3 2.3"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const set=(ev:{clientX:number;clientY:number})=>{const b=e.currentTarget.getBoundingClientRect(),x=(ev.clientX-b.left)/b.width*2.3-1.15,y=1.15-(ev.clientY-b.top)/b.height*2.3,l=Math.max(1,Math.hypot(x,y)/.85);setSpin({x:x/l,y:y/l});};set(e);e.currentTarget.onpointermove=ev=>{if(e.currentTarget.hasPointerCapture(ev.pointerId))set(ev);};}}
      onKeyDown={e=>{const d=({ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]} as Record<string,number[]>)[e.key];if(d){e.preventDefault();e.stopPropagation();const x=spin.x+d[0],y=spin.y+d[1],l=Math.max(1,Math.hypot(x,y)/.85);setSpin({x:x/l,y:y/l});}}}>
      <circle r="1" fill="#f4f1e6" stroke="#c9c2ad" strokeWidth=".03"/><path d="M -1 0 H 1 M 0 -1 V 1" stroke="#d8d2bf" strokeWidth=".02"/><circle cx={spin.x} cy={-spin.y} r=".14" fill="#c8403a"/></svg>
     <small>Top = follow · bottom = draw · sides = English</small><div><button className="button small" onClick={()=>setSpin({x:0,y:0})}>Centre</button><button className="button small primary" onClick={()=>setSpinOpen(false)}>Done</button></div></div>}
    {myTurn&&g.inHand&&!drag&&<span className="pool-tip">Ball in hand{g.inHand==='kitchen'?' behind the line':''}: drag the cue ball to place it.</span>}
   </div>
   <div className={`pool-wheel ${myTurn?'':'off'}`} aria-label="Fine aim: drag up or down" style={{backgroundPositionY:`${wheel}px`}}
    onPointerDown={e=>{if(!myTurn)return;e.currentTarget.setPointerCapture(e.pointerId);wheelRef.current=e.clientY;}}
    onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const dy=e.clientY-wheelRef.current;wheelRef.current=e.clientY;setWheel(w=>w+dy);setAngle(a=>a-dy*.0012);}}><b>FINE</b></div>
  </div>
  {g.phase==='finished'&&<div className="pool-result"><strong>{g.mode==='solo'?'Table cleared!':`${sideName(g.winner??0)} ${sideName(g.winner??0)==='You'?'win':'wins'} the rack!`}</strong><span>{g.message}</span></div>}
  <div className="game-actions">
   {joined&&g.phase==='finished'&&<button className="button primary" disabled={!g.players.every(Boolean)} onClick={()=>send('game:reset')}>{practice||g.mode==='solo'?'Rack again':`Rematch (${g.confirm.length}/${g.players.filter(id=>!id.startsWith('guest-')).length})`}</button>}
   {joined?<button className="button" onClick={()=>send('game:leave')}>{playing&&g.mode!=='solo'?'Resign':'Leave table'}</button>:g.players.includes('')&&g.phase==='finished'?<button className="button primary" onClick={()=>send('game:join')}>Take the open seat</button>:<span className="muted">Watching · {seated}/{g.players.length} seated</span>}
   {myTurn&&<span className="muted keys-only">Keys: ←/→ aim (Shift = fine) · ↑/↓ power {Math.round(preset*100)}% · Space shoots</span>}
  </div><Rules/></>;
}

function Rules(){return <details className="game-rules"><summary>How to play</summary><ul>
 <li><b>Aim</b> by dragging anywhere on the table; the cue points where you drag. Use the <b>FINE</b> wheel <span className="keys-only">(or the mouse wheel) </span>for small adjustments.</li>
 <li><b>Shoot</b> by pulling the power bar on the left down and letting go. Pull further for a harder shot.</li>
 <li><b>Spin</b>: tap the cue ball button and pick where the tip strikes: top for follow, bottom for draw, sides for English.</li>
 <li><b>Break</b> from behind the line. Pocket a ball or drive four to a cushion, or it is a foul. The table stays open after the break; the 8 on the break is spotted.</li>
 <li>The first ball you legally pocket claims your group, solids (1–7) or stripes (9–15). Pocket your own group to keep shooting.</li>
 <li><b>Fouls</b> (scratch, a ball off the table, no ball hit, the wrong ball first, or no cushion after contact) give the next player <b>ball in hand</b> anywhere: drag the cue ball to place it.</li>
 <li>Once your group is clear, hit the 8 first and <b>tap a pocket to call it</b>. The 8 in the called pocket wins; early, in the wrong pocket, or with a foul loses the rack.</li>
 <li>1 v 1 and 2 v 2 have a 45-second shot clock; running it out is a foul. In 2 v 2 the shooters alternate teams: A1, B1, A2, B2.</li>
 <li>Solo: clear the table with the 8 last. An early 8 is spotted and counted as a foul.</li>
 </ul><p>Office movement pauses while this panel is open. Walking away from the table resigns the rack.</p></details>;}
