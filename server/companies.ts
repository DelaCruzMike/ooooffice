import { companyName, companySlug, COMPANIES, HOME_COMPANY, isCompanyId, type CompanyEntry } from '../shared/companies.js';
import { NotAllowed } from '../shared/company.js';
import { companyOf, loadTesting, supabase, testCompanies, testMember, testMembers, type Identity } from './services.js';
/** The companies in the building. Each one's people and settings: server/company.ts. */
export interface CompanyBook {
  list(): Promise<CompanyEntry[]>;
  known(): Promise<{ id: string; name: string; listed: boolean }[]>;
  /** A new company and its first owner, both or neither. False when the id is taken. */
  add(id: string, name: string, owner: string): Promise<boolean>;
  /** Makes this address an owner. False when it belongs to another company. */
  addOwner(id: string, owner: string): Promise<boolean>;
  setListed(id: string, listed: boolean): Promise<void>;
  /** Puts somebody new, or somebody still waiting elsewhere, at the door of this company. False when they belong to another one. */
  wait(email: string, id: string): Promise<boolean>;
}
/** For tests and the local test server. */
export class MemoryBook implements CompanyBook {
  constructor(public entries = [{ id: HOME_COMPANY, name: companyName(COMPANIES[0]), listed: true }], private members = testMembers, private companies = testCompanies) {}
  private of(email: string) { return this.companies.get(email) ?? HOME_COMPANY; }
  async known() { return this.entries.map(e => ({ ...e })); }
  async list() { return this.entries.map(e => { const own = [...this.members.values()].filter(m => m.approved && this.of(m.email) === e.id); return { ...e, people: own.length, owners: own.filter(m => m.role === 'owner').map(m => m.email) }; }); }
  async add(id: string, name: string, owner: string) {
    if (this.entries.some(e => e.id === id)) return false;
    if (!this.free(owner, id)) throw new Error('This address belongs to another company.');
    this.entries.push({ id, name, listed: false }); return this.addOwner(id, owner);
  }
  private free(email: string, id: string) { const m = this.members.get(email); return !m || !m.approved || this.of(email) === id; }
  async addOwner(id: string, owner: string) {
    if (!this.free(owner, id)) return false;
    this.companies.set(owner, id); this.members.set(owner, { email: owner, approved: true, role: 'owner', department: '', floors: ['1', '2', '3', '4'], managedFloors: [], wide: false }); return true;
  }
  async setListed(id: string, listed: boolean) { const e = this.entries.find(e => e.id === id); if (e) e.listed = listed; }
  async wait(email: string, id: string) {
    const m = this.members.get(email); if (m && (m.approved || m.role !== 'member')) return this.of(email) === id;
    this.companies.set(email, id); this.members.set(email, { email, name: m?.name, approved: false, role: 'member', department: '', floors: [], managedFloors: [], wide: false }); return true;
  }
}
class SavedBook implements CompanyBook {
  constructor(private db: NonNullable<typeof supabase>) {}
  async known() {
    const { data, error } = await this.db.from('companies').select('id,name,listed').order('created_at').order('id');
    if (error) throw new Error('The companies could not be loaded. Please try again.');
    return data as { id: string; name: string; listed: boolean }[];
  }
  async list() {
    const [companies, { data, error }] = await Promise.all([this.known(), this.db.from('memberships').select('email,company,role').eq('approved', true)]);
    if (error) throw new Error('The companies could not be loaded. Please try again.');
    return companies.map(c => { const own = data.filter(m => m.company === c.id); return { ...c, people: own.length, owners: own.filter(m => m.role === 'owner').map(m => String(m.email)) }; });
  }
  async add(id: string, name: string, owner: string) {
    const { error } = await this.db.rpc('add_company', { company_id: id, company_name: name, first_owner: owner });
    if (error?.code === '23505') return false;
    if (error) throw new Error(error.message.includes('another company') ? 'This address belongs to another company.' : 'The company could not be added. Please try again.');
    return true;
  }
  async addOwner(id: string, owner: string) {
    const { error } = await this.db.rpc('add_company_owner', { company_id: id, person: owner });
    if (error?.message.includes('another company')) return false;
    if (error) throw new Error('The owner could not be added. Please try again.');
    return true;
  }
  async setListed(id: string, listed: boolean) {
    const { error } = await this.db.from('companies').update({ listed }).eq('id', id);
    if (error) throw new Error('The change could not be saved. Please try again.');
  }
  async wait(email: string, id: string) {
    const failed = () => new Error('Your place could not be prepared just now. Please try again.');
    const added = await this.db.from('memberships').upsert({ email, company: id, role: 'member', approved: false }, { onConflict: 'email', ignoreDuplicates: true });
    if (added.error) throw failed();
    // Somebody who was waiting at another company's door and picks this one instead. Never someone who is in, or who ran a company.
    const moved = await this.db.from('memberships').update({ company: id, company_role: 'member', company_wide: false, access_requested: false, department: 'Team', floors: [], managed_floors: [] }).eq('email', email).eq('approved', false).eq('role', 'member').neq('company', id);
    if (moved.error) throw failed();
    const now = await this.db.from('memberships').select('company').eq('email', email).maybeSingle();
    if (now.error) throw failed();
    return now.data?.company === id;
  }
}
export const companyBook: CompanyBook | null = supabase ? new SavedBook(supabase) : loadTesting ? new MemoryBook() : null;

