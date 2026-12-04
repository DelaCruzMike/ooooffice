import {useMemo,useState} from 'react';
import {Chess,type Square,type PieceSymbol} from 'chess.js';
import {newChess,type Snapshot,type Activity} from '../shared/world';

const GLYPH:Record<PieceSymbol,string>={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const VALUE:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
/** Chess, one player against another. White joins first; colours swap on each rematch. */
export default function ChessPanel({activity,snapshot,myId,practice,action,join}:{activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void;join:()=>void}){
 const g=snapshot.games.chess[activity.id]??newChess(),send=(type:string,data:Record<string,unknown>={})=>action(type,{...data,activity:activity.id});
 const seat=g.players.indexOf(myId),joined=seat>=0,ready=joined&&(practice||g.players.length===2),mine=practice?g.turn:seat===0?'w':'b';
 const myTurn=ready&&!g.result&&g.turn===mine,flip=!practice&&seat===1;
 const[selected,setSelected]=useState<Square|null>(null),[promote,setPromote]=useState<{from:Square;to:Square}|null>(null),[confirmResign,setConfirmResign]=useState(false);
 // Replay the game to recover the last move, check and captures.
 const {chess,last,captured}=useMemo(()=>{const c=new Chess();for(const san of g.history)c.move(san);const moves=c.history({verbose:true}),captured:{w:PieceSymbol[];b:PieceSymbol[]}={w:[],b:[]};for(const m of moves)if(m.captured)captured[m.color].push(m.captured);return {chess:c,last:moves.at(-1),captured};},[g.history]);
 const legal=selected?chess.moves({square:selected,verbose:true}):[],name=(i:number)=>practice?(i?'Black':'White'):g.players[i]===myId?'You':snapshot.players.find(p=>p.id===g.players[i])?.name||'Waiting…';
 const checkSquare=chess.inCheck()?chess.board().flat().find(p=>p?.type==='k'&&p.color===chess.turn())?.square:undefined;
 function move(from:Square,to:Square){const m=chess.moves({square:from,verbose:true}).find(m=>m.to===to);if(!m)return false;if(m.promotion){setPromote({from,to});return true;}send('game:chess',{from,to});setSelected(null);return true;}
 function click(square:Square){if(!myTurn)return;if(selected&&move(selected,square))return;const p=chess.get(square);setSelected(p?.color===chess.turn()&&square!==selected?square:null);}
 const ranks=flip?[0,1,2,3,4,5,6,7].reverse():[0,1,2,3,4,5,6,7],files=flip?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
 const material=(c:'w'|'b')=>captured[c].reduce((n,p)=>n+VALUE[p],0),pairs=Array.from({length:Math.ceil(g.history.length/2)},(_,i)=>[g.history[i*2],g.history[i*2+1]]);
 const player=(i:number)=>{const c=i?'b':'w',lead=material(c as 'w'|'b')-material((i?'w':'b') as 'w'|'b');return <div className={`chess-player ${!g.result&&g.turn===c&&ready?'active':''}`}><i className={`chess-dot ${c}`}/><strong>{name(i)}</strong><span className="chess-captures">{captured[c as 'w'|'b'].map((p,j)=><b key={j} className={c==='w'?'black-piece':'white-piece'}>{GLYPH[p]}</b>)}{lead>0&&<small>+{lead}</small>}</span></div>;};
 const winnerSide=g.result==='Checkmate'?(chess.turn()==='w'?1:0):g.result.endsWith('resigned')?(g.result.startsWith('White')?1:0):null,winnerName=winnerSide===null?'':name(winnerSide);
 const status=g.result?`${g.result}${winnerName?` · ${winnerName} ${winnerName==='You'?'win':'wins'}`:''}`:!ready?joined?'Waiting for an opponent.':'Take a seat to play.':`${g.turn==='w'?'White':'Black'} to move${chess.inCheck()?' · check!':''}`;
 return <><span className="eyebrow">THE COMMONS · CHESS</span><h2>{g.result?'Game over.':myTurn&&!practice?'Your move.':ready?`${g.turn==='w'?name(0):name(1)} to move.`:'Chess, 1 v 1.'}</h2>
  <p className="muted">{practice?'Local preview: you move both sides. In the live office chess is 1 v 1.':`${g.players.length}/2 players · spectators welcome`}</p>
  <div className="chess-layout">
   <div className="chess-main">{player(flip?0:1)}
    <div className={`chess-board ${flip?'flipped':''}`} role="grid" aria-label="Chess board">{ranks.flatMap(r=>files.map(c=>{const square=`${'abcdefgh'[c]}${8-r}` as Square,piece=chess.get(square),target=legal.find(m=>m.to===square);
     return <button role="gridcell" key={square} aria-label={`${square}${piece?' '+(piece.color==='w'?'white':'black')+' '+piece.type:''}`} disabled={!ready||!!g.result}
      className={`${(r+c)%2?'dark':'light'} ${selected===square?'selected':''} ${target?target.captured?'capture':'legal':''} ${last&&(last.from===square||last.to===square)?'last':''} ${checkSquare===square?'check':''}`}
      draggable={myTurn&&piece?.color===chess.turn()} onDragStart={()=>setSelected(square)} onDragOver={e=>{if(selected)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(selected)move(selected,square);}} onClick={()=>click(square)}>
      {piece&&<span className={piece.color==='w'?'white-piece':'black-piece'}>{GLYPH[piece.type]}</span>}<small className="file">{r===ranks[7]?'abcdefgh'[c]:''}</small><small className="rank">{c===files[0]?8-r:''}</small></button>;}))}
     {promote&&<div className="chess-promote" role="dialog" aria-label="Promote pawn"><span>Promote to</span>{(['q','r','b','n'] as PieceSymbol[]).map(p=><button key={p} className={chess.turn()==='w'?'white-piece':'black-piece'} onClick={()=>{send('game:chess',{...promote,promotion:p});setPromote(null);setSelected(null);}}>{GLYPH[p]}</button>)}<button className="button small" onClick={()=>setPromote(null)}>Cancel</button></div>}
    </div>
    {player(flip?1:0)}</div>
   <aside className="chess-side"><div className="game-status">{status}</div><ol className="chess-moves">{pairs.map(([w,b],i)=><li key={i}><span>{w}</span><span>{b||''}</span></li>)}{!pairs.length&&<li className="muted">No moves yet.</li>}</ol></aside>
  </div>
  <div className="game-actions">{!joined?<button className="button primary" disabled={g.players.length>=2} onClick={join}>{practice?'Start playing':g.players.length?'Join as Black':'Join as White'}</button>:!g.result&&ready?confirmResign?<><button className="button" onClick={()=>{send('game:resign');setConfirmResign(false);}}>Yes, resign</button><button className="button" onClick={()=>setConfirmResign(false)}>Keep playing</button></>:<button className="button" onClick={()=>setConfirmResign(true)}>Resign</button>:<button className="button" onClick={()=>send('game:leave')}>Leave game</button>}{g.result&&joined&&<button className="button primary" onClick={()=>send('game:reset')}>Rematch{!practice?' (swap colours)':''}</button>}<span className="muted">{myTurn?'Click a piece, then a highlighted square, or drag it.':'Leaving the table ends the game.'}</span></div>
  <details className="game-rules"><summary>How to play</summary><ul><li>Two players: the first to join plays White and moves first; colours swap on each rematch.</li><li>Click or drag a piece to see its legal moves. Pawns reaching the last rank are promoted (you choose the piece).</li><li>Checkmate wins. Stalemate, threefold repetition, insufficient material and the fifty-move rule are draws. You can resign at any time.</li></ul></details></>;
}
