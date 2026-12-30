import {publicServices} from './service-config';
import { COMPANIES, companyFrom, isCompanyId, type Company } from '../shared/companies';
import { applyPatch, type Patch } from '../shared/sync';
import type { Own } from '../shared/movement';
import { emptySnapshot, PROTOCOL_VERSION } from '../shared/world';
import { createClient, type Session } from '@supabase/supabase-js';
import { Client, type Room } from 'colyseus.js';
import { type Snapshot, type ChatMessage, type Player, type Vec, type WorkLink, type EntryRequest, voiceZone } from '../shared/world';
const supabaseUrl=import.meta.env.VITE_SUPABASE_URL||publicServices.supabaseUrl;
const supabaseKey=import.meta.env.VITE_SUPABASE_ANON_KEY||publicServices.supabaseKey;
export const configured = Boolean(supabaseUrl&&supabaseKey&&(import.meta.env.VITE_SERVER_URL||publicServices.serverUrl));
export const auth = configured ? createClient(supabaseUrl,supabaseKey) : null;
export const serverUrl = String(import.meta.env.VITE_SERVER_URL||publicServices.serverUrl).replace(/\/$/,'');
/**
 * Wakes the office server (a free instance sleeps when idle). Never through its health address: ad blockers stop that one
 * (EasyPrivacy has a rule for onrender.com, seen on 2026-12-30), and then nobody with a blocker could get in.
 */
