import {lazy,Suspense} from 'react';
import type {Snapshot,Activity} from '../shared/world';
import {floorSeats} from '../shared/building';
const PoolPanel=lazy(()=>import('./PoolPanel'));
const BowlingPanel=lazy(()=>import('./BowlingPanel'));
const DartsPanel=lazy(()=>import('./DartsPanel'));
const ChessPanel=lazy(()=>import('./ChessPanel'));
const Connect4Panel=lazy(()=>import('./Connect4Panel'));
type Props={activity:Activity;snapshot:Snapshot;myId:string;practice:boolean;action:(type:string,data?:Record<string,unknown>)=>void};
/** Opens the panel for the game you walked up to. Chess and Connect Four seat you at the table when you join. */
export default function GamePanel(props:Props){const {activity,snapshot,myId,action}=props;
 const join=()=>{const me=snapshot.players.find(p=>p.id===myId),prefix=activity.kind==='chess'?'chess-':'connect4-';if(me&&!me.seat){const s=floorSeats(me.floor).filter(s=>s.id.includes(prefix)&&s.room===me.room&&!snapshot.players.some(p=>p.seat===s.id)&&Math.hypot(s.x-me.x,s.z-me.z)<2.2).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];if(s)action('seat',{id:s.id});}action('game:join',{activity:activity.id});};
 return <Suspense fallback={<p>Opening the game…</p>}>{activity.kind==='pool'?<PoolPanel {...props}/>:activity.kind==='bowling'?<BowlingPanel {...props}/>:activity.kind==='darts'?<DartsPanel {...props}/>:activity.kind==='chess'?<ChessPanel {...props} join={join}/>:<Connect4Panel {...props} join={join}/>}</Suspense>;
}
