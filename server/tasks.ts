import { mayAssignTasks, mayUseTasks, taskPerson, type NewTask, type Task, type TaskPerson } from '../shared/tasks.js';
import { MemoryTasks, PAGE, RECENT, type Asking, type HistoryQuery, type TaskLog, type TaskStore } from '../shared/task-board.js';
import { dayOf, type Cover, type NewSchedule, type Plan, type Routine, type Schedule } from '../shared/shifts.js';
import { accessOf } from '../shared/company.js';
import { AccessDenied, companyOf, loadTesting, MEMBER_COLUMNS, memberOf, namesByEmail, supabase, type Identity } from './services.js';
const COLUMNS = { id: 'id', title: 'title', details: 'details', priority: 'priority', status: 'status', department: 'department', recurring: 'recurring', createdBy: 'created_by', primaryOwner: 'primary_owner', owner: 'owner', nextOwner: 'next_owner', deadline: 'deadline', proof: 'proof', note: 'note', handoffReason: 'handoff_reason', handoffNotes: 'handoff_notes', createdAt: 'created_at', updatedAt: 'updated_at', updatedBy: 'updated_by', lastAction: 'last_action', completedBy: 'completed_by', completedAt: 'completed_at', verifiedBy: 'verified_by', verifiedAt: 'verified_at', version: 'version' } as const satisfies Record<keyof Task, string>;
const FIELDS = Object.values(COLUMNS).join(',');
type Row = Record<string, unknown>;
const toRow = (t: Partial<Task>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [COLUMNS[k as keyof Task], v]));
const toTask = (row: Row) => Object.fromEntries(Object.entries(COLUMNS).map(([k, c]) => [k, row[c]])) as unknown as Task;
const toLog = (e: TaskLog) => ({ task_id: e.taskId, by_person: e.by, action: e.action, from_status: e.fromStatus, to_status: e.toStatus, from_owner: e.fromOwner, to_owner: e.toOwner, notes: e.notes });
const tasksOf = (rows: unknown) => (rows as Row[] | null ?? []).map(toTask);
/** A value inside one of Supabase's written filters. */
const quoted = (v: string) => `"${v.replace(/[\\"]/g, c => '\\' + c)}"`;
/** "joshua.cruz@…" is Joshua Cruz until they choose a name in the office. */
export const nameFrom = (email: string) => email.split('@')[0].split(/[._]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
class SavedTasks implements TaskStore {
  private names?: { at: number; people: TaskPerson[] }; private planned = new Map<string, { at: number; plan: Omit<Plan, 'schedules'> }>(); private hours?: { at: number; all: Schedule[] };
  constructor(private db: NonNullable<typeof supabase>, private company: string) {}
  async list() {
    const since = new Date(Date.now() - RECENT).toISOString();
    const { data, error } = await this.db.from('tasks').select(FIELDS).eq('company', this.company).or(`status.not.in.(Verified,Cancelled,Done),and(status.eq.Done,recurring.is.null),updated_at.gte.${since}`).order('id', { ascending: false }).limit(1000);
    if (error) throw new Error('Tasks could not be loaded. Please try again.');
    return tasksOf(data);
  }
  async get(id: number) {
    const { data, error } = await this.db.from('tasks').select(FIELDS).eq('company', this.company).eq('id', id).maybeSingle();
    if (error) throw new Error('The task could not be loaded. Please try again.');
    return data ? toTask(data as unknown as Row) : null;
  }
  async add(task: NewTask) {
    const { data, error } = await this.db.from('tasks').insert({ ...toRow(task), company: this.company }).select(FIELDS).single();
    if (error) throw new Error('The task could not be saved. Please try again.');
    return toTask(data as unknown as Row);
  }
  async addOnce(tasks: NewTask[]) {
    if (!tasks.length) return [];
    const { data, error } = await this.db.from('tasks').upsert(tasks.map(t => ({ ...toRow(t), company: this.company })), { onConflict: 'company,department,recurring', ignoreDuplicates: true }).select(FIELDS);
    if (error) throw new Error('The recurring tasks could not be made. Please try again.');
    return tasksOf(data);
  }
  async save(task: Task) {
    const { id, version, ...rest } = task;
    const { data, error } = await this.db.from('tasks').update({ ...toRow(rest), version: version + 1 }).eq('company', this.company).eq('id', id).eq('version', version).select(FIELDS).maybeSingle();
    if (error) throw new Error('The task could not be saved. Please try again.');
    return data ? toTask(data as unknown as Row) : null;
  }
  async log(entries: TaskLog[]) {
    const { error } = await this.db.from('task_log').insert(entries.map(toLog));
    if (error) throw new Error('log');
  }
  async bring(tasks: Task[], events: (TaskLog & { at: string })[]) {
    if (!tasks.length) return 0;
    const failed = () => new Error('The tasks could not be brought in. Please try again.'), codes = tasks.flatMap(t => t.recurring ?? []);
    const { data: made, error: unknown } = await this.db.from('tasks').select('recurring').eq('company', this.company).eq('department', tasks[0].department).in('recurring', codes);
    if (unknown) throw failed();
    const have = new Set(made.map(t => t.recurring)), rows = tasks.filter(t => !t.recurring || !have.has(t.recurring)); if (!rows.length) return 0;
    const { data, error } = await this.db.from('tasks').upsert(rows.map(t => ({ ...toRow(t), company: this.company })), { onConflict: 'id', ignoreDuplicates: true }).select('id');
    if (error) throw failed();
    const ids = data.map(t => Number(t.id)), theirs = events.filter(e => ids.includes(e.taskId)); if (!theirs.length) return ids.length;
    // Without their past they would never get it: then they are taken out again, for the next try.
    const { error: lost } = await this.db.from('task_log').insert(theirs.map(e => ({ ...toLog(e), at: e.at })));
    if (lost) { await this.db.from('tasks').delete().eq('company', this.company).in('id', ids); throw failed(); }
    return ids.length;
  }
  /** Everyone who is let in, with the name they chose in the office (or their Google name). */
  async people() {
    if (this.names && Date.now() - this.names.at < 60000) return this.names.people;
    const { data: members, error } = await this.db.from('memberships').select(MEMBER_COLUMNS).eq('approved', true).eq('company', this.company).order('email');
    if (error) throw new Error('The team could not be loaded. Please try again.');
    const [named, { structure }] = await Promise.all([namesByEmail(), companyOf(this.company)]);
    const people = members.map(m => accessOf(structure, memberOf(m as unknown as Row))).map(a => taskPerson(structure, a, (named.get(a.email) || nameFrom(a.email)).slice(0, 40)));
    this.names = { at: Date.now(), people }; return people;
  }
  async departments() { return (await companyOf(this.company)).structure.departments.map(({ id, name }) => ({ id, name })); }
  async plan(department: string): Promise<Plan> {
    const [plan, all, people] = await Promise.all([this.shared(department), this.schedules(), this.people()]), here = new Set(people.filter(p => p.department === department).map(p => p.id));
    return { ...plan, schedules: all.filter(s => here.has(s.person)) };
  }
  private async shared(department: string) {
    const known = this.planned.get(department); if (known && Date.now() - known.at < 60000) return known.plan;
    const from = (table: string, fields: string) => this.db.from(table).select(fields).eq('company', this.company).eq('department', department);
    const [routines, covers] = await Promise.all([from('task_routines', 'code,title,details,frequency,shift,priority,due,day,active,notes,role,startsOn:starts_on').order('code'), from('task_covers', 'id,date,shift,original,covering,reason,active').gte('date', dayOf(Date.now() - 60 * 86400000)).order('id')]);
    if (routines.error || covers.error) throw new Error('The shifts could not be loaded. Please try again.');
    const plan = { department, routines: routines.data, covers: covers.data } as unknown as Omit<Plan, 'schedules'>;
    this.planned.set(department, { at: Date.now(), plan }); return plan;
  }
  async schedules() {
    if (this.hours && Date.now() - this.hours.at < 60000) return this.hours.all;
    // Long ended ones stay in the database, but nobody needs them here.
    const { data, error } = await this.db.from('schedules').select('id,person,from:starts_on,until:ends_on,start:from_minute,end:to_minute,days,temporary,paused').eq('company', this.company).or(`ends_on.is.null,ends_on.gte.${dayOf(Date.now() - 60 * 86400000)}`).order('id').limit(3000);
    if (error) throw new Error('The schedules could not be loaded. Please try again.');
    const all = data as unknown as Schedule[]; this.hours = { at: Date.now(), all }; return all;
  }
  private async set(change: PromiseLike<{ error: unknown }>) { const { error } = await change; this.hours = undefined; if (error) throw new Error('The schedule could not be saved. Please try again.'); }
  saveSchedule({ id, ...s }: NewSchedule & { id?: number }, by: string) {
    const row = { starts_on: s.from, ends_on: s.until, from_minute: s.start, to_minute: s.end, days: s.days, temporary: s.temporary, paused: s.paused };
    return this.set(id === undefined ? this.db.from('schedules').insert({ ...row, company: this.company, person: s.person, created_by: by }) : this.db.from('schedules').update(row).eq('company', this.company).eq('id', id));
  }
  removeSchedule(id: number) { return this.set(this.db.from('schedules').delete().eq('company', this.company).eq('id', id)); }
  private async kept(department: string, change: PromiseLike<{ error: unknown }>) { const { error } = await change; this.planned.delete(department); if (error) throw new Error('That could not be saved. Please try again.'); }
  saveRoutine(department: string, { startsOn, ...r }: Routine) { return this.kept(department, this.db.from('task_routines').upsert({ ...r, starts_on: startsOn, company: this.company, department })); }
  removeRoutine(department: string, code: string) { return this.kept(department, this.db.from('task_routines').delete().eq('company', this.company).eq('department', department).eq('code', code)); }
  addCover(department: string, c: Omit<Cover, 'id'>, by: string) { return this.kept(department, this.db.from('task_covers').insert({ ...c, company: this.company, department, created_by: by })); }
  endCover(department: string, id: number) { return this.kept(department, this.db.from('task_covers').update({ active: false }).eq('company', this.company).eq('department', department).eq('id', id)); }
  async history(q: HistoryQuery) {
    let ask = this.db.from('tasks').select(FIELDS).eq('company', this.company).or('status.in.(Verified,Cancelled),and(status.eq.Done,recurring.not.is.null)');
    if (q.department) ask = ask.eq('department', q.department);
    const mine = quoted(q.mine), person = quoted(q.person);
    if (q.mine) ask = ask.or(`owner.eq.${mine},completed_by.eq.${mine},created_by.eq.${mine}`);
    if (q.person) ask = ask.or(`owner.eq.${person},completed_by.eq.${person}`);
    if (q.text) ask = ask.ilike('title', `%${q.text.replace(/[\\%_]/g, c => '\\' + c)}%`);
    const { data, error } = await ask.order('updated_at', { ascending: false }).order('id', { ascending: false }).range(q.page * PAGE, (q.page + 1) * PAGE);
    if (error) throw new Error('The history could not be loaded. Please try again.');
    const tasks = tasksOf(data); return { tasks: tasks.slice(0, PAGE), more: tasks.length > PAGE };
  }
  async events(taskId: number) {
    const { data, error } = await this.db.from('task_log').select('at,by_person,action,from_status,to_status,from_owner,to_owner,notes').eq('task_id', taskId).order('at').order('id').limit(100);
    if (error) throw new Error('The history could not be loaded. Please try again.');
    return data.map(e => ({ at: e.at, by: e.by_person, action: e.action, fromStatus: e.from_status, toStatus: e.to_status, fromOwner: e.from_owner, toOwner: e.to_owner, notes: e.notes }));
  }
  async flags(department: string) {
    const { data, error } = await this.db.from('task_log').select('task_id,at,by_person,to_owner,notes,tasks!inner(title,company,department)').eq('action', 'flag').eq('tasks.company', this.company).eq('tasks.department', department).order('at', { ascending: false }).limit(50);
    if (error) throw new Error('The history could not be loaded. Please try again.');
    return (data as unknown as (Row & { tasks: { title: string } })[]).map(e => ({ taskId: Number(e.task_id), title: e.tasks.title, at: String(e.at), to: String(e.to_owner), by: String(e.by_person), reason: String(e.notes) }));
  }
}
const boards = new Map<string, TaskStore>();
/** A company's own board. On the local test server there are no accounts: whoever has looked at it counts as the team. */
export function taskStoreOf(company: string): TaskStore | null {
  if (!boards.has(company)) { const made = supabase ? new SavedTasks(supabase, company) : loadTesting ? new MemoryTasks() : null; if (!made) return null; boards.set(company, made); }
  return boards.get(company)!;
}
/** Who is asking, and the people around them. */
export async function asking(store: TaskStore, i: Identity): Promise<Asking> {
  if (!mayUseTasks(i)) throw new AccessDenied('Your company has not let you in yet.');
  const structure = i.access && i.company ? (await companyOf(i.company)).structure : null;
  if (store instanceof MemoryTasks && structure) { if (!store.parts.length) store.parts = structure.departments; if (!store.known.some(p => p.id === i.email)) store.known.push(taskPerson(structure, i.access!, i.name)); }
  const people = await store.people(), known = people.find(p => p.id === i.email), person = structure ? taskPerson(structure, i.access!, known?.name || i.name) : known;
  if (!person) throw new AccessDenied('Your company has not let you in yet.');
  return { me: { ...person, assign: mayAssignTasks(i), wide: i.access?.wide === true }, people: known ? people : [...people, person] };
}
