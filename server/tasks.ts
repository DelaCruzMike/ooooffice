import { changeTask, createTask, boardsTouched, isClosed, mayAssignTasks, mayUseTasks, maySee, type NewTask, type Task, type TaskAction, type TaskBoard, type TaskMessage, type TaskPerson } from '../shared/tasks.js';
import { accessOf } from '../shared/company.js';
import { AccessDenied, companyOf, loadTesting, MEMBER_COLUMNS, memberOf, namesByEmail, supabase, type Identity } from './services.js';
/** Closed tasks stay on the board for a day and a half, so "done today" is right wherever someone is. */
const RECENT = 36 * 3600 * 1000;
export type TaskLog = { taskId: number; by: string; action: string; fromStatus: string | null; toStatus: string; fromOwner: string | null; toOwner: string; notes: string };
export interface TaskStore {
  list(): Promise<Task[]>;
  get(id: number): Promise<Task | null>;
  add(task: NewTask): Promise<Task>;
  /** Saves only if nobody changed the task in between; otherwise null. */
  save(task: Task): Promise<Task | null>;
  log(entry: TaskLog): Promise<void>;
  people(): Promise<TaskPerson[]>;
}
/** For tests and the local test server: nothing is kept. */
export class MemoryTasks implements TaskStore {
  tasks = new Map<number, Task>(); entries: TaskLog[] = []; private next = 10001;
  constructor(public known: TaskPerson[] = []) {}
  async list() { return [...this.tasks.values()].filter(t => !isClosed(t) || Date.now() - Date.parse(t.updatedAt) < RECENT).map(t => ({ ...t })); }
  async get(id: number) { const t = this.tasks.get(id); return t ? { ...t } : null; }
  async add(task: NewTask) { const t = { ...task, id: this.next++, version: 1 }; this.tasks.set(t.id, t); return { ...t }; }
  async save(task: Task) { if (this.tasks.get(task.id)?.version !== task.version) return null; const t = { ...task, version: task.version + 1 }; this.tasks.set(t.id, t); return { ...t }; }
  async log(entry: TaskLog) { this.entries.push(entry); }
  async people() { return this.known; }
}
const COLUMNS = { id: 'id', title: 'title', details: 'details', priority: 'priority', status: 'status', createdBy: 'created_by', primaryOwner: 'primary_owner', owner: 'owner', nextOwner: 'next_owner', deadline: 'deadline', proof: 'proof', note: 'note', handoffReason: 'handoff_reason', handoffNotes: 'handoff_notes', createdAt: 'created_at', updatedAt: 'updated_at', updatedBy: 'updated_by', lastAction: 'last_action', completedBy: 'completed_by', completedAt: 'completed_at', verifiedBy: 'verified_by', verifiedAt: 'verified_at', version: 'version' } as const satisfies Record<keyof Task, string>;
const FIELDS = Object.values(COLUMNS).join(',');
const toRow = (t: Partial<Task>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [COLUMNS[k as keyof Task], v]));
const toTask = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(COLUMNS).map(([k, c]) => [k, row[c]])) as unknown as Task;
class SavedTasks implements TaskStore {
  private names?: { at: number; people: TaskPerson[] };
  constructor(private db: NonNullable<typeof supabase>, private company: string) {}
  async list() {
    const since = new Date(Date.now() - RECENT).toISOString();
    const { data, error } = await this.db.from('tasks').select(FIELDS).eq('company', this.company).or(`status.not.in.(Verified,Cancelled),updated_at.gte.${since}`).order('id', { ascending: false }).limit(500);
    if (error) throw new Error('Tasks could not be loaded. Please try again.');
    return (data as unknown as Record<string, unknown>[]).map(toTask);
  }
  async get(id: number) {
    const { data, error } = await this.db.from('tasks').select(FIELDS).eq('company', this.company).eq('id', id).maybeSingle();
    if (error) throw new Error('The task could not be loaded. Please try again.');
    return data ? toTask(data as unknown as Record<string, unknown>) : null;
  }
  async add(task: NewTask) {
    const { data, error } = await this.db.from('tasks').insert({ ...toRow(task), company: this.company }).select(FIELDS).single();
    if (error) throw new Error('The task could not be saved. Please try again.');
    return toTask(data as unknown as Record<string, unknown>);
  }
  async save(task: Task) {
    const { id, version, ...rest } = task;
    const { data, error } = await this.db.from('tasks').update({ ...toRow(rest), version: version + 1 }).eq('company', this.company).eq('id', id).eq('version', version).select(FIELDS).maybeSingle();
    if (error) throw new Error('The task could not be saved. Please try again.');
    return data ? toTask(data as unknown as Record<string, unknown>) : null;
  }
  async log(e: TaskLog) {
    const { error } = await this.db.from('task_log').insert({ task_id: e.taskId, by_person: e.by, action: e.action, from_status: e.fromStatus, to_status: e.toStatus, from_owner: e.fromOwner, to_owner: e.toOwner, notes: e.notes });
    if (error) throw new Error('log');
  }
  /** Everyone whose role comes with the board, with the name they chose in the office (or their Google name). */
  async people() {
    if (this.names && Date.now() - this.names.at < 60000) return this.names.people;
    const { data: members, error } = await this.db.from('memberships').select(MEMBER_COLUMNS).eq('approved', true).eq('company', this.company).order('email');
    if (error) throw new Error('The team could not be loaded. Please try again.');
    const [named, { structure }] = await Promise.all([namesByEmail(), companyOf(this.company)]);
    const people = members.map(m => accessOf(structure, memberOf(m as unknown as Record<string, unknown>))).filter(a => a.can.includes('tasks')).map(a => ({ id: a.email, name: (named.get(a.email) || a.email.split('@')[0]).slice(0, 40), manager: a.can.includes('tasks-assign') }));
    this.names = { at: Date.now(), people }; return people;
  }
}
const boards = new Map<string, TaskStore>();
/** A company's own board. On the local test server there are no accounts: whoever has looked at it counts as the team. */
export function taskStoreOf(company: string): TaskStore | null {
  if (!boards.has(company)) { const made = supabase ? new SavedTasks(supabase, company) : loadTesting ? new MemoryTasks() : null; if (!made) return null; boards.set(company, made); }
  return boards.get(company)!;
}
const actorOf = (i: Identity) => ({ id: i.email, role: i.role, approved: i.approved, can: i.can });
function allowed(i: Identity) { if (!mayUseTasks(actorOf(i))) throw new AccessDenied('The task board is for social media managers.'); }
export async function taskBoard(store: TaskStore, i: Identity): Promise<TaskBoard> {
  allowed(i); const me = actorOf(i);
  if (store instanceof MemoryTasks && !store.known.some(p => p.id === me.id)) store.known.push({ id: me.id, name: i.name, manager: mayAssignTasks(me) });
  const [tasks, people] = await Promise.all([store.list(), store.people()]);
  return { me: me.id, manager: mayAssignTasks(me), tasks: tasks.filter(t => maySee(t, me)), people };
}
const ACTIONS: TaskAction[] = ['start', 'block', 'handoff', 'accept', 'keep', 'proof', 'done', 'verify', 'return', 'cancel', 'edit'];
/** One change. Returns the task, whose boards changed, and who should be told. */
export async function updateTasks(store: TaskStore, i: Identity, body: Record<string, unknown>): Promise<{ task: Task; boards: Set<string>; tell: TaskMessage[] }> {
  allowed(i); const me = actorOf(i), people = await store.people();
  let before: Task | null = null, after: Task, tell: TaskMessage[];
  if (body.action === 'create') { const made = createTask(me, body, people); tell = made.tell; after = await store.add(made.task); }
  else {
    const action = body.action as TaskAction, id = Number(body.id);
    if (!ACTIONS.includes(action)) throw new Error('That is not possible with a task.');
    before = Number.isSafeInteger(id) ? await store.get(id) : null;
    if (!before) throw new Error('That task is no longer there.');
    const changed = changeTask(before, me, action, body, people); tell = changed.tell;
    const saved = await store.save(changed.task);
    if (!saved) throw new Error('Someone just changed this task. Have another look and try again.');
    after = saved;
  }
  // The change itself is saved; a missing history line must not make it look as if it failed.
  await store.log({ taskId: after.id, by: me.id, action: String(body.action), fromStatus: before?.status ?? null, toStatus: after.status, fromOwner: before?.owner ?? null, toOwner: after.owner, notes: [after.note, after.handoffReason, after.handoffNotes].filter(Boolean).join('\n').slice(0, 4500) }).catch(() => console.error('Task history could not be written.'));
  return { task: after, boards: boardsTouched(after, before ?? undefined), tell };
}
