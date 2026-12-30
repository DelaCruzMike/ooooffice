import {entrance} from '../shared/world.js';
import {canReceiveChat} from '../shared/chat.js';
import {FLOOR_IDS,floorConfig,floorRooms,type FloorId,allRooms,mayEnter,resolveVoice,floorRoomAt,roomFloor} from '../shared/building.js';
import {cleanRoomSettings} from '../shared/room-settings.js';
import { SnapshotDiffer, SerializeCache } from '../shared/sync.js';
import { matchMaker, Room, type Client } from '@colyseus/core';
import { OfficeEngine } from './engine.js';
import { PLAYER_ACTIONS, type Place } from '../shared/engine.js';
import { authenticate, supabase, loadTesting, evictVoice, loadLinks, saveProfile, configKey, HOME_COMPANY, AccessDenied, type Identity } from './services.js';
import { mayAssignTasks, mayUseTasks } from '../shared/tasks.js';
import type { Rename } from '../shared/company.js';
import { ROOMS, ACTIVITIES, voiceZone, cleanAvatar, PROTOCOL_VERSION, inside,doorRect,type Vec, type Player } from '../shared/world.js';
/** How long a dropped-out person's place is remembered (see lastPlaces). */
const LAST_PLACE_MS = 10 * 60_000;
/** The offices that are open right now, by company. Each company has its own: nobody sees, hears or reaches another one's. */
export const offices = new Map<string, OfficeRoom>();
const opening = new Map<string, Promise<OfficeRoom>>();
/** A company's office, opened when its first person comes in. Only the server opens offices, never a browser (guarded-server.ts). */
export function openOffice(company: string): Promise<OfficeRoom> {
  const open = offices.get(company); if (open) { open.expectSomebody(); return Promise.resolve(open); }
  let wait = opening.get(company);
  if (!wait) { wait = matchMaker.createRoom('office', { company }).then(() => { const made = offices.get(company); if (!made) throw new Error('The office is still starting. Please try again.'); return made; }).finally(() => opening.delete(company)); opening.set(company, wait); }
  return wait;
}
export class OfficeRoom extends Room {
  // Authenticate at HTTP matchmaking, before reserving any of the 50 seats.
  static async onAuth(token:string,options:{token?:string;protocol?:number},context:{headers?:{origin?:string}}){
    if(options.protocol!==PROTOCOL_VERSION)throw new Error('Your office version changed. Reload this page to reconnect.');
    const origin=context.headers?.origin,allowed=(process.env.FRONTEND_ORIGINS||'http://127.0.0.1:5173,http://localhost:5173').split(',').map(s=>s.trim());
    if(origin&&!allowed.includes(origin))throw new Error('This website is not an allowed office client.');
    const value=options.token||token||'';return {identity:await authenticate(value),token:value};
  }

