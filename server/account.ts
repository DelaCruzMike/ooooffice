import { randomUUID } from 'node:crypto';
import { loadTesting, supabase, type Identity } from './services.js';
export interface AccountStore {
  /** Approved owners of a company, by email. */
  owners(company: string): Promise<string[]>;
  /** Removes the membership and puts an alias in place of the person everywhere else. */
  forget(email: string, alias: string): Promise<void>;
  /** Removes the sign-in; the profile (name and look) goes with it. */
  removeLogin(id: string): Promise<void>;
}
class SavedAccounts implements AccountStore {
  constructor(private db: NonNullable<typeof supabase>) {}
  async owners(company: string) {
    const { data, error } = await this.db.from('memberships').select('email').eq('company', company).eq('role', 'owner').eq('approved', true);
    if (error) throw new Error('Your account could not be checked just now. Please try again.');
    return data.map(m => m.email as string);
  }
  async forget(email: string, alias: string) {
    const { error } = await this.db.rpc('forget_person', { person: email, alias });
    if (error) throw new Error('Your account could not be deleted just now. Please try again.');
  }
  async removeLogin(id: string) {
    const { error } = await this.db.auth.admin.deleteUser(id);
    if (error && error.status !== 404) throw new Error('Almost done: your data is gone, but the sign-in could not be removed. Please try once more.');
  }
}
export const accountStore: AccountStore | null = supabase ? new SavedAccounts(supabase) : loadTesting ? { owners: async () => [], forget: async () => {}, removeLogin: async () => {} } : null;
/**
 * Deletes somebody's own account for good. `leave` takes them out of the office first, so nothing writes their data
 * back while it is being removed. Every step can be repeated, so trying again after a failure finishes the job.
 */
export async function deleteAccount(store: AccountStore, i: Identity, leave: () => Promise<unknown>) {
  if (i.role === 'owner' && !(await store.owners(i.company ?? '')).some(email => email !== i.email)) throw new Error('You are the only owner of this office, so your colleagues would be locked out. Please write to support@ooooffice.org first.');
  await leave();
  await store.forget(i.email, `former-${randomUUID()}`);
  await store.removeLogin(i.id);
}
