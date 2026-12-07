import {LOBBY_LAYOUT} from './lobby.js';
import {IT_CAT_SPOTS,IT_ROOMS,floorCanStand,floorConfig,floorRoomAt,floorRooms,floorSeats,floorFurniture,npcAllowedRoom,type FloorId} from './building.js';
import {manilaMinutes,officePhase,staffInfo,staffLine,STAFF} from './staff.js';
import {inside,entrance,doorRect,doorRects,type Vec,type Doors,type Player} from './world.js';
export const GUARD_PHRASES=['OY GISING!!!','walang kanin busseeng?','oy ano yan? bawal yan ah!','bold ba yan pag bold di ako interesado','happe new year!!!'];
export type NpcState=Vec&{id:string;name:string;floor:FloorId;profile:'guard'|'lobby-security'|'bartender'|'custodian'|'cat'|'musician'|'receptionist'|'ambient'|'office';/** Office staff who have clocked out (or not yet in) are off the floor. */away?:boolean;variant:number;rotation:number;y:number;seat?:string;animation:'walk'|'idle'|'sweep'|'sit'|'sleep'|'look'|'shout'|'play'|'phone'|'read'|'coffee'|'type'|'chat'|'shake'|'serve'|'check';bubble:string;bubbleUntil:number;activityUntil?:number;activityAt?:number;};
/**
 * A wander destination. On the big floors staff pick somewhere within 30 m, so they drift across the floor in short walks
 * (and the path search stays cheap); elsewhere anywhere on the floor.
 */
function roam(n:Vec,b:{x:number;z:number;w:number;d:number},u:number,v:number):Vec{const reach=Math.min(b.w,b.d)>80?30:Infinity,clamp=(value:number,c:number,size:number)=>Math.max(c-size/2+1,Math.min(c+size/2-1,value));
 return reach===Infinity?{x:b.x+(u-.5)*(b.w-2),z:b.z+(v-.5)*(b.d-2)}:{x:clamp(n.x+(u-.5)*2*reach,b.x,b.w),z:clamp(n.z+(v-.5)*2*reach,b.z,b.d)};}
const NPC_ROLES:Record<NpcState['profile'],string>={guard:'Security','lobby-security':'Entrance security',bartender:'Bartender',custodian:'Custodian',musician:'IT · Music',receptionist:'Reception',ambient:'Visitor',cat:'Office cat',office:'Staff'};
export function npcDepartment(n:Pick<NpcState,'profile'|'floor'>&{name?:string}):string {
 // The IT musician keeps his "IT · Music" badge; on another floor the role is just music.
 const title=staffInfo((n as {name?:string}).name??'').title;
 return `${title??(n.profile==='musician'&&n.floor!=='1'?'Music':NPC_ROLES[n.profile])} · ${floorConfig(n.floor).name}`;
}
// Keep the established staff indices stable: the three cats have individual render variants.
const definitions:[string,FloorId,NpcState['profile'],number,number][]=[
 ['Chester','2','guard',...spot('hr-security')],['Jay-R','1','guard',-18,-10.5],['Raymond','3','guard',12,10.5],
 ['Ate Neko','3','custodian',-24,-10.5],['Ate Minda','1','custodian',-5,10.5],
 ['Wesley','1','cat',-24,-1.5],['Nami','1','cat',-17,-1.5],['Oli','1','cat',-18.3,-.5],['Joms','2','custodian',...spot('hr-custodians',1)],
 ['Mika','G','receptionist',LOBBY_LAYOUT.receptionist.x,LOBBY_LAYOUT.receptionist.z],
 ['Alex','G','ambient',-10.9,3.8],['Rafael','G','ambient',10.9,6.9],['Camille','G','ambient',-11,10],['Sam','G','ambient',3,-10.5],
 ['Sofia','G','receptionist',LOBBY_LAYOUT.receptionists[0].x,LOBBY_LAYOUT.receptionists[0].z],
 ['Andre','G','receptionist',LOBBY_LAYOUT.receptionists[2].x,LOBBY_LAYOUT.receptionists[2].z],
 ['Nico','G','bartender',LOBBY_LAYOUT.bartender.x,LOBBY_LAYOUT.bartender.z],
 ['Ben','G','lobby-security',LOBBY_LAYOUT.security.x,LOBBY_LAYOUT.security.z],
 ['Mara','G','ambient',LOBBY_LAYOUT.barGuests[0].x,LOBBY_LAYOUT.barGuests[0].z],
 ['Lea','G','ambient',LOBBY_LAYOUT.barGuests[1].x,LOBBY_LAYOUT.barGuests[1].z],
 // Chatting & Sales staff: one of each roaming role from the other floors, new people so nobody appears twice.
 ['Ronnie','4','guard',-24,-20],['Ate Lorna','4','custodian',20,32],['Paolo','4','musician',40,-32],
 // Administration & HR: office staff start at their desks (they leave and arrive by the lift with their shifts), plus Lai,
 // the newest custodian.
 ...['Daisy','RJ','Ding Dong','Adrian','Marie','Dee','Larz','Edward','Cheska'].map((name):[string,FloorId,NpcState['profile'],number,number]=>[name,'2','office',...deskSpot(name)]),
 ['Lai','2','custodian',...spot('hr-custodians',2)],
];
/** A standable spot in a room, near its middle (the n-th one found, so several people can start in one room). */
function spot(room:string,n=0):[number,number]{const r=floorRooms('2').find(r=>r.id===room)!;let found=0;
 for(let ring=0;ring<8;ring++)for(let i=0;i<Math.max(1,ring*8);i++){const a=i/Math.max(1,ring*8)*Math.PI*2,p={x:r.x+Math.cos(a)*ring*.5,z:r.z+Math.sin(a)*ring*.5};if(Math.abs(p.x-r.x)<r.w/2-.5&&Math.abs(p.z-r.z)<r.d/2-.5&&floorCanStand(p,'2')&&found++===n)return [p.x,p.z];}
 return [r.x,r.z];}
