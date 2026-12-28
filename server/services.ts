import {cleanFloors,type FloorId} from '../shared/building.js';
import {accessOf,cleanStructure,isLeader,newStructure,officeRole,type Access,type Member,type Permission,type Structure} from '../shared/company.js';
import {HOME_COMPANY} from '../shared/companies.js';
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { cleanAvatar, DEFAULT_AVATAR, type Player, type Role, type WorkLink } from '../shared/world.js';
const env = process.env;
export const supabase = env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
export const livekit = env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET ? new RoomServiceClient(env.LIVEKIT_URL, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET) : null;
export let voiceReady = !livekit;
export async function initializeVoice() {
  if (!livekit) return;
  voiceReady = false;
  // Expire any previously issued but unused join token before cleaning up sessions
  // left by a crashed/sleeping server. No new voice credentials are issued until done.
  await new Promise(r => setTimeout(r, 20000));
  const rooms = await livekit.listRooms();
  for (const room of rooms.filter(r => r.name.startsWith('ooooffice-'))) {
    for (const participant of await livekit.listParticipants(room.name)) await livekit.removeParticipant(room.name, participant.identity);
  }
  voiceReady = true;
}
export type Identity = { approved?:boolean;floors?:FloorId[];managedFloors?:FloorId[]; id: string; email: string; role: Role; name: string; department: string; avatar: typeof DEFAULT_AVATAR;
  /** Their company, and what they may do in it (shared/company.ts). */
  company?: string; title?: string; can?: Permission[]; access?: Access;
  /** The owner of Ooooffice itself, who adds companies (APP_OWNER_EMAIL on the server). */
  runsApp?: boolean };
