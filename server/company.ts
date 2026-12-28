import { changePerson, changeStructure, mayModerate, NotAllowed, opensPanel, renamed, sees, type Access, type Member, type Rename, type Structure } from '../shared/company.js';
import type { FloorId } from '../shared/building.js';
import { HOME_COMPANY, companyOf, loadTesting, MEMBER_COLUMNS, memberOf, namesByEmail, rememberCompany, rowOf, supabase, testCompanies, testMembers, type Identity, type SavedCompany } from './services.js';
/** The people of a company and how it is organised. What is allowed is decided in shared/company.ts. */
export interface CompanyStore {
  people(company: string): Promise<Member[]>;
  /** Whoever has this address, and their company: an address belongs to one company. */
  person(email: string): Promise<{ company: string; member: Member } | null>;
  savePerson(company: string, m: Member): Promise<void>;
  /** The new version, or null when somebody else saved in between. */
  saveStructure(company: string, structure: Structure, version: number, renames: Rename[]): Promise<number | null>;
}
/** For tests and the local test server. */
export class MemoryCompany implements CompanyStore {
  constructor(private members = testMembers, private companies = testCompanies) {}
  private of(email: string) { return this.companies.get(email) ?? HOME_COMPANY; }
  async people(company: string) { return [...this.members.values()].filter(m => this.of(m.email) === company); }
  async person(email: string) { const member = this.members.get(email); return member ? { company: this.of(email), member } : null; }
  async savePerson(company: string, m: Member) { this.companies.set(m.email, company); this.members.set(m.email, { ...m, name: this.members.get(m.email)?.name }); }
  async saveStructure(company: string, _: Structure, version: number, renames: Rename[]) {
    if ((await companyOf(company)).version !== version) return null;
    for (const [email, m] of this.members) if (this.of(email) === company) this.members.set(email, renamed(m, renames));
    return version + 1;
  }
}
class SavedCompanies implements CompanyStore {
  constructor(private db: NonNullable<typeof supabase>) {}
  async people(company: string) {
    const [{ data, error }, names] = await Promise.all([this.db.from('memberships').select(MEMBER_COLUMNS).eq('company', company).order('email').limit(1000), namesByEmail()]);
    if (error) throw new Error('The people could not be loaded. Please try again.');
    return data.map(row => { const m = memberOf(row as unknown as Record<string, unknown>); return { ...m, name: names.get(m.email) || '' }; });
  }
  async person(email: string) {
    const { data, error } = await this.db.from('memberships').select(MEMBER_COLUMNS).eq('email', email).maybeSingle();
    if (error) throw new Error('This person could not be checked. Please try again.');
    const row = data as Record<string, unknown> | null; return row ? { company: String(row.company), member: memberOf(row) } : null;
  }
  async savePerson(company: string, m: Member) {
    const { error } = await this.db.from('memberships').upsert(rowOf(company, m), { onConflict: 'email' });
    if (error) throw new Error('The change could not be saved. Please try again.');
  }
  async saveStructure(company: string, structure: Structure, version: number, renames: Rename[]) {
    const { data, error } = await this.db.rpc('save_company', { company_id: company, new_structure: structure, expected: version, renames });
    if (error) throw new Error('The company could not be saved. Please try again.');
    return typeof data === 'number' ? data : null;
  }
}
export const companyStore: CompanyStore | null = supabase ? new SavedCompanies(supabase) : loadTesting ? new MemoryCompany() : null;
export type CompanyView = { company: { id: string; name: string }; structure: Structure; version: number; me: Access; people: Member[]; /** May add companies: the owner of the app. */ runsApp: boolean };
/** Someone's place in their company. `i.access` was worked out when they signed in, moments ago. */
async function seat(i: Identity): Promise<{ saved: SavedCompany; me: Access }> {
  if (!i.company || !i.access || !opensPanel(i.access)) throw new NotAllowed('Administrator access required.');
  return { saved: await companyOf(i.company), me: i.access };
}
/** The console: the company, and the people this administrator is responsible for. Nobody else's address leaves the server. */
export async function companyView(store: CompanyStore, i: Identity): Promise<CompanyView> {
  const { saved, me } = await seat(i), people = await store.people(saved.id);
  return { company: { id: saved.id, name: saved.name }, structure: saved.structure, version: saved.version, me, runsApp: i.runsApp === true, people: people.filter(m => sees(saved.structure, me, m)) };
}
export async function savePerson(store: CompanyStore, i: Identity, body: Record<string, unknown>): Promise<Member> {
  const { saved, me } = await seat(i), email = String(body.email || '').trim().toLowerCase(), known = await store.person(email);
  // Somebody who only waits at another company's door may be invited; whoever is in there, or ran it, may not.
  const elsewhere = known && known.company !== saved.id;
  if (elsewhere && (known.member.approved || known.member.role !== 'member')) throw new NotAllowed('This address belongs to another company.');
  const next = changePerson(saved.structure, me, elsewhere ? null : known?.member ?? null, body);
  await store.savePerson(saved.id, next); return next;
}
export async function saveStructure(store: CompanyStore, i: Identity, body: Record<string, unknown>): Promise<Rename[]> {
  const { saved, me } = await seat(i);
  if (body.version !== saved.version) throw new Error('Someone just changed the company. Have another look and try again.');
  const { structure, renames } = changeStructure(saved.structure, me, body.structure, await store.people(saved.id));
  const version = await store.saveStructure(saved.id, structure, saved.version, renames);
  if (version === null) throw new Error('Someone just changed the company. Have another look and try again.');
  rememberCompany({ ...saved, structure, version }); return renames;
}
/** May this administrator mute or remove that person, who is in the office on this floor? */
export async function canModerate(i: Identity, target: Identity, floor: FloorId) {
  const { saved, me } = await seat(i);
  return target.company === saved.id && mayModerate(saved.structure, me, { email: target.email, role: target.access?.role ?? 'member', department: target.department, floor });
}
