import { cleanReport, REPORTABLE_MS, REPORT_DAYS, type NewReport, type Report } from '../shared/reports.js';
import { may } from '../shared/permissions.js';
import { companyStore, departmentsOf, mayReadReport } from './company.js';
import { loadTesting, supabase, type Identity } from './services.js';
export interface ReportStore {
  add(report: NewReport): Promise<void>;
  /** Reports nobody has dealt with yet, oldest first. */
  open(): Promise<Report[]>;
  close(id: number, by: string): Promise<void>;
}
/** For tests and the local test server: nothing is kept. */
export class MemoryReports implements ReportStore {
  entries: (Report & { handledBy?: string })[] = [];
  async add(report: NewReport) { this.entries.push({ ...report, id: this.entries.length + 1, at: new Date().toISOString() }); }
  async open() { return this.entries.filter(r => !r.handledBy).map(({ handledBy: _, ...r }) => r); }
  async close(id: number, by: string) { const r = this.entries.find(r => r.id === id); if (r) r.handledBy = by; }
}
class SavedReports implements ReportStore {
  constructor(private db: NonNullable<typeof supabase>) {}
  async add(r: NewReport) {
    // Old reports go whenever a new one arrives or the list is opened.
    await this.tidy();
    const { error } = await this.db.from('reports').insert({ by_person: r.by, by_name: r.byName, about_person: r.about, about_name: r.aboutName, reason: r.reason, details: r.details, message: r.message });
    if (error) throw new Error('Your report could not be sent. Please try again.');
  }
  async open() {
    await this.tidy();
    const { data, error } = await this.db.from('reports').select('id,at,by_person,by_name,about_person,about_name,reason,details,message').is('handled_at', null).order('at').limit(100);
    if (error) throw new Error('Reports could not be loaded.');
    return data.map(r => ({ id: r.id, at: r.at, by: r.by_person, byName: r.by_name, about: r.about_person, aboutName: r.about_name, reason: r.reason, details: r.details, message: r.message }));
  }
  async close(id: number, by: string) {
    const { error } = await this.db.from('reports').update({ handled_at: new Date().toISOString(), handled_by: by }).eq('id', id).is('handled_at', null);
    if (error) throw new Error('The report could not be closed. Please try again.');
  }
  private async tidy() { await this.db.from('reports').delete().lt('at', new Date(Date.now() - REPORT_DAYS * 86400000).toISOString()); }
}
export const reportStore: ReportStore | null = supabase ? new SavedReports(supabase) : loadTesting ? new MemoryReports() : null;
/** The last chat lines, in memory only, so a report carries what was really said and not what somebody claims was said. */
export class RecentChat {
  private lines: { id: string; email: string; name: string; text: string; at: number }[] = [];
  add(line: { id: string; email: string; name: string; text: string; at: number }) { this.lines.push(line); if (this.lines.length > 1000) this.lines.shift(); }
  /** Called every minute too, so nothing is remembered longer than promised (public/privacy.html). */
  tidy(now = Date.now()) { this.lines = this.lines.filter(l => now - l.at < REPORTABLE_MS); return this.lines.length; }
  find(id: unknown, now = Date.now()) { this.tidy(now); return this.lines.find(l => l.id === id); }
  forget(email: string) { this.lines = this.lines.filter(l => l.email !== email); }
}
const sent = new Map<string, number[]>();
/** Who is in the office right now, by their seat: enough to say who a report is about. */
export type Present = (id: string) => { email: string; name: string } | undefined;
export async function fileReport(store: ReportStore, i: Identity, body: Record<string, unknown>, chat: RecentChat, present: Present, now = Date.now()): Promise<NewReport> {
  const { reason, details } = cleanReport(body), line = body.message === undefined ? undefined : chat.find(body.message, now);
  if (body.message !== undefined && !line) throw new Error('That message is too old to report. You can still report the person.');
  const about = line || present(String(body.person || ''));
  if (!about) throw new Error('That person has already left. Please tell an administrator.');
  if (about.email === i.email) throw new Error('You cannot report yourself.');
  const lately = (sent.get(i.email) || []).filter(at => now - at < 3600000);
  if (lately.length >= 10) throw new Error('You have sent many reports in the last hour. Please talk to an administrator.');
  const report: NewReport = { by: i.email, byName: i.name, about: about.email, aboutName: about.name, reason, details, message: line?.text || '' };
  await store.add(report); sent.set(i.email, [...lately, now]); return report;
}
/** The open reports about people this administrator is responsible for, and never those about themselves. */
export async function reportsFor(store: ReportStore, i: Identity) {
  if (!may(i, 'reports')) return [];
  const open = await store.open(); if (!open.length || !i.access) return open.filter(r => r.about !== i.email);
  const homes = i.access.wide ? new Map<string, string>() : await departmentsOf(companyStore, i.company!), mine: Report[] = [];
  for (const r of open) if (await mayReadReport(i, r.about, homes.get(r.about))) mine.push(r);
  return mine;
}
export async function closeReport(store: ReportStore, i: Identity, id: unknown) {
  if (!(await reportsFor(store, i)).some(r => r.id === id)) throw new Error('That report is already closed.');
  await store.close(id as number, i.email);
}