  engine = new OfficeEngine();
  /** Whose office this is. */
  company = HOME_COMPANY;
  private emptySince = Date.now();
  metrics={ticks:0,totalMs:0,maxMs:0,patchBytes:0};
  identities = new Map<string, Identity>();
  tokens = new Map<string, string>();
  voiceSessions = new Map<string, string>();
  voiceTransitions = new Set<string>();
  voiceExpiry = new Map<string, number>();
  private nextVoiceAttempt = new Map<string, number>();
  private differs=new Map<string,SnapshotDiffer>();/** The place each browser was last told it is at. */private told=new Map<string,string>();
 private reconciling=false;doorTransaction=false;
  voiceRemoval = (id: string, zone: string) => evictVoice(id, zone, this.company);
  identityResolver = authenticate;
  authCheck = false;
  private joining = new Map<string, Promise<void>>();
  private counts = new Map<string, { at: number; count: number }>();
  private saving = new Set<string>();
  private lastSave = new Map<string, number>();
  private lastSync = new Map<string, number>();
  private permit(id: string) {
    const now = Date.now(); let rate = this.counts.get(id);
    if (!rate || now - rate.at > 1000) { rate = { at: now, count: 0 }; this.counts.set(id, rate); }
    return ++rate.count <= 40;
  }
  sendSnapshot(c:Client){const s=this.engine.snapshotFor(c.sessionId),differ=new SnapshotDiffer();differ.diff(s);this.differs.set(c.sessionId,differ);const you=this.engine.own(c.sessionId);this.told.set(c.sessionId,String(you));c.send('snapshot',{...s,you});}
  async onCreate(options: { company?: string } = {}) {
    this.company = options.company ?? HOME_COMPANY;
    const prefix = configKey(this.company, 'room:');
    if(supabase){const {data,error}=await supabase.from('office_config').select('key,value').like('key',prefix+'%');if(error)throw new Error('Room access settings could not be loaded.');if(data)this.engine.roomSettings=Object.fromEntries(data.map(row=>[row.key.slice(prefix.length),row.value] as const).filter(([id])=>allRooms().some(r=>r.id===id)).map(([id,value])=>[id,cleanRoomSettings(id,value)]));}
    if(supabase){const {data}=await supabase.from('office_config').select('value').eq('key',configKey(this.company,'it:inventory')).maybeSingle();this.engine.inventory=typeof data?.value==='string'?data.value:'';}offices.set(this.company, this); this.maxClients = 50; this.autoDispose = false;
    loadLinks(this.company).then(links => this.engine.links = links).catch(() => console.warn('Office links unavailable; admin can retry.'));
    this.setSimulationInterval(dt => this.simulate(dt / 1000), 50);
    this.clock.setInterval(() => { void this.reconcileVoice();
      if (!this.clients.length) return;
      // One snapshot per audience (everyone on a floor sees the same thing), serialised once, then diffed per person.
      const snapshot=this.engine.snapshot(),views=new Map<string,ReturnType<OfficeEngine['snapshotFor']>>(),cache=new SerializeCache();
      for(const client of this.clients){let differ=this.differs.get(client.sessionId);if(!differ){differ=new SnapshotDiffer();this.differs.set(client.sessionId,differ);}const audience=this.engine.audience(client.sessionId);let view=views.get(audience);if(!view)views.set(audience,view=this.engine.snapshotFor(client.sessionId,snapshot));const you=this.engine.own(client.sessionId),place=String(you),moved=place!==this.told.get(client.sessionId);let patch=differ.diff(view,cache);if(moved){this.told.set(client.sessionId,place);patch={...patch??{updates:[],motion:[],removed:[]},you};}if(patch){if(loadTesting)this.metrics.patchBytes+=Buffer.byteLength(JSON.stringify(patch));client.send('patch',patch);}} }, 100);
    if(loadTesting){this.onMessage('test:building',(c,d)=>{const p=this.engine.players.get(c.sessionId);if(!p||!FLOOR_IDS.includes(d?.floor))return;const floor=d.floor as FloorId;Object.assign(p,{floor,floors:['1','2','3','4'],approved:true,inElevator:false,seat:null,bed:null,...(d.landing?floorConfig(floor).landing:floorConfig(floor).spawn)});const r=floorRooms(floor).find(r=>r.id===d.room);if(r){const e=entrance(r);Object.assign(p,{x:e.x,z:e.z+(r.side==='south'?-1.2:1.2)});}p.room=floorRoomAt(p,floor);});this.onMessage('test:metrics',c=>c.send('test:metrics',{...this.metrics,memory:process.memoryUsage(),cpu:process.cpuUsage(),at:Date.now(),players:this.engine.players.size}));
      // Put a test pilot at an exact spot (stress test only).
      this.onMessage('test:at',(c,d)=>{const p=this.engine.players.get(c.sessionId);if(!p||!FLOOR_IDS.includes(d?.floor)||!Number.isFinite(d?.x)||!Number.isFinite(d?.z))return;const floor=d.floor as FloorId;Object.assign(p,{floor,floors:['1','2','3','4'],approved:true,inElevator:false,seat:null,bed:null,x:d.x,z:d.z,vy:0,grounded:true});p.room=floorRoomAt(p,floor);});}
    if(loadTesting)this.onMessage('test:place',(c,d)=>{const p=this.engine.players.get(c.sessionId);const at=(id:string)=>({...ACTIVITIES.find(a=>a.id===id)!.position,room:'lounge'}),door=entrance(ROOMS.find(r=>r.id==='social')!),spots=[at('pool-commons'),at('pool-commons'),at('bowling-commons'),at('bowling-commons'),{x:door.x,z:door.z-1.2,room:'social'},{x:door.x,z:door.z+1.2,room:'3:hallway'}];if(p&&Number.isInteger(d?.slot)&&spots[d.slot])Object.assign(p,spots[d.slot],{y:0,grounded:true});});
    // A full snapshot is the most expensive thing to send: one every 2 seconds at most (the app asks once, on joining).
    this.onMessage('sync', c => { const now=Date.now(); if(this.permit(c.sessionId)&&now-(this.lastSync.get(c.sessionId)||0)>=2000){ this.lastSync.set(c.sessionId,now); this.sendSnapshot(c); } });
    // Re-check everyone's sign-in and access once a minute (changes made in the admin console apply at once anyway).
    this.clock.setInterval(() => { void this.revalidate(); this.closeWhenEmpty(); }, 60000);
    this.clock.setInterval(()=>{for(const c of this.clients)c.send('door:requests',this.engine.requestsFor(c.sessionId));},500);
    this.onMessage('input', (c, d) => this.permit(c.sessionId) && this.engine.input(c.sessionId, d));
    for (const type of PLAYER_ACTIONS) this.onMessage(type, (c, d) => {
      if (!this.permit(c.sessionId)) return;
      const player=this.engine.players.get(c.sessionId);if(player&&(type==='elevator:enter'||type==='elevator:exit')&&!this.transition(player,{...player,inElevator:type==='elevator:enter'}))return;
      const before=structuredClone(this.engine.doors);const message = this.engine.action(c.sessionId, type, d);this.coordinateDoors(before);
      if (message) for (const recipient of this.clients) {
        const p = this.engine.players.get(recipient.sessionId);
        if (p && canReceiveChat(p,message)) recipient.send('chat', message);
      }
    });
    this.onMessage('auth:refresh', async (c, d) => {
      try { const i = await this.identityResolver(String(d?.token || '')); if (this.engine.players.get(c.sessionId)?.userId !== i.id) throw new AccessDenied('Identity changed.'); this.tokens.set(c.sessionId, String(d.token)); }
      // A passing outage keeps the current token; the next check tries again.
      catch (e) { if (e instanceof AccessDenied) await this.removeSession(c.sessionId, 'Please sign in again.'); }
    });
    this.onMessage('voice:state', (c, d) => { const p = this.engine.players.get(c.sessionId); if (p) p.mic = this.voiceSessions.has(p.id) && !p.forcedMute && d?.microphone === true; });
    this.onMessage('avatar', async (c, d) => {
      const p = this.engine.players.get(c.sessionId); if (!p || this.saving.has(p.id) || Date.now() - (this.lastSave.get(p.id) || 0) < 1500) return;
      this.saving.add(p.id); this.lastSave.set(p.id, Date.now());
      const next = { ...p, avatar: cleanAvatar(d?.avatar) };
      try { await saveProfile(p.userId, next); p.avatar = next.avatar; c.send('notice', 'Your look is saved.'); }
      catch (error) { c.send('notice', (error as Error).message); }
      finally { this.saving.delete(p.id); }
    });
  }
  async onAuth(c: Client, options: { token?: string; protocol?: number }, request: { headers?: { origin?: string } }) {
    if(options.protocol !== PROTOCOL_VERSION) throw new Error('Your office version changed. Reload this page to reconnect.');
    const origin = request.headers?.origin;
    const allowed = (process.env.FRONTEND_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173').split(',').map(s => s.trim());
    if (origin && !allowed.includes(origin)) throw new Error('This website is not an allowed office client.');
    const identity = await this.identityResolver(options.token || '');
    return { identity, token: options.token || '' };
  }
  async onJoin(c: Client, _options: unknown, auth: { identity: Identity; token: string }) {
    const userId = auth.identity.id;
    const previous = this.joining.get(userId) || Promise.resolve();
    let release!: () => void; const current = new Promise<void>(r => release = r); this.joining.set(userId, current);
    await previous;
    try {
      for (const p of this.engine.players.values()) if (p.userId === userId) { this.remember(p.id); await this.removeSession(p.id, 'Your office was opened on another device.'); }
      const i = await this.identityResolver(auth.token);
      if (i.company !== this.company) throw new AccessDenied('This is another company’s office.');
      const player=this.engine.add(c.sessionId,i.id,i.name,i.avatar,i.role,i.department);Object.assign(player,this.accessFields(i));if(!loadTesting)this.engine.lobby(player);
      const last=this.lastPlaces.get(userId);this.lastPlaces.delete(userId);if(last&&Date.now()-last.at<LAST_PLACE_MS)this.engine.comeBack(player,last.place);
      this.identities.set(c.sessionId, i); this.tokens.set(c.sessionId, auth.token);
      this.sendSnapshot(c);
    } finally { release(); if (this.joining.get(userId) === current) this.joining.delete(userId); }
  }
  onDispose(){if(offices.get(this.company)===this)offices.delete(this.company);this.engine.dispose();}
  /** Somebody is on their way in: do not close just now. */
  expectSomebody() { this.emptySince = Date.now(); }
  /** An office nobody has been in for ten minutes closes, so it costs nothing. The first company's always stays open. */
  closeWhenEmpty() {
    if (this.clients.length || this.reconnecting.size) { this.emptySince = Date.now(); return; }
    if (this.company === HOME_COMPANY || Date.now() - this.emptySince < LAST_PLACE_MS) return;
    offices.delete(this.company); void this.disconnect();
  }
  /**
   * Where people were when they dropped out without leaving (a phone locked or switched to another app for longer than
   * the seat is held). Joining again within ten minutes puts them back there instead of in the lobby. Memory only.
   */
  private lastPlaces = new Map<string, { place: Place; at: number }>();
  private remember(id: string) {
    const userId = this.engine.players.get(id)?.userId, place = this.engine.placeOf(id); if (!userId || !place) return;
    for (const [k, v] of this.lastPlaces) if (Date.now() - v.at >= LAST_PLACE_MS) this.lastPlaces.delete(k);
    this.lastPlaces.set(userId, { place, at: Date.now() });
  }
  /** People whose connection dropped: their place is kept for a short while so the app can reconnect. */
  private reconnecting = new Map<string, { reject: () => void }>();
  reconnectSeconds = 20;
  async onLeave(c: Client, consented?: boolean) {
    // A dropped connection (not leaving, not removed): hold their character and voice for a few seconds.
    if (!consented && this.engine.players.has(c.sessionId) && this.reconnectSeconds > 0) {
      try {
        const pending = this.allowReconnection(c, this.reconnectSeconds);
        this.reconnecting.set(c.sessionId, { reject: () => pending.reject(new Error('removed')) });
        const back = await pending;
        this.reconnecting.delete(c.sessionId);
        if (this.engine.players.has(back.sessionId)) { this.differs.delete(back.sessionId); this.sendSnapshot(back); return; }
        back.leave(4001);
      } catch { this.reconnecting.delete(c.sessionId); }
    }
    if (!consented) this.remember(c.sessionId);
    const zone = this.voiceSessions.get(c.sessionId);
    this.differs.delete(c.sessionId);this.told.delete(c.sessionId);const before=structuredClone(this.engine.doors);this.engine.remove(c.sessionId);this.coordinateDoors(before); this.identities.delete(c.sessionId); this.tokens.delete(c.sessionId); this.counts.delete(c.sessionId); this.lastSave.delete(c.sessionId); this.lastSync.delete(c.sessionId); this.nextVoiceAttempt.delete(c.sessionId);
    if (zone) {
      try { await this.stopVoice(c.sessionId); }
      catch { /* Retry stale voice cleanup, without logging identities or tokens. */ this.clock.setTimeout(() => void this.cleanupVoice(c.sessionId), 3000); }
    }
  }
  async stopVoice(id: string) {
    const zone = this.voiceSessions.get(id); if (!zone) return;
    const removed = await this.voiceRemoval(id, zone);
    // An unused token cannot be revoked as a connected participant. Keep the character
    // in the old zone until that short-lived token has expired (including clock skew).
    if (!removed) await new Promise(r => setTimeout(r, Math.max(0, (this.voiceExpiry.get(id) || 0) - Date.now())));
    this.voiceSessions.delete(id); this.voiceExpiry.delete(id);
    const p = this.engine.players.get(id); if (p) { p.voice = false; p.mic = false; }
  }
  async cleanupVoice(id: string) { const zone = this.voiceSessions.get(id); if (!zone) return; try { await this.stopVoice(id); } catch { this.clock.setTimeout(() => void this.cleanupVoice(id), 3000); } }
  /** Everyone in the office right now, by their account. */
  whoIsHere() { return new Map([...this.identities].flatMap(([id, i]) => { const p = this.engine.players.get(id); return p ? [[i.email, p.status] as const] : []; })); }
  /** Something on the task board changed: the boards it is on fetch it again, and whoever it concerns gets a line. */
  tasksChanged(boards: Set<string>, tell: { to: string; text: string }[]) {
    for (const [id, i] of this.identities) {
      if (!mayUseTasks(i) || !(mayAssignTasks(i) || boards.has(i.email))) continue;
      this.clients.find(c => c.sessionId === id)?.send('tasks', { text: tell.find(m => m.to === i.email)?.text || '' });
    }
  }
  async removeSession(id: string, message: string) {
    this.reconnecting.get(id)?.reject(); this.reconnecting.delete(id);
    const c = this.clients.find(c => c.sessionId === id);
    const before=structuredClone(this.engine.doors);this.engine.remove(id);this.coordinateDoors(before); this.identities.delete(id); this.tokens.delete(id); this.counts.delete(id); this.lastSave.delete(id); this.lastSync.delete(id); this.differs.delete(id); this.told.delete(id);
    if (c) { c.send('removed', message); c.leave(4001); }
    try { await this.stopVoice(id); }
    catch (error) { this.clock.setTimeout(() => void this.cleanupVoice(id), 3000); throw error; }
  }
  transition(p: Player, next: Vec & Partial<Player>) {
    const current = this.voiceSessions.get(p.id);
    const nextZone = resolveVoice({...p,inElevator:(next as Partial<Player>).inElevator??p.inElevator,room:floorRoomAt(next,p.floor)},this.engine.doors,this.engine.roomSettings);
    if (this.voiceTransitions.has(p.id)) return nextZone === resolveVoice(p,this.engine.doors,this.engine.roomSettings);
    if (!current || current === nextZone) return true;
    if (Date.now() < (this.nextVoiceAttempt.get(p.id) || 0)) return false;
    this.voiceTransitions.add(p.id);
    this.stopVoice(p.id).then(() => {
      this.voiceSessions.delete(p.id); p.voice = false; p.mic = false;
      this.clients.find(c => c.sessionId === p.id)?.send('voice:zone', nextZone);
    }).catch((e: Error) => { this.nextVoiceAttempt.set(p.id, Date.now() + 3000); this.clients.find(c => c.sessionId === p.id)?.send('notice', e.message); }).finally(() => this.voiceTransitions.delete(p.id));
    return false;
  }
  simulate(dt:number){if(this.company!==HOME_COMPANY&&!this.engine.players.size)return;const started=performance.now();const before=structuredClone(this.engine.doors);this.engine.tick(dt,(p,next)=>this.transition(p,next));this.coordinateDoors(before);if(loadTesting){const elapsed=performance.now()-started;this.metrics.ticks++;this.metrics.totalMs+=elapsed;this.metrics.maxMs=Math.max(this.metrics.maxMs,elapsed);}}
  coordinateDoors(before:typeof this.engine.doors){const next=structuredClone(this.engine.doors);const changed=Object.keys(next).filter(id=>next[id].closed!==before[id].closed);if(!changed.length)return;this.engine.doors=before;if(this.doorTransaction)return;this.doorTransaction=true;for(const id of changed)this.engine.doors[id].pending=true;const floors=new Set(changed.map(roomFloor));const affected=[...this.engine.players.values()].filter(p=>floors.has(p.floor));for(const p of affected){this.voiceTransitions.add(p.id);this.clients.find(c=>c.sessionId===p.id)?.send('voice:zone','changing');}
    const affectedIds=new Set([...affected.map(p=>p.id),...[...this.voiceSessions].filter(([,zone])=>[...floors].some(f=>zone.startsWith(f+':'))).map(([id])=>id)]);void Promise.all([...affectedIds].map(id=>this.stopVoice(id))).then(()=>{for(const id of changed){if(next[id].closed&&[...this.engine.players.values()].some(p=>p.floor===roomFloor(id)&&inside(p,doorRect(id),.4)))continue;this.engine.doors[id]={...next[id],version:(before[id].version||0)+1,pending:false};}}).catch(()=>{for(const p of affected)this.clients.find(c=>c.sessionId===p.id)?.send('notice','Door audio transition could not finish. Please retry.');}).finally(()=>{for(const p of affected)this.voiceTransitions.delete(p.id);for(const id of changed)this.engine.doors[id].pending=false;this.doorTransaction=false;});
  }
  async reconcileVoice(){if(this.reconciling)return;this.reconciling=true;try{await Promise.allSettled([...this.voiceSessions].map(async([id,zone])=>{const p=this.engine.players.get(id);if(!p||this.voiceTransitions.has(id))return;const next=resolveVoice(p,this.engine.doors,this.engine.roomSettings);if(next===zone)return;this.voiceTransitions.add(id);this.clients.find(c=>c.sessionId===id)?.send('voice:zone',next);try{await this.stopVoice(id);}finally{this.voiceTransitions.delete(id);}}));}finally{this.reconciling=false;}}
  private accessFields(i: Identity) { return { role: i.role, department: i.department, title: i.title ?? '', can: i.can, approved: i.approved ?? true, floors: i.floors ?? ['3' as FloorId], managedFloors: i.managedFloors ?? [] }; }
  /** Somebody's role, department or floors are different now: at once, wherever they are. */
  private async applyAccess(id: string, i: Identity) {
    const p = this.engine.players.get(id), known = this.identities.get(id); if (!p || !known) return;
    if (i.company !== this.company) return this.removeSession(id, 'You are with another company now. Please come in again.');
    const { role, department, title, can, approved, floors, managedFloors, company, access } = i;
    Object.assign(known, { role, department, title, can, approved, floors, managedFloors, company, access }); Object.assign(p, this.accessFields(i));
    if (!mayEnter(p, p.floor)) { await this.stopVoice(id); this.engine.lobby(p); }
  }
  /** A department or role got another name: rooms kept for it follow (the database has done the same). */
  renameRooms(renames: readonly Rename[]) { for (const s of Object.values(this.engine.roomSettings)) { const to = renames.find(r => r.from === s.department)?.to; if (to) s.department = to; } }
  /** After a change in the admin console. Whoever could not be moved out of a closed floor is asked to come in again. */
  async refreshAccess(who: (i: Identity) => boolean = () => true) {
    await Promise.all([...this.identities].filter(([, i]) => who(i)).map(async ([id]) => {
      const token = this.tokens.get(id); if (!token) return;
      try { await this.applyAccess(id, await this.identityResolver(token)); }
      catch { await this.removeSession(id, 'Your access has changed. Please come in again.').catch(() => {}); }
    }));
  }
  async revalidate() {
    if (this.authCheck) return; this.authCheck = true;
    try {
      await Promise.allSettled([...this.tokens].map(async ([id, token]) => {
        try {
          await this.applyAccess(id, await this.identityResolver(token));
        } catch (e) { if (e instanceof AccessDenied) await this.removeSession(id, 'Your session expired or office access changed. Please sign in again.'); /* else: Supabase is unreachable for a moment; keep everyone in and check again next time. */ }
      }));
    } finally { this.authCheck = false; }
  }
}
