import {publicServices} from './service-config';
import { applyPatch, type Patch } from '../shared/sync';
import { emptySnapshot, PROTOCOL_VERSION } from '../shared/world';
import { createClient, type Session } from '@supabase/supabase-js';
import { Client, type Room } from 'colyseus.js';
import { type Snapshot, type ChatMessage, type Player, type Vec, type WorkLink, type EntryRequest, voiceZone } from '../shared/world';
const supabaseUrl=import.meta.env.VITE_SUPABASE_URL||publicServices.supabaseUrl;
const supabaseKey=import.meta.env.VITE_SUPABASE_ANON_KEY||publicServices.supabaseKey;
export const configured = Boolean(supabaseUrl&&supabaseKey&&(import.meta.env.VITE_SERVER_URL||publicServices.serverUrl));
export const auth = configured ? createClient(supabaseUrl,supabaseKey) : null;
export const serverUrl = String(import.meta.env.VITE_SERVER_URL||publicServices.serverUrl).replace(/\/$/,'');
/** Start waking the office server (a free instance sleeps when idle) as soon as the page opens, before anyone presses Join. */
export function warmUp(){if(!configured)return;void fetch(`${serverUrl}/health`,{signal:AbortSignal.timeout(90000)}).catch(()=>{});}
export async function api(path: string, body?: unknown) {
  const session = (await auth?.auth.getSession())?.data.session;
  if (!session) throw new Error('Please sign in before entering the team office.');
  const response = await fetch(`${serverUrl}/api${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(35000) });
  const data = await response.json().catch(() => ({ error: 'The office is starting. Please try again shortly.' }));
  if (!response.ok) throw Object.assign(new Error(data.error || 'The office could not complete that action.'),{status:response.status});
  return data;
}
export class OfficeConnection {
  room?: Room;
  intentional = false;
  unsubscribe?: () => void;
  async connect(session: Session, handlers: { snapshot: (s: Snapshot, id: string) => void; chat: (m: ChatMessage) => void; notice: (s: string) => void; removed: (s: string) => void; disconnected: () => void; voiceZone: () => void; requests:(r:EntryRequest[])=>void; muted: (s: string) => void }) {
    // Wake a free instance before starting the authenticated matchmaking request.
    await fetch(`${serverUrl}/health`, { signal: AbortSignal.timeout(90000) }).then(async r => { if (!r.ok) throw new Error('The office is still starting.');const health=await r.json();if(health.protocol&&health.protocol!==PROTOCOL_VERSION)throw new Error('The office is being updated. Reload this page in a moment.');if(!health.accounts&&!(import.meta.env.DEV&&health.loadTesting&&location.hostname==='127.0.0.1'))throw new Error('Team sign-in is temporarily unavailable. You can keep exploring the preview.'); });
    const reservation=await fetch(`${serverUrl}/api/session`,{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:'{}'});const {roomId,error}=await reservation.json();if(!reservation.ok)throw new Error(error||'Could not join the office.');
    this.room = await new Client(serverUrl.replace(/^http/, 'ws')).joinById(roomId, { token: session.access_token, protocol: PROTOCOL_VERSION });
    let latest: Snapshot = emptySnapshot();
    this.room.onMessage('snapshot', (s: Snapshot) => { if(s.protocol!==PROTOCOL_VERSION){handlers.removed('Your office version changed. Reload this page.');return;} latest=s; handlers.snapshot(s,this.room!.sessionId); });
    this.room.onMessage('patch', (p: Patch) => { latest=applyPatch(latest,p); handlers.snapshot(latest,this.room!.sessionId); });
    this.room.onMessage('heartbeat', () => {});
    this.room.onMessage('door:requests',handlers.requests);this.room.onMessage('chat', handlers.chat); this.room.onMessage('notice', handlers.notice);
    this.room.onMessage('removed', (text: string) => { this.intentional = true; handlers.removed(text); });
    this.room.onMessage('voice:zone', handlers.voiceZone); this.room.onMessage('voice:muted', handlers.muted);
    this.room.onLeave(() => { if (!this.intentional) handlers.disconnected(); });
    this.room.onError((_code, message) => handlers.notice(message || 'The connection needs attention.'));
    this.send('sync');
    const subscription = auth?.auth.onAuthStateChange((_event, s) => { if (s && this.room) this.send('auth:refresh', { token: s.access_token }); }).data.subscription;
    this.unsubscribe = () => subscription?.unsubscribe();
  }
  send(type: string, data: unknown = {}) { if (this.room?.connection.isOpen) this.room.send(type, data); }
  async disconnect() { this.intentional = true; this.unsubscribe?.(); await this.room?.leave(); this.room = undefined; }
}
export {type VoiceState} from './voice-session';
import {OfficeVoice as VoiceSession} from './voice-session';
export class OfficeVoice extends VoiceSession {
 constructor(changed:ConstructorParameters<typeof VoiceSession>[0],send:ConstructorParameters<typeof VoiceSession>[1]) { super(changed,send,api); }
}
