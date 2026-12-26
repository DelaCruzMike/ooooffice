import {useState,type CSSProperties} from 'react';
import {newGame,type Snapshot,type Activity} from '../shared/world';

const COLORS=['','Red','Yellow'];
/** Connect Four, played like the online versions: hover a column to preview, click to drop, four in a row wins. */
export default function Connect4Panel({activity,snapshot,myId,practice,action,join}:{activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void;join:()=>void}){
 const g=snapshot.games.connect4[activity.id]??newGame(),send=(type:string,data:Record<string,unknown>={})=>action(type,{...data,activity:activity.id});
 const seat=g.players.indexOf(myId),joined=seat>=0,ready=joined&&(practice||g.players.length===2),over=Boolean(g.winner||g.draw);
 const myTurn=ready&&!over&&(practice||g.players[g.turn-1]===myId),[hover,setHover]=useState<number|null>(null);
 const name=(i:number)=>practice?`${COLORS[i]}`:g.players[i-1]===myId?'You':snapshot.players.find(p=>p.id===g.players[i-1])?.name||'Waiting…';
 const full=(col:number)=>g.board[col]!==0,drop=(col:number)=>{if(myTurn&&!full(col))send('game:drop',{column:col});};
 const status=g.winner?`${name(g.winner)} ${name(g.winner)==='You'?'win':'wins'}!`:g.draw?'Board full: a draw.':!ready?joined?'Waiting for an opponent.':'Take a seat to play.':myTurn&&!practice?'Your turn.':`${name(g.turn)} to move.`;
 return <><span className="eyebrow">THE COMMONS · CONNECT FOUR</span><h2>{status}</h2>
  <p className="muted">{practice?'Local preview: you drop for both colours. In the live office this is 1 v 1.':`${g.players.length}/2 players · spectators welcome`}</p>
  <div className="c4-players">{[1,2].map(i=><div key={i} className={`${!over&&g.turn===i&&ready?'active':''} ${g.winner===i?'won':''}`}><i className={`c4-chip c4-${i}`}/><strong>{name(i)}</strong><small>{COLORS[i]}{g.first===i?' · moves first':''}</small></div>)}</div>
  <div className={`c4-board ${myTurn?'live':''}`} role="grid" aria-label="Connect Four board" tabIndex={0} onMouseLeave={()=>setHover(null)}
   onKeyDown={e=>{if(!myTurn)return;const n=Number(e.key);if(n>=1&&n<=7){e.preventDefault();drop(n-1);return;}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setHover(h=>Math.max(0,Math.min(6,(h??3)+(e.key==='ArrowLeft'?-1:1))));}if((e.key==='Enter'||e.key===' ')&&hover!==null){e.preventDefault();drop(hover);}}}>
   <div className="c4-preview" aria-hidden="true">{Array.from({length:7},(_,col)=><span key={col}>{myTurn&&hover===col&&!full(col)&&<i className={`c4-disc c4-${g.turn} ghost`}/>}</span>)}</div>
   <div className="c4-grid">{Array.from({length:7},(_,col)=><button key={col} className={`c4-column ${hover===col&&myTurn?'hover':''}`} aria-label={`Drop in column ${col+1}`} disabled={!myTurn||full(col)} onMouseEnter={()=>setHover(col)} onFocus={()=>setHover(col)} onClick={()=>drop(col)}>
    {Array.from({length:6},(_,row)=>{const at=row*7+col,v=g.board[at];return <span key={row} className="c4-cell">{v>0&&<i className={`c4-disc c4-${v} ${g.last===at?'dropped':''} ${g.line.includes(at)?'winning':over&&g.winner?'dim':''}`} style={{'--fall':row+1} as CSSProperties}/>}</span>;})}
   </button>)}</div>
  </div>
  <div className="game-actions">{!joined?<button className="button primary" disabled={g.players.length>=2} onClick={join}>{practice?'Start playing':g.players.length?'Join as Yellow':'Join as Red'}</button>:<button className="button" onClick={()=>send('game:leave')}>Leave game</button>}{over&&joined&&<button className="button primary" onClick={()=>send('game:reset')}>Play again</button>}<span className="muted">{myTurn?<><span className="keys-only">Click a column, or press 1–7. ←/→ and Enter work too.</span><span className="touch-only">Tap a column to drop your disc.</span></>:'Leaving the table ends the game.'}</span></div>
  <details className="game-rules"><summary>How to play</summary><ul><li>Take turns dropping a disc into one of the seven columns; it falls to the lowest free space.</li><li>Connect four of your colour in a row (across, up and down, or diagonally) to win. A full board with no four is a draw.</li><li>The first move alternates each time you play again.</li></ul></details></>;
}
