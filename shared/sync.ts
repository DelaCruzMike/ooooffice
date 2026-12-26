import type { Snapshot,Player,ActivityGames } from './world.js';
import type { NpcState } from './npcs.js';
import type { Own } from './movement.js';
export type Motion=[string,number,number,number,number,number,boolean,boolean];
/** Staff position: id, x, z, rotation, height (all ×100). */
export type NpcMotion=[string,number,number,number,number];
/**
 * What changed since the last update. People and staff arrive as whole records when something about them changes and
 * as a short motion tuple when they only moved; games arrive one table/board/lane at a time.
 */
export type Patch={/** Your own place, for the browser that predicts it (movement.ts). */you?:Own;updates:Player[];motion:Motion[];removed:string[];npcs?:{updates:NpcState[];motion:NpcMotion[];removed:string[]};games?:Partial<{[K in keyof ActivityGames]:ActivityGames[K]}>;/** Games no longer in view, as kind/id. */gamesRemoved?:string[];office?:Partial<Omit<Snapshot,'players'|'npcs'|'games'>>};
const round=(v:number)=>Math.round(v*100);
const motion=(p:Player):Motion=>[p.id,round(p.x),round(p.z),round(p.rotation),round(p.y),round(p.vy),p.grounded,p.moving];
const npcMotion=(n:NpcState):NpcMotion=>[n.id,round(n.x),round(n.z),round(n.rotation),round(n.y)];
/**
 * Serialises each object once per broadcast. The server builds one snapshot per audience (everyone on the same floor
 * sees the same thing), so a shared cache turns fifty identical serialisations into one. Use a fresh cache for each
 * broadcast: it assumes nothing is changed while it is in use.
 */
export class SerializeCache{
 private json=new WeakMap<object,string>();private players=new WeakMap<Player,{metadata:string;motion:Motion;key:string}>();private npcs=new WeakMap<NpcState,{metadata:string;motion:NpcMotion;key:string}>();
 stringify(v:unknown){if(v===null||typeof v!=='object')return JSON.stringify(v);let s=this.json.get(v);if(s===undefined){s=JSON.stringify(v);this.json.set(v,s);}return s;}
 player(p:Player){let e=this.players.get(p);if(!e){const{x,z,y,vy,rotation,moving,grounded,...rest}=p,m=motion(p);e={metadata:JSON.stringify(rest),motion:m,key:m.join()};this.players.set(p,e);}return e;}
 npc(n:NpcState){let e=this.npcs.get(n);if(!e){const{x,z,y,rotation,...rest}=n,m=npcMotion(n);e={metadata:JSON.stringify(rest),motion:m,key:m.join()};this.npcs.set(n,e);}return e;}
}
type Seen={metadata:string;key:string};
/** Remembers what one client has been sent and works out what to send next. */
export class SnapshotDiffer{
 private previous=new Map<string,Seen>();private staff=new Map<string,Seen>();private games=new Map<string,string>();private office=new Map<string,string>();
 diff(s:Snapshot,cache=new SerializeCache()):Patch|null{
  const patch:Patch={updates:[],motion:[],removed:[]};
  const ids=new Set(s.players.map(p=>p.id));for(const id of this.previous.keys())if(!ids.has(id)){patch.removed.push(id);this.previous.delete(id);}
  for(const p of s.players){const e=cache.player(p),old=this.previous.get(p.id);if(!old||old.metadata!==e.metadata)patch.updates.push(p);else if(old.key!==e.key)patch.motion.push(e.motion);this.previous.set(p.id,{metadata:e.metadata,key:e.key});}
  const staff:NonNullable<Patch['npcs']>={updates:[],motion:[],removed:[]},npcIds=new Set(s.npcs.map(n=>n.id));
  for(const id of this.staff.keys())if(!npcIds.has(id)){staff.removed.push(id);this.staff.delete(id);}
  for(const n of s.npcs){const e=cache.npc(n),old=this.staff.get(n.id);if(!old||old.metadata!==e.metadata)staff.updates.push(n);else if(old.key!==e.key)staff.motion.push(e.motion);this.staff.set(n.id,{metadata:e.metadata,key:e.key});}
  if(staff.updates.length||staff.motion.length||staff.removed.length)patch.npcs=staff;
  const games:NonNullable<Patch['games']>={},inView=new Set<string>();
  for(const kind of Object.keys(s.games) as (keyof ActivityGames)[])for(const [id,g] of Object.entries(s.games[kind])){const key=kind+'/'+id,json=cache.stringify(g);inView.add(key);if(this.games.get(key)!==json){this.games.set(key,json);((games as Record<string,Record<string,unknown>>)[kind]??={})[id]=g;}}
  const gone=[...this.games.keys()].filter(key=>!inView.has(key));for(const key of gone)this.games.delete(key);
  if(Object.keys(games).length)patch.games=games;if(gone.length)patch.gamesRemoved=gone;
  const{players,npcs,games:_,...office}=s;const changes:Partial<Omit<Snapshot,'players'>>={};
  for(const key of Object.keys(office) as (keyof typeof office)[]){const serialized=cache.stringify(office[key]);if(this.office.get(key)!==serialized){Object.assign(changes,{[key]:office[key]});this.office.set(key,serialized);}}
  if(Object.keys(changes).length)patch.office=changes;
  return patch.updates.length||patch.motion.length||patch.removed.length||patch.npcs||patch.games||patch.gamesRemoved||patch.office?patch:null;}
}
export function applyPatch(s:Snapshot,patch:Patch):Snapshot{
 const players=new Map(s.players.filter(p=>!patch.removed.includes(p.id)).map(p=>[p.id,{...p}]));for(const p of patch.updates)players.set(p.id,{...p});
 for(const[id,x,z,rotation,y,vy,grounded,moving]of patch.motion){const p=players.get(id);if(p)Object.assign(p,{x:x/100,z:z/100,rotation:rotation/100,y:y/100,vy:vy/100,grounded,moving});}
 let npcs=s.npcs;
 if(patch.npcs){const staff=new Map(s.npcs.filter(n=>!patch.npcs!.removed.includes(n.id)).map(n=>[n.id,n]));for(const n of patch.npcs.updates)staff.set(n.id,{...n});for(const[id,x,z,rotation,y]of patch.npcs.motion){const n=staff.get(id);if(n)staff.set(id,{...n,x:x/100,z:z/100,rotation:rotation/100,y:y/100});}npcs=[...staff.values()];}
 let games=s.games;
 if(patch.games||patch.gamesRemoved){const next:Record<string,Record<string,unknown>>={};for(const kind of Object.keys(s.games))next[kind]={...(s.games as Record<string,Record<string,unknown>>)[kind]};
  for(const key of patch.gamesRemoved??[]){const [kind,id]=key.split('/');if(next[kind])delete next[kind][id];}
  for(const [kind,entries] of Object.entries(patch.games??{}))next[kind]={...next[kind],...entries};games=next as unknown as ActivityGames;}
 return {...s,...patch.office,npcs,games,players:[...players.values()]};
}