function deskSpot(name:string):[number,number]{const s=floorSeats('2').find(s=>s.id===STAFF[name].desk)!;return [s.x,s.z];}
/** The two guests seated at the lobby bar (variants 18 and 19). */
const barGuest=(variant:number)=>variant===18||variant===19;
const CAT_ROOM=IT_ROOMS.find(r=>r.id==='it-manager')!;
/** Personal space used by the separation pass: people keep about a metre apart, cats a little less. */
const personalSpace=(n:Pick<NpcState,'profile'>)=>n.profile==='cat'?.35:.5;
/** `avoid`: points to keep clear of, such as people sitting down (their chairs are not furniture, so the grid can't see them). */
export function pathfind(from:Vec,to:Vec,floor:FloorId,doors:Doors,cat=false,profile='navigation',avoid:Vec[]=[]):Vec[]{const key=(p:Vec)=>`${p.x},${p.z}`,start={x:Math.round(from.x),z:Math.round(from.z)},goal={x:Math.round(to.x),z:Math.round(to.z)};
 const valid=(p:Vec)=>floorCanStand(p,floor,cat?.18:.3)&&(cat?floorRoomAt(p,floor)==='it-manager':(profile==='navigation'||npcAllowedRoom(floorRoomAt(p,floor),profile)))&&!floorRooms(floor).some(r=>doors[r.id]?.closed&&doorRects(r.id).some(d=>inside(p,d,.45)))&&Math.hypot(p.x-floorConfig(floor).landing.x,p.z-floorConfig(floor).landing.z)>1.5&&!avoid.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<.75);
 if(!valid(goal))return [];
 // A* on a 1 m grid. The open list is a binary heap ordered by cost + distance left (stale entries are skipped when
 // popped), and each cell's walkability is checked once per search.
 const cost=new Map([[key(start),0]]),came=new Map<string,Vec>(),closed=new Set<string>(),ok=new Map<string,boolean>(),h=(p:Vec)=>Math.abs(p.x-goal.x)+Math.abs(p.z-goal.z);
 const heap:{f:number;p:Vec}[]=[{f:h(start),p:start}];
 const push=(f:number,p:Vec)=>{heap.push({f,p});let i=heap.length-1;while(i>0){const up=(i-1)>>1;if(heap[up].f<=heap[i].f)break;[heap[up],heap[i]]=[heap[i],heap[up]];i=up;}};
 const pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let i=0;for(;;){const l=i*2+1,r=l+1;let m=i;if(l<heap.length&&heap[l].f<heap[m].f)m=l;if(r<heap.length&&heap[r].f<heap[m].f)m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;};
 let count=0;const goalKey=key(goal);
 while(heap.length&&count++<5000){const p=pop().p,k=key(p);if(closed.has(k))continue;if(k===goalKey){const path:Vec[]=[];let q=p;while(key(q)!==key(start)){path.unshift(q);q=came.get(key(q))!;}return path;}closed.add(k);
  for(const [x,z]of[[1,0],[-1,0],[0,1],[0,-1]]){const q={x:p.x+x,z:p.z+z},next=key(q),c=cost.get(k)!+1;if(closed.has(next)||c>=(cost.get(next)??Infinity))continue;
  // Both cells can be clear with a thin wall between them (cells are 1 m apart, walls 0.18 m): the step's midpoint must be clear too.
  const mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2};if(!floorCanStand(mid,floor,cat?.18:.25)||avoid.some(a=>Math.hypot(a.x-mid.x,a.z-mid.z)<.6))continue;let walkable=ok.get(next);if(walkable===undefined){walkable=valid(q);ok.set(next,walkable);}if(!walkable)continue;cost.set(next,c);came.set(next,p);push(c+h(q),q);}}
 return [];
}
export class NpcSystem {
 states:NpcState[]=definitions.map(([name,floor,profile,x,z],variant)=>({id:`npc-${variant}`,name,floor,profile,variant,x,z,y:barGuest(variant)?.3:0,rotation:profile==='bartender'?-Math.PI/2:barGuest(variant)?Math.PI/2:profile==='receptionist'?0:variant,animation:barGuest(variant)?'chat':'idle',bubble:'',bubbleUntil:0,...(barGuest(variant)?{seat:`lobby-stool-${z}-seat`}:{})}));
 private tasks=new Map<string,{path:Vec[];wait:number;phrase:number;blocked:number;goal?:Vec;activity?:string;schedule?:number;nextFloor?:FloorId;mode?:'home'|'round';rounds?:number;target?:string;pose?:number;best?:number;bestAt?:number}>();
 /** Minutes after midnight, Manila time; the local preview can pin it to any time of day. */
 clock:()=>number=()=>manilaMinutes();private seed=41573;time=0;
 private securitySequence:{stage:'idle'|'approach'|'check'|'return';path:Vec[];nextCheck:number;visitor?:string}={stage:'idle',path:[],nextCheck:0};
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 private lobbyActivity(n:NpcState,dt:number,players:Player[]):boolean{
  if(n.floor!=='G')return false;
  if(n.bubbleUntil<=this.time)n.bubble='';
  if(n.profile==='receptionist'){
   const phase=(this.time+n.variant*1900)%18000;
   n.animation=phase<8000?'type':phase<14000?'look':'chat';
   const guest=players.find(p=>p.floor==='G'&&!p.inElevator&&Math.hypot(p.x-n.x,p.z-n.z)<4.5);
   n.rotation=guest?Math.max(-.65,Math.min(.65,Math.atan2(guest.x-n.x,guest.z-n.z))):Math.sin(this.time/6000+n.variant)*.2;
   return true;
  }
  if(n.profile==='bartender'){
   const phase=this.time%16000,previous=n.animation;
   n.animation=phase<7000?'shake':phase<11500?'serve':'look';
   n.rotation=-Math.PI/2;
   if(n.animation==='serve'&&previous!=='serve'){n.bubble='Your drinks are ready. Enjoy!';n.bubbleUntil=this.time+3200;}
   return true;
  }
  if(n.seat){
   const phase=(this.time+(n.variant-18)*6500)%14000,previous=n.animation;
   n.animation=phase<8500?'chat':'coffee';
   n.rotation=Math.PI/2;
   if(n.animation==='chat'&&previous!=='chat'){n.bubble=n.variant===18?'How was your day?':'Good! It is nice to catch up.';n.bubbleUntil=this.time+3000;}
   return true;
  }
  if(n.profile==='lobby-security'){
   const sequence=this.securitySequence;
   const target=players.find(p=>p.floor==='G'&&!p.inElevator&&!p.seat&&Math.hypot(p.x-LOBBY_LAYOUT.securityCheck.x,p.z-LOBBY_LAYOUT.securityCheck.z)<1.05);
   const beside={x:LOBBY_LAYOUT.securityCheck.x+.95,z:LOBBY_LAYOUT.securityCheck.z},around=LOBBY_LAYOUT.securityCheck.z+.9;
   if(target&&sequence.stage==='idle'&&this.time>=sequence.nextCheck){
    sequence.stage='approach';sequence.visitor=target.id;sequence.nextCheck=this.time+14000;
    sequence.path=[{x:LOBBY_LAYOUT.security.x,z:around},{x:beside.x,z:around},beside];
    n.bubble='Welcome! A quick security check.';n.bubbleUntil=this.time+3000;
   }
   const visitor=target?.id===sequence.visitor?target:undefined;
   if((sequence.stage==='check'&&this.time>=(n.activityUntil||0))||((sequence.stage==='check'||sequence.stage==='approach')&&!visitor)){
    if(sequence.stage==='check'){n.bubble='All clear. Welcome to Ooooffice!';n.bubbleUntil=this.time+3000;}
    sequence.stage='return';sequence.path=[{x:n.x,z:around},{x:LOBBY_LAYOUT.security.x,z:around},LOBBY_LAYOUT.security];
   }
   if(sequence.path.length){
    const q=sequence.path[0],distance=Math.hypot(q.x-n.x,q.z-n.z),step=Math.min(distance,dt*1.45);
    if(distance>.001){n.rotation=Math.atan2(q.x-n.x,q.z-n.z);n.x+=(q.x-n.x)/distance*step;n.z+=(q.z-n.z)/distance*step;}
    n.animation='walk';
    if(distance<=step+.001)sequence.path.shift();
    if(!sequence.path.length){
     if(sequence.stage==='approach'){sequence.stage='check';n.activityAt=this.time;n.activityUntil=this.time+4500;}
     else sequence.stage='idle';
    }
   }else{
    n.animation=sequence.stage==='check'?'check':'look';
    n.rotation=visitor&&sequence.stage==='check'?Math.atan2(visitor.x-n.x,visitor.z-n.z):-Math.PI/2;
   }
   return true;
  }
  return false;
 }
 tick(dt:number,doors:Doors,players:Player[]){this.time+=dt*1000;let planningBudget=2;const minutes=this.clock();for(const n of this.states){if(n.away&&n.profile!=='office')n.away=false;if(n.bubble&&n.bubbleUntil<=this.time&&n.profile!=='bartender'&&!n.seat?.startsWith('lobby-'))n.bubble='';let t=this.tasks.get(n.id);if(!t){t={path:[],wait:this.time+this.random()*10000,phrase:this.time+30000+this.random()*150000,blocked:0};this.tasks.set(n.id,t);t.schedule=this.time+120000+this.random()*180000;if(staffInfo(n.name).base)t.mode=n.floor==='2'&&n.name!=='Lai'?'home':'round';
  // Office staff start the day off the floor if it is outside their hours, and come in by the lift.
  if(n.profile==='office'&&officePhase(minutes,staffInfo(n.name).offset??0)==='off')n.away=true;}
 const info=staffInfo(n.name),observed=players.some(p=>p.floor===n.floor&&!p.inElevator);
 if(info.base&&this.time>=(t.schedule||Infinity))this.rotate(n,t,players);
 // Office staff and staff on a spell in their base room follow their own routine; route planning shares the per-tick budget.
 if(n.profile==='office'||info.base&&t.mode==='home'&&n.floor==='2'){this.planned=false;const settled=n.profile==='office'?this.office(n,t,doors,players,observed,minutes,planningBudget>0):this.atBase(n,t,doors,players,observed,info.base!,planningBudget>0);if(this.planned)planningBudget--;if(settled)continue;}
 if(!players.some(p=>p.floor===n.floor&&!p.inElevator))continue;
 if(this.lobbyActivity(n,dt,players))continue;
 if(n.profile==='guard'&&n.bubbleUntil>this.time&&n.bubble){n.animation='shout';continue;}
 const plays=n.profile==='musician'||Boolean(info.plays);
 if(plays&&n.activityUntil&&n.activityUntil>this.time){n.animation='play';continue;}
 if(plays&&!n.seat&&this.time>=t.phrase&&!t.path.length&&floorRooms(n.floor).find(r=>r.id===floorRoomAt(n,n.floor))?.roomType!=='rest'){n.activityAt=this.time;n.activityUntil=this.time+10000+this.random()*30000;n.animation='play';t.phrase=n.activityUntil+45000+this.random()*90000;t.wait=n.activityUntil+2000;continue;}
 if(n.profile==='cat'&&this.time>=t.phrase){n.bubble='Meow';n.bubbleUntil=this.time+3500;t.phrase=this.time+45000+this.random()*120000;}
 if(n.profile==='guard'&&this.time>=t.phrase){const active=new Set(this.states.filter(q=>q.bubbleUntil>this.time).map(q=>q.bubble));const phrases=GUARD_PHRASES.filter(p=>!active.has(p));n.bubble=phrases[Math.floor(this.random()*phrases.length)]||'';n.bubbleUntil=this.time+6000;n.animation='shout';t.wait=n.bubbleUntil+1200;const nearby=players.find(p=>p.floor===n.floor&&Math.hypot(p.x-n.x,p.z-n.z)<10);if(nearby)n.rotation=Math.atan2(nearby.x-n.x,nearby.z-n.z);t.phrase=this.time+30000+this.random()*150000;}if(n.bubbleUntil<this.time)n.bubble='';if(n.animation==='shout'&&!n.bubble&&this.time<t.wait){n.animation='idle';continue;}if(plays&&n.activityUntil&&n.activityUntil<=this.time){n.activityUntil=0;n.animation='idle';}if(n.animation==='shout'&&n.bubble)continue;
 if(n.profile==='cat'&&t.activity==='tower'&&!t.path.length){if(this.time<t.wait){n.y=Math.min(1.65,n.y+dt*1.5);n.x+=(IT_CAT_SPOTS.tower.x-n.x)*Math.min(1,dt*3);n.animation='sleep';continue;}n.x+=(IT_CAT_SPOTS.towerApproach.x-n.x)*Math.min(1,dt*4);n.y=Math.max(0,n.y-dt*1.5);if(n.y>0||n.x<IT_CAT_SPOTS.towerApproach.x-.05)continue;n.x=IT_CAT_SPOTS.towerApproach.x;t.activity=undefined;}
 if(t.path.length){const q=t.path[0],distance=Math.hypot(q.x-n.x,q.z-n.z),step=Math.min(distance,dt*(n.profile==='cat'?.65:1.1)),p={x:n.x+(q.x-n.x)/Math.max(distance,.001)*step,z:n.z+(q.z-n.z)/Math.max(distance,.001)*step};/* Too close to someone only if the step brings us closer: an overlap can always be walked out of. */const closer=(o:Vec,reach:number)=>{const d=Math.hypot(o.x-p.x,o.z-p.z);return d<reach&&d<Math.hypot(o.x-n.x,o.z-n.z);};const blocked=!floorCanStand(p,n.floor,n.profile==='cat'?.18:.28)||floorRooms(n.floor).some(r=>doors[r.id]?.closed&&doorRects(r.id).some(d=>inside(p,d,.3)))||this.states.some(o=>o!==n&&!o.away&&o.floor===n.floor&&closer(o,.6))||players.some(o=>o.floor===n.floor&&!o.inElevator&&closer(o,.65));if(blocked){n.animation='idle';t.blocked+=dt;if(t.blocked>2){t.path=[];t.wait=this.time+1000+this.random()*2000;}continue;}t.blocked=0;n.rotation=Math.atan2(q.x-n.x,q.z-n.z);Object.assign(n,p,{animation:'walk'});if(distance<.12)t.path.shift();if(!t.path.length){n.animation=n.profile==='custodian'?'sweep':n.profile==='cat'?(this.random()<.5?'sleep':'sit'):n.profile==='ambient'?(['phone','read','coffee','look'] as const)[Math.floor(this.random()*4)]:'look';t.wait=this.time+3000+this.random()*22000;}continue;}
 if(this.time<t.wait||planningBudget<=0)continue;
 const b=floorConfig(n.floor).bounds;for(let i=0;i<2&&planningBudget>0;i++){planningBudget--;const interest=Math.floor(this.random()*5);const destination=n.profile==='cat'?(interest===0?IT_CAT_SPOTS.towerApproach:interest===1?IT_CAT_SPOTS.food:interest===2?IT_CAT_SPOTS.water:{x:CAT_ROOM.x-CAT_ROOM.w/2+1+this.random()*(CAT_ROOM.w-2),z:CAT_ROOM.z-CAT_ROOM.d/2+1+this.random()*(CAT_ROOM.d-2)}):roam(n,b,this.random(),this.random());if(this.states.some(o=>o!==n&&o.floor===n.floor&&(Math.hypot(o.x-destination.x,o.z-destination.z)<1||((this.tasks.get(o.id)?.goal)&&Math.hypot(this.tasks.get(o.id)!.goal!.x-destination.x,this.tasks.get(o.id)!.goal!.z-destination.z)<1))))continue;const path=pathfind(n,destination,n.floor,doors,n.profile==='cat',n.profile);if(path.length){t.path=path;t.goal=destination;t.activity=n.profile==='cat'&&interest===0?'tower':undefined;break;}}t.wait=this.time+2000;
 }this.separate(dt,doors);}
 private seatTaken(id:string,n:NpcState,players:Player[]){return players.some(p=>p.seat===id)||this.states.some(o=>o!==n&&!o.away&&o.seat===id);}
 /** Close enough to sit: at the seat, or right beside one inside solid furniture (an armchair or sofa). */
 private canReach(n:NpcState,seat:Vec){const d=Math.hypot(n.x-seat.x,n.z-seat.z);return d<.4||d<1.2&&!floorCanStand(seat,n.floor,.28);}
 private sit(n:NpcState,id:string,animation:NpcState['animation']){const s=floorSeats(n.floor).find(s=>s.id===id)!;Object.assign(n,{seat:id,x:s.x,z:s.z,y:s.y,rotation:s.rotation,animation});}
 /** Get up and step clear of the chair (a sofa or armchair seat is inside solid furniture). */
 private standUp(n:NpcState){if(!n.seat)return;Object.assign(n,{seat:undefined,y:0,animation:'idle'});if(floorCanStand(n,n.floor,.28))return;
  for(const r of[.5,.8,1.1,1.5])for(let i=0;i<12;i++){const a=i*Math.PI/6,p={x:n.x+Math.sin(a)*r,z:n.z+Math.cos(a)*r};if(floorCanStand(p,n.floor,.28)&&floorRoomAt(p,n.floor)===floorRoomAt(n,n.floor)){n.x=p.x;n.z=p.z;return;}}}
 /**
  * Walk toward a point: A* to the nearest walkable grid cell, then the last step straight to the point itself (seats sit
  * close to desks, off the 1 m grid). Returns false when no route was found.
  */
 private planned=false;
 /**
  * Still making headway on the current route? Someone may have sat down across it since it was planned; after 6 s
  * without getting closer, drop it so a fresh route (which steers round seated people) is planned.
  */
 private progressing(n:NpcState,t:{path:Vec[];best?:number;bestAt?:number}){const end=t.path.at(-1);if(!end)return false;const d=Math.hypot(end.x-n.x,end.z-n.z);
  if(t.best===undefined||d<t.best-.3){t.best=d;t.bestAt=this.time;return true;}if(this.time-(t.bestAt??this.time)>6000){t.path=[];t.best=undefined;return false;}return true;}
 private routeTo(n:NpcState,t:{path:Vec[];goal?:Vec;best?:number},target:Vec,doors:Doors,profile:string,players:Player[]=[]){this.planned=true;t.best=undefined;
  const avoid=[...this.states.filter(o=>o!==n&&!o.away&&o.floor===n.floor&&o.seat),...players.filter(p=>p.floor===n.floor&&p.seat)].map(o=>({x:o.x,z:o.z}));
  for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const cell={x:Math.round(target.x)+dx,z:Math.round(target.z)+dz};if(!floorCanStand(cell,n.floor,.3))continue;
   const path=Math.hypot(n.x-cell.x,n.z-cell.z)<.7?[]:pathfind(n,cell,n.floor,doors,false,profile,avoid);if(path.length||Math.hypot(n.x-cell.x,n.z-cell.z)<.7){t.path=[...path,...(floorCanStand(target,n.floor,.28)?[{x:target.x,z:target.z}]:[])];t.goal=target;return true;}}
  return false;}
 /** Seated work: mostly typing, now and then reading, a call or a look around; a coffee and a chat on breaks. */
 private pose(n:NpcState,t:{pose?:number},work:boolean){if(this.time<(t.pose??0))return;t.pose=this.time+15000+this.random()*35000;const r=this.random();
  n.animation=work?(r<.6?'type':r<.8?'read':r<.9?'phone':'look'):(r<.6?'coffee':'chat');}
 /**
  * Office staff keep office hours (see staff.ts): at their desk while working, in the pantry for the morning break and
  * lunch, out on the veranda for the afternoon break, and off the floor before and after their shift. They arrive and
  * leave by the lift. With nobody on the floor to see them they simply are where the schedule says. Returns false while
  * they are walking somewhere (the shared path code moves them).
  */
 private office(n:NpcState,t:NonNullable<ReturnType<NpcSystem['tasks']['get']>>,doors:Doors,players:Player[],observed:boolean,minutes:number,mayPlan:boolean){
  const info=staffInfo(n.name),phase=officePhase(minutes,info.offset??0),landing=floorConfig(n.floor).spawn;
  if(phase==='off'){if(n.away)return true;this.standUp(n);
   if(!observed||Math.hypot(n.x-landing.x,n.z-landing.z)<1.6){Object.assign(n,landing,{away:true,animation:'idle'});t.path=[];return true;}
   if(t.path.length&&this.progressing(n,t))return false;if(mayPlan&&this.routeTo(n,t,landing,doors,'navigation',players))return false;return true;}
  const staff=Object.keys(STAFF).filter(k=>STAFF[k].desk),index=staff.indexOf(n.name);
  const seats=(room:string)=>floorSeats(n.floor).filter(s=>s.room===room).sort((a,b)=>a.id.localeCompare(b.id));
  const target=phase==='work'?info.desk!:phase==='lunch'||minutes<12*60?seats('hr-pantry')[(index*5)%seats('hr-pantry').length]?.id:seats('hr-veranda')[(index*3)%seats('hr-veranda').length]?.id;
  if(!target)return true;
  // Coming in: step out of the lift one at a time, once the doorway is clear.
  if(n.away){if(observed&&this.states.some(o=>o!==n&&!o.away&&o.floor===n.floor&&Math.hypot(o.x-landing.x,o.z-landing.z)<1.4))return true;n.away=false;this.standUp(n);Object.assign(n,landing);t.path=[];}
  if(n.seat===target){this.pose(n,t,phase==='work');return true;}
  if(n.seat)this.standUp(n);
  const seat=floorSeats(n.floor).find(s=>s.id===target)!;
  if(!observed&&!this.seatTaken(target,n,players)){this.sit(n,target,phase==='work'?'type':'coffee');t.path=[];return true;}
  if(this.canReach(n,seat)){if(this.seatTaken(target,n,players)){n.animation='look';return true;}this.sit(n,target,phase==='work'?'type':'coffee');t.path=[];return true;}
  if(t.path.length&&t.target===target&&this.progressing(n,t))return false;
  if(!mayPlan||this.time<t.wait)return true;t.target=target;if(this.routeTo(n,t,seat,doors,'navigation',players))return false;t.wait=this.time+3000;return true;}
 /**
  * Floor rotation for staff based on floor 2: a spell in their own room (the security room or the custodians' room), then
  * a round of another floor, then back. Guards patrol IT and Social Media; custodians clean those and Administration & HR.
  * They only change floors when nobody would see them vanish or appear.
  */
 private rotate(n:NpcState,t:NonNullable<ReturnType<NpcSystem['tasks']['get']>>,players:Player[]){
  const rounds:FloorId[]=n.profile==='guard'?['1','3']:['1','3','2'],home=t.mode==='home';
  const next:FloorId=home?rounds[(t.rounds=(t.rounds??0)+1)%rounds.length]:'2',landing=floorConfig(next).spawn;
  const seen=players.some(p=>p.floor===n.floor&&!p.inElevator&&Math.hypot(p.x-n.x,p.z-n.z)<14)||(next!==n.floor&&players.some(p=>p.floor===next&&Math.hypot(p.x-landing.x,p.z-landing.z)<14));
  if(seen){t.schedule=this.time+20000;return;}
  this.standUp(n);if(next!==n.floor){n.floor=next;Object.assign(n,landing,{animation:'idle',bubble:''});}
  t.mode=home?'round':'home';t.path=[];t.target=undefined;t.wait=this.time+2000;t.schedule=this.time+(home?180000+this.random()*240000:150000+this.random()*150000);}
 private baseSpots=new Map<string,Vec[]>();
 /** Standing places in a base room, in front of its equipment: the guards' coffee station, the custodians' shelves and bins. */
 private spotsIn(room:string){let list=this.baseSpots.get(room);if(list)return list;list=[];const r=floorRooms('2').find(r=>r.id===room)!;
  for(const f of floorFurniture('2').filter(f=>f.room===room&&['coffeeStation','storageBins','cleaningShelf','janitorCart'].includes(f.kind)))
   for(const reach of[.9,1.2,1.5])for(let i=0;i<8;i++){const a=i*Math.PI/4,p={x:f.x+Math.sin(a)*(f.w/2+reach),z:f.z+Math.cos(a)*(f.d/2+reach)};if(Math.abs(p.x-r.x)<r.w/2-.4&&Math.abs(p.z-r.z)<r.d/2-.4&&floorCanStand(p,'2')&&!list.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.9)){list.push(p);i=8;}}
  this.baseSpots.set(room,list);return list;}
 /**
  * A spell in the base room: guards watch the CCTV from the monitoring desks (or take a coffee at the station when both
  * desks are taken); custodians rest in the armchair or sort supplies at the shelves and bins.
  */
 private atBase(n:NpcState,t:NonNullable<ReturnType<NpcSystem['tasks']['get']>>,doors:Doors,players:Player[],observed:boolean,room:string,mayPlan:boolean){
  const crew=this.states.filter(o=>staffInfo(o.name).base===room),index=crew.indexOf(n),seats=floorSeats('2').filter(s=>s.room===room&&(room==='hr-security'?s.kind==='desk':true)).map(s=>s.id);
  const seat=[...seats.slice(index%Math.max(1,seats.length)),...seats].find(id=>id===n.seat||!this.seatTaken(id,n,players));
  if(seat&&n.seat===seat){if(this.time>=(t.pose??0)){t.pose=this.time+20000+this.random()*30000;n.animation=room==='hr-security'?(this.random()<.7?'look':'type'):(this.random()<.6?'sit':'phone');}return true;}
  const spots=this.spotsIn(room),stand=spots[index%Math.max(1,spots.length)];
  if(seat){const s=floorSeats('2').find(x=>x.id===seat)!;
   if(!observed||this.canReach(n,s)){this.sit(n,seat,room==='hr-security'?'look':'sit');t.path=[];return true;}
   if(t.path.length&&t.target===seat&&this.progressing(n,t))return false;if(!mayPlan||this.time<t.wait)return true;t.target=seat;if(this.routeTo(n,t,s,doors,n.profile,players))return false;t.wait=this.time+3000;return true;}
  if(!stand)return false;
  if(!observed||Math.hypot(n.x-stand.x,n.z-stand.z)<.4){Object.assign(n,stand);n.animation=room==='hr-security'?'coffee':this.time%20000<10000?'look':'sweep';t.path=[];return true;}
  if(t.path.length&&t.target==='stand'&&this.progressing(n,t))return false;if(!mayPlan||this.time<t.wait)return true;t.target='stand';if(this.routeTo(n,t,stand,doors,n.profile,players))return false;t.wait=this.time+3000;return true;}
 private chats=new Map<string,number>();
 /** Someone talks to this person: they turn to face them (unless seated) and say their next line for a few seconds. */
 talk(n:NpcState,listener:Vec){const k=this.chats.get(n.id)??0;this.chats.set(n.id,k+1);n.bubble=staffLine(n.name,n.profile,k,this.clock());n.bubbleUntil=this.time+4500;
  if(!n.seat&&!['receptionist','bartender'].includes(n.profile))n.rotation=Math.atan2(listener.x-n.x,listener.z-n.z);}
 /** Fixed-post staff, seated guests, the playing musician and a cat up its tower hold their spot; everyone else yields. */
 private anchored(n:NpcState){return n.profile==='receptionist'||n.profile==='bartender'||n.profile==='lobby-security'||Boolean(n.seat)||n.animation==='play'||(n.profile==='cat'&&(n.y>0||this.tasks.get(n.id)?.activity==='tower'));}
 private nudge(n:NpcState,dx:number,dz:number,doors:Doors){
  const landing=floorConfig(n.floor).landing,room=floorRoomAt(n,n.floor),radius=n.profile==='cat'?.18:.28;
  const ok=(p:Vec)=>{const next=floorRoomAt(p,n.floor);return floorCanStand(p,n.floor,radius)&&(n.profile==='cat'?next==='it-manager':next===room||npcAllowedRoom(next,n.profile))&&!floorRooms(n.floor).some(r=>doors[r.id]?.closed&&doorRects(r.id).some(d=>inside(p,d,.3)))&&Math.hypot(p.x-landing.x,p.z-landing.z)>1.2;};
  for(const [x,z] of [[dx,dz],[dx,0],[0,dz]]){const p={x:n.x+x,z:n.z+z};if((x||z)&&ok(p)){n.x=p.x;n.z=p.z;return;}}
 }
 /**
  * Repel like magnets: when two NPCs come within personal space they ease apart (with a slight
  * sidestep so people passing in a corridor slide by), so no two ever stand in the same spot.
  */
 private separate(dt:number,doors:Doors){const speed=1.6*Math.min(.1,Math.max(0,dt));if(!speed)return;
  for(let i=0;i<this.states.length;i++)for(let j=i+1;j<this.states.length;j++){const a=this.states[i],b=this.states[j];if(a.floor!==b.floor||a.away||b.away)continue;
   const reach=personalSpace(a)+personalSpace(b);let dx=a.x-b.x,dz=a.z-b.z;const distance=Math.hypot(dx,dz);if(distance>=reach)continue;
   const fixedA=this.anchored(a),fixedB=this.anchored(b);if(fixedA&&fixedB)continue;
   // Exactly on top of each other: split along a fixed per-pair direction so the result is deterministic.
   if(distance<1e-4){const angle=(a.variant*2.399+b.variant*.7)%(Math.PI*2);dx=Math.cos(angle);dz=Math.sin(angle);}
   const length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length,push=Math.min(reach-distance,speed),px=(ux-uz*.5)*push,pz=(uz+ux*.5)*push,share=fixedA||fixedB?1:.5;
   if(!fixedA)this.nudge(a,px*share,pz*share,doors);if(!fixedB)this.nudge(b,-px*share,-pz*share,doors);
  }}
}