const wake=()=>fetch(`${serverUrl}/companies`,{signal:AbortSignal.timeout(90000)});
/** As soon as the page opens, before anyone presses Join. */
export function warmUp(){if(!configured)return;void wake().catch(()=>{});}
/** The companies with an office here. The ones written into the website are always there, also while the server is still waking up. */
export async function loadCompanies(also?: string): Promise<Company[]> {
  if (!serverUrl) return [...COMPANIES];
  try {
    const r = await fetch(`${serverUrl}/companies${also ? `?also=${encodeURIComponent(also)}` : ''}`, { signal: AbortSignal.timeout(90000) }), list = r.ok ? (await r.json()).companies : [];
    return [...COMPANIES, ...(Array.isArray(list) ? list : []).filter(c => isCompanyId(c?.id) && typeof c.name === 'string' && !COMPANIES.some(k => k.id === c.id)).map(companyFrom)];
  } catch { return [...COMPANIES]; }
}
export async function api(path: string, body?: unknown) {
  const session = (await auth?.auth.getSession())?.data.session;
  if (!session) throw new Error('Please sign in before entering the team office.');
  const response = await fetch(`${serverUrl}/api${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(35000) });
  const data = await response.json().catch(() => ({ error: 'The office is starting. Please try again shortly.' }));
  if (!response.ok) throw Object.assign(new Error(data.error || 'The office could not complete that action.'),{status:response.status});
  return data;
}
type Handlers = { snapshot: (s: Snapshot, id: string, you?: Own, fresh?: boolean) => void; chat: (m: ChatMessage) => void; notice: (s: string) => void; removed: (s: string) => void; disconnected: () => void; voiceZone: () => void; requests:(r:EntryRequest[])=>void; muted: (s: string) => void; /** The task board changed; the text is for me, or empty. */ tasks: (text: string) => void };
/** Colyseus: the room is gone (4212) or no seat is being held (4214). */
const SEAT_GONE = new Set([4212, 4214]);
export class OfficeConnection {
  room?: Room;
  intentional = false;
  unsubscribe?: () => void;
  private client?: Client;
  private latest: Snapshot = emptySnapshot();
  /** When the server was last heard from: after a phone has been asleep this is long ago. */
  private heard = 0;
  async connect(session: Session, company: string, handlers: Handlers) {
    // Wake a free instance before starting the authenticated matchmaking request. Whether this website still fits the
    // server is checked there when joining. If only this call is stopped on the way, the next one decides.
    const awake=await wake().catch(e=>{if(e instanceof TypeError)return null;throw e;});if(awake&&awake.status>=500)throw new Error('The office is still starting. Please try again in a moment.');
    const reservation=await fetch(`${serverUrl}/api/session`,{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({company})});const {roomId,error}=await reservation.json();if(!reservation.ok)throw new Error(error||'Could not join the office.');
    this.client = new Client(serverUrl.replace(/^http/, 'ws'));
    this.attach(await this.client.joinById(roomId, { token: session.access_token, protocol: PROTOCOL_VERSION }), handlers);
    this.send('sync');
    const subscription = auth?.auth.onAuthStateChange((_event, s) => { if (s && this.room) this.send('auth:refresh', { token: s.access_token }); }).data.subscription;
    // Closing the tab is leaving on purpose: say so, so the character goes at once (a dropped connection is held for a bit).
    const closing = () => { this.intentional = true; void this.room?.leave(true); };
    addEventListener('pagehide', closing);
    this.unsubscribe = () => { subscription?.unsubscribe(); removeEventListener('pagehide', closing); };
  }
  private attach(room: Room, handlers: Handlers) {
    this.room = room; this.heard = Date.now();
    room.onMessage('snapshot', ({you,...s}: Snapshot & {you?:Own}) => { if(s.protocol!==PROTOCOL_VERSION){handlers.removed('Your office version changed. Reload this page.');return;} this.latest=s; handlers.snapshot(s,room.sessionId,you,true); });
    room.onMessage('patch', (p: Patch) => { this.heard=Date.now(); this.latest=applyPatch(this.latest,p); handlers.snapshot(this.latest,room.sessionId,p.you); });
    room.onMessage('heartbeat', () => { this.heard=Date.now(); });
    room.onMessage('door:requests',handlers.requests);room.onMessage('chat', handlers.chat); room.onMessage('notice', handlers.notice);
    room.onMessage('removed', (text: string) => { this.intentional = true; handlers.removed(text); });
    room.onMessage('tasks', (m: { text?: string }) => handlers.tasks(m.text || '')); room.onMessage('voice:zone', handlers.voiceZone); room.onMessage('voice:muted', handlers.muted);
    room.onLeave(code => { if (this.room === room && !this.intentional) void this.reconnect(room, code, handlers); });
    room.onError((_code, message) => handlers.notice(message || 'The connection needs attention.'));
  }
  /** A dropped connection (Wi-Fi blip, phone switching networks): slip back in to the same place within ~20 seconds. */
  private async reconnect(room: Room, code: number, handlers: Handlers) {
    if (code === 4001 || !this.client || !room.reconnectionToken) { handlers.disconnected(); return; }
    handlers.notice('Connection lost. Reconnecting…');
    const started = Date.now(), silent = started - this.heard;
    for (let attempt = 0; Date.now() - started < 18000 && !this.intentional; attempt++) {
      await new Promise(r => setTimeout(r, Math.min(500 * 2 ** attempt, 3000)));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) continue;
      try { const back = await this.client.reconnect(room.reconnectionToken); if (this.intentional) { void back.leave(); return; } this.attach(back, handlers); handlers.notice('Reconnected.'); return; }
      // Refused right after a blip only means the server has not noticed the drop yet; refused after a long silence means the seat is gone.
      catch (e) { if (SEAT_GONE.has(Number((e as { code?: number }).code)) && silent > 25000) break; }
    }
    if (!this.intentional) handlers.disconnected();
  }
  /** False while a dropped connection is being restored: walking would only lead to being put back. */
  get open() { return Boolean(this.room?.connection.isOpen); }
  send(type: string, data: unknown = {}) { if (this.room?.connection.isOpen) this.room.send(type, data); }
  /** Leaving a connection that is already dead never gets an answer, so it is not waited for (rejoining would hang on it). */
  /** Reloading into a newer version: go without saying goodbye, so the office keeps our place (OfficeRoom.remember). */
  stepOut() { this.intentional = true; this.unsubscribe?.(); void this.room?.leave(false); }
  async disconnect() { this.intentional = true; this.unsubscribe?.(); const room = this.room; this.room = undefined; if (room?.connection.isOpen) await Promise.race([room.leave().catch(() => 0), new Promise(r => setTimeout(r, 2500))]); }
}
export {type VoiceState} from './voice-session';
import {OfficeVoice as VoiceSession} from './voice-session';
export class OfficeVoice extends VoiceSession {
 constructor(changed:ConstructorParameters<typeof VoiceSession>[0],send:ConstructorParameters<typeof VoiceSession>[1]) { super(changed,send,api); }
}