export {HOME_COMPANY};
const appOwners = (env.APP_OWNER_EMAIL || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
/** Where a company's setting is kept. The first company's have no prefix, from before there could be others. */
export const configKey = (company: string, key: string) => company === HOME_COMPANY ? key : `${company}/${key}`;
/** Its voice channels. `~` is in no company's id and no zone, so two companies can never share one. */
export const voiceRoom = (company: string, zone: string) => `ooooffice-${company === HOME_COMPANY ? '' : company + '~'}${zone}`;
export type SavedCompany = { id: string; name: string; structure: Structure; version: number };
const companies = new Map<string, { at: number; value: SavedCompany }>();
export const rememberCompany = (value: SavedCompany) => { companies.set(value.id, { at: Date.now(), value }); };
/** How a company is organised. Kept for five minutes; the console puts its own changes in here at once. */
export async function companyOf(id: string): Promise<SavedCompany> {
  const known = companies.get(id);
  if (known && Date.now() - known.at < 300000) return known.value;
  if (!supabase) { const value = { id, name: id, structure: newStructure(), version: 1 }; rememberCompany(value); return value; }
  const { data, error } = await supabase.from('companies').select('id,name,structure,version').eq('id', id).maybeSingle();
  if (error || !data) { if (known) return known.value; throw new Error('Your company could not be loaded just now. Please try again.'); }
  const value = { id: data.id, name: data.name, structure: cleanStructure(data.structure), version: data.version }; rememberCompany(value); return value;
}
export const MEMBER_COLUMNS = 'email,company,role,company_role,company_wide,approved,department,floors,managed_floors,access_requested';
/** `role` is the old column with three levels. It stays in step, so an earlier version of the server still understands everyone; where the two disagree, somebody was changed by an earlier version and the old column is right. */
export function memberOf(row: Record<string, unknown>): Member {
  const level = row.role, stored = String(row.company_role || 'member');
  const role = level === 'owner' ? 'owner' : level === 'administrator' ? stored === 'smm' ? stored : 'smm' : stored === 'smm' || stored === 'owner' ? 'member' : stored;
  return { email: String(row.email), approved: row.approved === true, role, department: String(row.department || ''), floors: cleanFloors(row.floors), managedFloors: cleanFloors(row.managed_floors), wide: isLeader(role) && row.company_wide === true, requested: row.access_requested === true };
}
export const rowOf = (company: string, m: Member) => ({ email: m.email, company, role: m.role === 'owner' ? 'owner' : m.role === 'smm' ? 'administrator' : 'member', company_role: m.role, company_wide: m.wide, approved: m.approved, department: m.department, floors: m.floors, managed_floors: m.managedFloors, access_requested: m.requested === true });
/** What the office needs to know about someone, from how they are stored. */
export function officeAccess(company: string, structure: Structure, m: Member) {
  const access = accessOf(structure, m);
  return { company, access, role: officeRole(access), approved: access.approved, floors: access.floors, managedFloors: access.managedFloors, can: access.can, title: access.title, department: access.department || (access.approved ? 'Team' : 'Visitor') };
}
/** The names people chose in the office, or their Google names, by email address. */
let nameList: { at: number; names: Map<string, string> } | undefined;
export async function namesByEmail() {
  if (!supabase) return new Map<string, string>();
  if (nameList && Date.now() - nameList.at < 60000) return nameList.names;
  const [users, profiles] = await Promise.all([supabase.auth.admin.listUsers({ page: 1, perPage: 500 }), supabase.from('profiles').select('id,name')]);
  const chosen = new Map((profiles.data || []).map(p => [p.id as string, p.name as string]));
  const names = new Map((users.data?.users || []).map(u => [String(u.email || '').toLowerCase(), (chosen.get(u.id) || String(u.user_metadata?.full_name || '')).slice(0, 40)]));
  nameList = { at: Date.now(), names }; return names;
}
/** The local test server has no accounts: a test name decides who somebody is, until the console changes them. */
export const testMembers = new Map<string, Member>(), testCompanies = new Map<string, string>();
export function testMember(who: string): Member {
  const email = `${who}@example.invalid`, known = testMembers.get(email); if (known) return known;
  const id = who.replace(/^two-/, ''); testCompanies.set(email, id === who ? HOME_COMPANY : 'second-office');
  const role = /^(om|app)-/.test(id) ? 'owner' : /^smm-/.test(id) ? 'smm' : /^head-/.test(id) ? 'head' : /^floor-/.test(id) ? 'floor-manager' : 'member', department = role === 'smm' || role === 'head' ? 'Social Media / Marketing' : 'Test';
  const m: Member = { email, name: `Pilot ${id}`, approved: !/^new-/.test(id), role, department, floors: ['1', '2', '3', '4'], managedFloors: role === 'floor-manager' ? ['1'] : [], wide: role === 'smm' };
  testMembers.set(email, m); return m;
}
export const loadTesting = env.NODE_ENV === 'test' && env.ENABLE_LOAD_TEST === 'true' && Boolean(env.LOAD_TEST_KEY);
/** A definite no: the token is invalid or expired, or the account may not enter. Anything else may be a passing outage. */
export class AccessDenied extends Error {}
// Tokens that were just turned away are not checked with Supabase again for a minute.
const refused = new Map<string, number>();
const looksLikeToken = (t: string) => t.length < 4096 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(t);
function expired(token: string) { try { const exp = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp; return typeof exp === 'number' && exp * 1000 < Date.now() - 30000; } catch { return true; } }
export async function authenticate(token: string): Promise<Identity> {
  try { return await checkToken(token); }
  catch (e) { if (e instanceof AccessDenied && token) { if (refused.size > 5000) refused.clear(); refused.set(token, Date.now()); } throw e; }
}
async function testAccess(id: string) {
  const m = testMember(id), company = testCompanies.get(m.email) ?? HOME_COMPANY;
  return { ...officeAccess(company, (await companyOf(company)).structure, m), runsApp: id.startsWith('app-') };
}
async function checkToken(token: string): Promise<Identity> {
  if (loadTesting && token.startsWith(`${env.LOAD_TEST_KEY}:`)) {
    const id = token.slice(env.LOAD_TEST_KEY!.length + 1).replace(/[^a-z0-9-]/gi, '').slice(0, 40);
    if (!id) throw new Error('Invalid test identity');
    return { id: `test-${id}`, email: `${id}@example.invalid`, name: `Pilot ${id}`, avatar: DEFAULT_AVATAR, ...await testAccess(id) };
  }
  if (!supabase) throw new Error('Team sign-in is not configured. The local preview is available without connecting to the office.');
  if (!token) throw new AccessDenied('Please sign in.');
  if (!looksLikeToken(token) || expired(token)) throw new AccessDenied('Please sign in again.');
  if (Date.now() - (refused.get(token) || 0) < 60000) throw new AccessDenied('Please sign in again.');
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error) { if (error.status && error.status >= 400 && error.status < 500) throw new AccessDenied('Please sign in again.'); throw new Error('Sign-in could not be checked just now. Please try again.'); }
  if (!user?.email) throw new AccessDenied('Please sign in again.');
  const email = user.email.toLowerCase();
  if (!user.email_confirmed_at || !user.identities?.some(i => i.provider === 'google' && String(i.identity_data?.email || '').toLowerCase() === email && i.identity_data?.email_verified !== false)) throw new AccessDenied('Please use a verified Google account to enter this office.');
  let membership = await supabase.from('memberships').select(MEMBER_COLUMNS).eq('email', email).maybeSingle();
  // Bootstrap only the explicitly configured owner, whose email is verified by Google/Supabase (once, not on every check).
  if (env.OWNER_EMAIL && email === env.OWNER_EMAIL.toLowerCase() && !membership.error && (membership.data?.role !== 'owner' || !membership.data?.approved)) {
    const { error } = await supabase.from('memberships').upsert({ email, role: 'owner', approved: true }, { onConflict: 'email' });
    if (error) throw new Error('Office membership setup is incomplete.');
    membership = await supabase.from('memberships').select(MEMBER_COLUMNS).eq('email', email).maybeSingle();
  }
  if(membership.error)throw new Error('Building membership migration is required.');
  const row=membership.data as Record<string,unknown>|null,company=await companyOf(String(row?.company||HOME_COMPANY)),member=memberOf(row||{email});
  // Somebody new belongs nowhere yet: they are put at the door of the company they pick (server/companies.ts).
  const profile = await supabase.from('profiles').select('name,avatar').eq('id', user.id).maybeSingle();
  if (profile.error) throw new Error('Your profile could not be loaded. Please try again.');
  return { id: user.id, email, name: profile.data?.name || String(user.user_metadata.full_name || email.split('@')[0]).slice(0, 32), avatar: cleanAvatar(profile.data?.avatar), ...officeAccess(company.id, company.structure, member), ...row ? {} : { company: undefined }, runsApp: appOwners.includes(email) };
}
export async function saveProfile(userId: string, p: Player) {
  if (!supabase) { if (loadTesting) return; throw new Error('Profile storage is unavailable.'); }
  const { error } = await supabase.from('profiles').upsert({ id: userId, name: p.name, avatar: p.avatar });
  if (error) throw new Error('Appearance could not be saved. Please try again.');
}
export async function loadLinks(company: string): Promise<WorkLink[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('office_config').select('value').eq('key', configKey(company, 'links')).maybeSingle();
  if (error) throw new Error('Work links could not be loaded.');
  return validateLinks(data?.value ?? []);
}
export function validateLinks(value: unknown): WorkLink[] {
  if (!Array.isArray(value) || value.length > 12) throw new Error('Use up to 12 work links.');
  return value.map(v => {
    if (!v || typeof v.label !== 'string' || !v.label.trim() || typeof v.url !== 'string') throw new Error('Each link needs a title and HTTPS address.');
    const url = new URL(v.url); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Work links must use HTTPS.');
    return { label: v.label.trim().slice(0, 48), url: url.href.slice(0, 2048) };
  });
}
export async function voiceToken(p: Player, zone: string, company: string) {
  if (!livekit) throw new Error('Voice is not configured yet. Movement and text chat are available.');
  if (!voiceReady) throw new Error('Voice is preparing after an office restart. Please try again in a moment.');
  const token = new AccessToken(env.LIVEKIT_API_KEY!, env.LIVEKIT_API_SECRET!, { identity: p.id, name: p.name, ttl: '15s' });
  token.addGrant({ roomJoin: true, room: voiceRoom(company, zone), canPublish: true, canPublishSources: [TrackSource.MICROPHONE], canSubscribe: true, canPublishData: false });
  return { token: await token.toJwt(), url: env.LIVEKIT_URL!, zone };
}
export async function evictVoice(id: string, zone: string, company: string) {
  if (!livekit) return true;
  try { await livekit.removeParticipant(voiceRoom(company, zone), id); return true; }
  catch (error) {
    // Absent participants are already disconnected; other failures must not be treated as success.
    const e = error as { status?: number; code?: string; message?: string };
    if (e.status !== 404 && e.code !== 'not_found') throw new Error('Voice service did not confirm disconnection. Please try again.');
    return false;
  }
}