let shown: { at: number; list: { id: string; name: string; listed: boolean }[] } | undefined;
/** What anyone may see: the companies in the lobby's list, and one that is still being set up for whoever has its link. */
export async function lobbyList(book: CompanyBook, also?: unknown) {
  if (!shown || Date.now() - shown.at > 60000) shown = { at: Date.now(), list: await book.known() };
  return shown.list.filter(c => c.listed || c.id === also).map(({ id, name }) => ({ id, name }));
}
/** Going into a company. Only whoever it let in gets further than its door; a newcomer waits there. */
export async function enterCompany(book: CompanyBook, i: Identity, wanted: unknown): Promise<Identity> {
  if (!isCompanyId(wanted)) throw new Error('Choose your company first.');
  if (i.company === wanted) return i;
  const company = (await book.known()).find(c => c.id === wanted);
  if (!company) throw new NotAllowed('That company has no office here. Go back and choose your own.');
  if (i.approved || !(await book.wait(i.email, wanted))) throw new NotAllowed(`This account does not belong to ${company.name}. Choose your own company, or ask its administrator.`);
  return { ...i, company: wanted, approved: false };
}

const address = (v: unknown) => { const email = String(v || '').trim().toLowerCase(); if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.'); return email; };
/** The page "Companies", for the owner of the app alone. */
export async function changeCompanies(book: CompanyBook, i: Identity, body: Record<string, unknown>): Promise<CompanyEntry[]> {
  if (!i.runsApp) throw new NotAllowed('Only the owner of Ooooffice can do this.');
  if (body.action === 'add') {
    const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), id = companySlug(name), owner = address(body.owner);
    if (!id) throw new Error('Give the company a name.');
    if (!(await book.add(id, name, owner))) throw new Error(`There already is a company called ${name}.`);
  } else if (body.action === 'owner' || body.action === 'list') {
    const id = String(body.id); if (!(await book.known()).some(c => c.id === id)) throw new Error('That company is no longer there.');
    // The first company looks after its own owners.
    if (id === HOME_COMPANY) throw new NotAllowed('This is your own company: use Members.');
    if (body.action === 'list') await book.setListed(id, body.listed === true);
    else if (!(await book.addOwner(id, address(body.owner)))) throw new Error('This address belongs to another company.');
  } else if (body.action !== undefined) throw new Error('That is not possible here.');
  shown = undefined; return book.list();
}
/** On the local test server: `two-ann` works for a second, made-up company. */
export async function seedTestCompany() { if (!loadTesting || !(companyBook instanceof MemoryBook)) return; companyBook.entries.push({ id: 'second-office', name: 'Second Office (test)', listed: true }); testMember('two-om-boss'); await companyOf('second-office'); }
