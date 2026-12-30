import {mayEnter,mayManageFloor,roomFloor,resolveVoice,inventoryUrl} from '../shared/building.js';
import {cleanRoomSettings} from '../shared/room-settings.js';
import 'dotenv/config';
import http from 'node:http';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { OfficeRoom, offices, openOffice } from './OfficeRoom.js';
import { changeCompanies, companyBook, enterCompany, lobbyList, seedTestCompany } from './companies.js';
import { may, NotAllowed, opensPanel, outlineOf, type Permission } from '../shared/company.js';
import { canModerate, companyStore, companyView, savePerson, saveStructure } from './company.js';
import { authenticate, companyOf, supabase, livekit, voiceToken, validateLinks, loadTesting, initializeVoice, voiceReady, configKey, HOME_COMPANY, AccessDenied, type Identity } from './services.js';
import { OfficeServer } from './guarded-server.js';
import { allow, clientAddress } from './limits.js';
import { asking, taskStoreOf } from './tasks.js';
import { bringTasks } from '../shared/task-import.js';
import { scheduleView, updateSchedule } from '../shared/schedule-board.js';
import { taskBoard, taskDesk, taskEvents, taskHistory, updateDesk, updateTasks } from '../shared/task-board.js';
import { accountStore, deleteAccount } from './account.js';
import { voiceZone, PROTOCOL_VERSION } from '../shared/world.js';
const app = express(); app.disable('x-powered-by');
const origins = (process.env.FRONTEND_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173').split(',').map(s => s.trim());
app.use(cors({ origin: origins, methods: ['GET', 'POST'], allowedHeaders: ['Authorization', 'Content-Type'] }));
// Only a whole company (departments, roles) and tasks from elsewhere can be larger than a few lines.
const small = express.json({ limit: '16kb' }), large = express.json({ limit: '200kb' });
app.use((req, res, next) => (['/api/admin/company', '/api/tasks/import'].includes(req.path) ? large : small)(req, res, next));
// Too many calls from one address: wait a moment (protects the server and the sign-in service).
// Generous, because a whole team may share one office network and address.
app.use('/api', (req, res, next) => { if (loadTesting || allow('api:' + clientAddress(req.headers, req.socket.remoteAddress), 300)) next(); else res.status(429).json({ error: 'Too many requests. Please wait a moment.' }); });
app.get('/health', (_req, res) => res.json({ ok: true, protocol: PROTOCOL_VERSION, accounts: Boolean(supabase), voice: Boolean(livekit), voiceReady, loadTesting }));
// The companies in the lobby's list, for anyone (`also`: one that is still being set up, for whoever has its link).
app.get('/companies', (req, res, next) => {
  if (!loadTesting && !allow('list:' + clientAddress(req.headers, req.socket.remoteAddress), 60)) { res.status(429).json({ error: 'Too many requests. Please wait a moment.' }); return; }
  if (!companyBook) { res.json({ companies: [] }); return; }
  lobbyList(companyBook, req.query.also).then(companies => res.json({ companies })).catch(next);
});
type AuthRequest = Request & { identity?: Identity };
/** The office of whoever is asking. Nothing below ever looks into another company's. */
const officeOf = (req: AuthRequest) => offices.get(req.identity!.company ?? '');
/** Their company, for what is kept per company. */
const companyId = (req: AuthRequest) => { const id = req.identity!.company; if (!id) throw new AccessDenied('Choose your company first.'); return id; };
app.use('/api', async (req: AuthRequest, res, next) => {
  try { req.identity = await authenticate(req.headers.authorization?.replace(/^Bearer /, '') || ''); next(); }
  catch (e) { res.status(e instanceof AccessDenied ? 401 : 503).json({ error: (e as Error).message }); }
});
const wrap = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req, res)).catch(next); };
app.post('/api/session', wrap(async (req, res) => {
  if (!companyBook) throw new Error('Account storage is not configured.');
  const i = await enterCompany(companyBook, req.identity!, req.body?.company), office = await openOffice(i.company!);
  // Free the existing seat before reserving a replacement, including when the office has 50 members.
  for (const o of offices.values()) for (const p of o.engine.players.values()) if (p.userId === i.id) await o.removeSession(p.id, 'Your office was opened on another device.');
  res.json({ roomId: office.roomId, identity: i });
}));
const voiceBusy = new Set<string>();
app.post('/api/voice', wrap(async (req, res) => {
  const id = String(req.body.sessionId || '');
  const office = officeOf(req), p = office?.engine.players.get(id);
  if (!office || !p || p.userId !== req.identity!.id) { res.status(403).json({ error: 'Join the office before connecting voice.' }); return; }
  if (office.doorTransaction || voiceBusy.has(id) || office.voiceTransitions.has(id)) { res.status(409).json({ error: 'Your conversation is changing. Please try again.' }); return; }
  voiceBusy.add(id); office.voiceTransitions.add(id);
  try {
    await office.stopVoice(id);
    if (!office.engine.players.has(id)) throw new Error('Your office session ended.');
    if (req.body.disconnect) { p.voice = false; p.mic = false; res.json({ ok: true }); return; }
    if(office.engine.roomSettings[p.room]?.voice==='muted')throw new Error('Voice is disabled in this room.');
    if(!p.inElevator&&!mayEnter(p,p.floor))throw new Error('Floor access required.');const zone=resolveVoice(p,office.engine.doors,office.engine.roomSettings);
    if(req.body.zone&&req.body.zone!==zone){res.status(409).json({error:'Your conversation is changing. Please try again.'});return;}
    const result = await voiceToken(p, zone, office.company);
    if (!office.engine.players.has(id)||(!p.inElevator&&!mayEnter(p,p.floor))) throw new Error('Your office session ended.');
    if(office.doorTransaction||zone!==resolveVoice(p,office.engine.doors,office.engine.roomSettings)){res.status(409).json({error:'Your conversation is changing. Please try again.'});return;}
    office.voiceSessions.set(id, zone); office.voiceExpiry.set(id, Date.now() + 20000);
    p.voice = true; p.mic = Boolean(req.body.microphone); p.forcedMute = false;
    res.json(result);
  } finally { voiceBusy.delete(id); office.voiceTransitions.delete(id); }
}));
const accessIdentity=(i:Identity)=>({role:i.role,approved:i.approved??true,floors:i.floors??['3' as const],managedFloors:i.managedFloors??[],can:i.can});
app.post('/api/access-request',wrap(async(req,res)=>{if(!supabase)throw new Error('Account storage unavailable.');const {error}=await supabase.from('memberships').update({access_requested:true}).eq('email',req.identity!.email);if(error)throw new Error('Could not request access.');res.json({ok:true});}));
app.get('/api/inventory',wrap(async(req,res)=>{if(!mayEnter(accessIdentity(req.identity!),'1'))throw new Error('IT access required.');res.json({url:officeOf(req)?.engine.inventory??''});}));
app.post('/api/inventory',wrap(async(req,res)=>{if(!mayManageFloor(accessIdentity(req.identity!),'1'))throw new Error('IT manager access required.');if(!supabase)throw new Error('Storage unavailable.');const url=inventoryUrl(req.body.url);const {error}=await supabase.from('office_config').upsert({key:configKey(companyId(req),'it:inventory'),value:url});if(error)throw new Error('Inventory link could not be saved.');const office=officeOf(req);if(office)office.engine.inventory=url;res.json({url});}));
app.post('/api/rooms',wrap(async(req,res)=>{const id=String(req.body.room);if(!mayManageFloor(accessIdentity(req.identity!),roomFloor(id)))throw new Error('Floor manager access required.');if(!supabase)throw new Error('Storage unavailable.');const settings=cleanRoomSettings(id,req.body.settings);const {error}=await supabase.from('office_config').upsert({key:configKey(companyId(req),'room:'+id),value:settings});if(error)throw new Error('Room settings could not be saved.');const office=officeOf(req);if(office){office.engine.roomSettings[id]=settings;await office.reconcileVoice();}res.json({ok:true});}));
// The task board. Who may see and do what is decided in shared/tasks.ts, for the signed-in person only.
const taskStore = (req: AuthRequest) => { const s = taskStoreOf(companyId(req)); if (!s) throw new Error('Tasks are not set up yet.'); return s; };
const whoAsks = (req: AuthRequest) => asking(taskStore(req), req.identity!);
/** Recurring tasks appear when a shift starts: whoever gets one, and whoever is above them, sees that too. */
const boardOf = async (req: AuthRequest) => taskBoard(taskStore(req), await whoAsks(req), made => officeOf(req)?.tasksChanged(new Set(made.map(t => t.owner)), []));
app.get('/api/tasks', wrap(async (req, res) => { res.json(await boardOf(req)); }));
app.post('/api/tasks', wrap(async (req, res) => {
  const { boards, tell } = await updateTasks(taskStore(req), await whoAsks(req), req.body || {});
  officeOf(req)?.tasksChanged(boards, tell);
  res.json(await boardOf(req));
}));
// The shifts and recurring tasks of a department; with an action, it is changed first.
app.post('/api/tasks/desk', wrap(async (req, res) => {
  const who = await whoAsks(req);
  if (req.body?.action !== undefined) { const { boards, tell } = await updateDesk(taskStore(req), who, req.body); officeOf(req)?.tasksChanged(boards, tell); }
  res.json(await taskDesk(taskStore(req), who, { department: req.body?.department }));
}));
// Who is expected when, and who is in; with an action, a schedule is changed first.
app.post('/api/schedule', wrap(async (req, res) => {
  const who = await whoAsks(req), store = taskStore(req), office = officeOf(req);
  if (req.body?.action !== undefined) { const { boards, tell } = await updateSchedule(store, who, req.body); office?.tasksChanged(boards, tell); }
  res.json(await scheduleView(store, who, office?.whoIsHere() ?? new Map()));
}));
// An owner brings in the tasks their team had somewhere else, one part of the file at a time.
app.post('/api/tasks/import', wrap(async (req, res) => { const { boards, ...brought } = await bringTasks(taskStore(req), await whoAsks(req), req.body || {}); if (boards.size) officeOf(req)?.tasksChanged(boards, []); res.json(brought); }));
app.post('/api/tasks/history', wrap(async (req, res) => { res.json(await taskHistory(taskStore(req), await whoAsks(req), req.body || {})); }));
app.post('/api/tasks/events', wrap(async (req, res) => { res.json(await taskEvents(taskStore(req), await whoAsks(req), req.body?.id)); }));
// The word in the body makes sure nothing but the "delete my account" button can ever do this.
app.post('/api/account/delete', wrap(async (req, res) => {
  if (!accountStore) throw new Error('Account storage is not configured.');
  if (req.body?.confirm !== 'delete my account') throw new Error('Please confirm that you want to delete your account.');
  const me = req.identity!;
  await deleteAccount(accountStore, me, async () => {
    for (const o of offices.values()) for (const p of o.engine.players.values()) if (p.userId === me.id) await o.removeSession(p.id, 'Your account is being deleted.').catch(() => {});
  });
  res.json({ ok: true });
}));
/** The departments of your company and their roles, by name, and what you are in it. */
app.get('/api/company', wrap(async (req, res) => { const i = req.identity!; if (!i.approved || !i.company) throw new AccessDenied('Your company has not let you in yet.'); const c = await companyOf(i.company); res.json({ name: c.name, departments: outlineOf(c.structure), me: { title: i.title, department: i.department } }); }));
// The admin console. shared/company.ts decides who may do what; every route below checks its own permission.
app.use('/api/admin', (req: AuthRequest, res, next) => { if (req.identity!.access && opensPanel(req.identity!.access)) next(); else res.status(403).json({ error: 'Administrator access required.' }); });
const needs = (req: AuthRequest, permission: Permission) => { if (!may(req.identity!, permission)) throw new NotAllowed('Your role does not include this.'); };
const company = () => { if (!companyStore) throw new Error('Account storage is not configured.'); return companyStore; };
app.get('/api/admin/company', wrap(async (req, res) => { res.json(await companyView(company(), req.identity!)); }));
app.post('/api/admin/company', wrap(async (req, res) => {
  const renames = await saveStructure(company(), req.identity!, req.body || {}), office = officeOf(req);
  office?.renameRooms(renames); await office?.refreshAccess();
  res.json(await companyView(company(), req.identity!));
}));
app.post('/api/admin/people', wrap(async (req, res) => {
  const { email } = await savePerson(company(), req.identity!, req.body || {});
  // Also where they were waiting, if that was at another company's door.
  await Promise.all([...offices.values()].map(o => o.refreshAccess(i => i.email === email)));
  res.json(await companyView(company(), req.identity!));
}));
app.post('/api/admin/participant', wrap(async (req, res) => {
  const id = String(req.body.id || ''), office = officeOf(req), target = office?.engine.players.get(id);
  if (!office || !target) throw new Error('That teammate has already left.');
  const them = office.identities.get(id);
  if (!them || !await canModerate(req.identity!, them, target.floor)) throw new NotAllowed('You cannot mute or remove this person.');
  if (req.body.action === 'remove') await office.removeSession(id, 'An administrator removed you from this office session.');
  else if (req.body.action === 'mute') {
    await office.stopVoice(id); target.forcedMute = true; target.voice = false; target.mic = false;
    office.clients.find(c => c.sessionId === id)?.send('voice:muted', 'An administrator muted your microphone. You can enable it again yourself.');
  } else throw new Error('Choose remove or mute.');
  res.json({ ok: true });
}));
app.post('/api/admin/links', wrap(async (req, res) => {
  needs(req, 'links');
  if (!supabase) throw new Error('Office storage is not configured.');
  const links = validateLinks(req.body.links);
  const { error } = await supabase.from('office_config').upsert({ key: configKey(companyId(req), 'links'), value: links });
  if (error) throw new Error('Work links could not be saved.'); const office = officeOf(req); if (office) office.engine.links = links; res.json({ ok: true });
}));
// The companies in the building, for the owner of the app alone (checked again in changeCompanies).
app.post('/api/admin/companies', wrap(async (req, res) => {
  if (!companyBook) throw new Error('Account storage is not configured.');
  const companies = await changeCompanies(companyBook, req.identity!, req.body || {});
  if (req.body?.action === 'owner') await Promise.all([...offices.values()].map(o => o.refreshAccess(i => i.email === String(req.body.owner).trim().toLowerCase())));
  res.json({ companies });
}));
// Our own errors carry a message meant for people; anything else (a malformed request, a bug) gets a plain one.
app.use((error: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => res.status(error instanceof AccessDenied || error instanceof NotAllowed ? 403 : 400).json({ error: error.type?.startsWith('entity.') || ['TypeError', 'ReferenceError', 'SyntaxError', 'RangeError'].includes(error.name) ? 'That request could not be read. Please try again.' : error.message || 'Please try again.' }));
const httpServer = http.createServer(app);
const gameServer = new OfficeServer({ transport: new WebSocketTransport({ server: httpServer, maxPayload: 16 * 1024 }) });
gameServer.define('office', OfficeRoom);
const port = Number(process.env.PORT || 2567);
await gameServer.listen(port, loadTesting ? '127.0.0.1' : process.env.HOST || '0.0.0.0');
await openOffice(HOME_COMPANY);
await seedTestCompany();
console.log(`Ooooffice multiplayer listening on port ${port}. Accounts: ${supabase ? 'configured' : 'not configured'}. Voice: ${livekit ? 'configured' : 'not configured'}.`);

if (livekit) { const prepare = () => initializeVoice().catch(() => { console.warn('Voice initialization unavailable; retrying without enabling admission.'); setTimeout(prepare, 15000); }); void prepare(); }
