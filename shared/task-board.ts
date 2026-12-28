import { boardsTouched, changeTask, chiefs, coverable, coverTask, createTask, handoverTo, isClosed, inScope, leads, LEADS, mayGive, maySee, PRIORITIES, routineTasks, seesShifts, SYSTEM, TASK_ACTIONS, teamsBelow, type Flag, type NewTask, type Task, type TaskAction, type TaskActor, type TaskBoard, type TaskDesk, type TaskEvent, type TaskHistory, type TaskMessage, type TaskPerson } from './tasks.js';
import { minutesOf, newCode, nextUp, onShift, sameShift, SHIFT_NAMES, shiftAt, shiftOn, validDate, validWeek, type Cover, type Plan, type Routine, type ShiftName } from './shifts.js';
import { NotAllowed } from './company.js';
/**
 * Everything that can be asked of the task board, on top of wherever the tasks are kept: the database for the office
 * (server/tasks.ts), or memory for the tests and the local preview.
 */
/** Who is asking, and everyone in their company. */
export type Asking = { me: TaskActor; people: TaskPerson[] };
/** Closed tasks stay on the board for a day and a half, so "done today" is right wherever someone is. */
export const RECENT = 36 * 3600 * 1000, PAGE = 40; const NOBODY: Omit<Plan, 'department'> = { rota: [], routines: [], covers: [] };
export type TaskLog = { taskId: number; by: string; action: string; fromStatus: string | null; toStatus: string; fromOwner: string | null; toOwner: string; notes: string };
/** `mine`: only what this person had, finished or handed out. */
export type HistoryQuery = { department: string; mine: string; person: string; text: string; page: number };
export interface TaskStore {
  /** What is still open, and what was closed a moment ago. */
  list(): Promise<Task[]>;
  get(id: number): Promise<Task | null>;
  add(task: NewTask): Promise<Task>;
  /** Recurring tasks, each occurrence once: gives back only the ones that did not exist yet. */
  addOnce(tasks: NewTask[]): Promise<Task[]>;
  /** Saves only if nobody changed the task in between; otherwise null. */
  save(task: Task): Promise<Task | null>;
  log(entries: TaskLog[]): Promise<void>;
  /** Tasks with a number and a past of their own (shared/task-import.ts). Those that are here already are left alone; says how many are new. */
  bring(tasks: Task[], events: (TaskLog & { at: string })[]): Promise<number>;
  people(): Promise<TaskPerson[]>;
  departments(): Promise<{ id: string; name: string }[]>;
  plan(department: string): Promise<Plan>;
  saveRoutine(department: string, r: Routine): Promise<void>;
  removeRoutine(department: string, code: string): Promise<void>;
  /** Somebody's week; without a shift in it they leave the rota. */
  saveWeek(department: string, person: string, week: string): Promise<void>;
  addCover(department: string, c: Omit<Cover, 'id'>, by: string): Promise<void>;
  endCover(department: string, id: number): Promise<void>;
  history(q: HistoryQuery): Promise<{ tasks: Task[]; more: boolean }>;
  events(taskId: number): Promise<TaskEvent[]>;
  flags(department: string): Promise<Flag[]>;
}
export const WORKLESS = '-------';
const recentOrOpen = (t: Task) => !isClosed(t) || Date.now() - Date.parse(t.updatedAt) < RECENT;
/** For tests and the local test server: nothing is kept. */
export class MemoryTasks implements TaskStore {
  tasks = new Map<number, Task>(); entries: (TaskLog & { at: string })[] = []; plans = new Map<string, Plan>(); private next = 10001; private covers = 1;
  constructor(public known: TaskPerson[] = [], public parts: { id: string; name: string }[] = []) {}
  async list() { return [...this.tasks.values()].filter(recentOrOpen).map(t => ({ ...t })); }
  async get(id: number) { const t = this.tasks.get(id); return t ? { ...t } : null; }
  async add(task: NewTask) { const t = { ...task, id: this.next++, version: 1 }; this.tasks.set(t.id, t); return { ...t }; }
  async addOnce(tasks: NewTask[]) { const made = []; for (const t of tasks) if (![...this.tasks.values()].some(x => x.recurring === t.recurring && x.department === t.department)) made.push(await this.add(t)); return made; }
  async save(task: Task) { if (this.tasks.get(task.id)?.version !== task.version) return null; const t = { ...task, version: task.version + 1 }; this.tasks.set(t.id, t); return { ...t }; }
  async log(entries: TaskLog[]) { this.entries.push(...entries.map(e => ({ ...e, at: new Date().toISOString() }))); }
  async bring(tasks: Task[], events: (TaskLog & { at: string })[]) {
    const have = new Set([...this.tasks.values()].filter(t => t.recurring).map(t => t.department + t.recurring)), fresh = tasks.filter(t => !this.tasks.has(t.id) && !(t.recurring && have.has(t.department + t.recurring))), ids = new Set(fresh.map(t => t.id));
    for (const t of fresh) this.tasks.set(t.id, { ...t }); this.entries.push(...events.filter(e => ids.has(e.taskId))); return fresh.length;
  }
  async people() { return this.known; }
  async departments() { return this.parts; }
  async plan(department: string) { return this.plans.get(department) ?? { department, ...NOBODY }; }
  private change(department: string, f: (p: Plan) => Partial<Plan>) { const p = this.plans.get(department) ?? { department, ...NOBODY }; this.plans.set(department, { ...p, ...f(p) }); }
  async saveRoutine(department: string, r: Routine) { this.change(department, p => ({ routines: [...p.routines.filter(x => x.code !== r.code), r] })); }
  async removeRoutine(department: string, code: string) { this.change(department, p => ({ routines: p.routines.filter(x => x.code !== code) })); }
  async saveWeek(department: string, person: string, week: string) { this.change(department, p => ({ rota: week === WORKLESS ? p.rota.filter(r => r.person !== person) : p.rota.some(r => r.person === person) ? p.rota.map(r => r.person === person ? { person, week } : r) : [...p.rota, { person, week }] })); }
  async addCover(department: string, c: Omit<Cover, 'id'>) { this.change(department, p => ({ covers: [...p.covers, { ...c, id: this.covers++ }] })); }
  async endCover(department: string, id: number) { this.change(department, p => ({ covers: p.covers.map(c => c.id === id ? { ...c, active: false } : c) })); }
  async history(q: HistoryQuery) {
    const has = (t: Task, id: string) => t.owner === id || t.completedBy === id, words = q.text.toLowerCase();
    const found = [...this.tasks.values()].filter(t => isClosed(t) && (!q.department || t.department === q.department) && (!q.mine || has(t, q.mine) || t.createdBy === q.mine) && (!q.person || has(t, q.person)) && t.title.toLowerCase().includes(words)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
    return { tasks: found.slice(q.page * PAGE, (q.page + 1) * PAGE).map(t => ({ ...t })), more: found.length > (q.page + 1) * PAGE };
  }
  async events(taskId: number) { return this.entries.filter(e => e.taskId === taskId).map(({ taskId: _, ...e }) => e); }
  async flags(department: string) { return this.entries.filter(e => e.action === 'flag' && this.tasks.get(e.taskId)?.department === department).map(e => ({ taskId: e.taskId, title: this.tasks.get(e.taskId)!.title, at: e.at, to: e.toOwner, by: e.by, reason: e.notes })).reverse(); }
}
const entry = (t: Task, by: string, action: string, before: Task | null, notes = [t.note, t.handoffReason, t.handoffNotes].filter(Boolean).join('\n')): TaskLog => ({ taskId: t.id, by, action, fromStatus: before?.status ?? null, toStatus: t.status, fromOwner: before?.owner ?? null, toOwner: t.owner, notes: notes.slice(0, 4500) });
/** The change itself is saved; a missing history line must not make it look as if it failed. */
const noted = (store: TaskStore, entries: TaskLog[]) => entries.length ? store.log(entries).catch(() => console.error('Task history could not be written.')) : undefined;
const onTasks = (tasks: Task[]) => tasks.flatMap(t => [t.owner, t.nextOwner, t.createdBy, t.primaryOwner, t.completedBy, t.verifiedBy]);
const only = (people: TaskPerson[], ids: Iterable<string | null>, also: (p: TaskPerson) => boolean = () => false) => { const s = new Set(ids); return people.filter(p => s.has(p.id) || also(p)); };
/** Whose tasks of this shift were made already, so that not every look at the board asks for them again. */
const dealt = new WeakMap<TaskStore, Set<string>>();
/** The recurring tasks of a shift are there as soon as whoever works it comes in: their own share, each only once. */
async function dealRoutines(store: TaskStore, me: TaskPerson, plan: Plan, now: number) {
  const s = shiftAt(now), on = onShift(plan, s); if (!on.includes(me.id)) return [];
  const done = dealt.get(store) ?? new Set<string>(), key = JSON.stringify([plan.department, s.start, me.id, on, plan.routines.map(r => [r.code, r.active])]);
  if (done.has(key)) return []; if (done.size > 300) done.clear();
  const made = await store.addOnce(routineTasks(plan, s, on, now).filter(t => t.owner === me.id));
  done.add(key); dealt.set(store, done);
  await noted(store, made.map(t => entry(t, SYSTEM, 'create', null))); return made;
}
/** `made` hears about new recurring tasks, for the boards of the others. */
export async function taskBoard(store: TaskStore, { me, people }: Asking, made: (tasks: Task[]) => void = () => {}, now = Date.now()): Promise<TaskBoard> {
  const plan = me.department ? await store.plan(me.department) : { department: '', ...NOBODY };
  const fresh = await dealRoutines(store, me, plan, now); if (fresh.length) made(fresh);
  const tasks = (await store.list()).filter(t => maySee(t, me, people)), handTo = handoverTo(me, people, plan, now), cover = coverable(me, plan, now);
  const s = shiftAt(now), next = nextUp(plan, now), shift = seesShifts(me, plan) ? { now: s, on: onShift(plan, s), next } : null;
  return { me, tasks, handTo, cover, shift, departments: (await store.departments()).filter(d => inScope(me, d.id)), people: only(people, [me.id, ...handTo, ...cover, ...onTasks(tasks), ...shift ? [...shift.on, ...next?.people ?? []] : []], p => mayGive(me, p)) };
}
/** One change. Returns the tasks, whose boards changed, and who should be told. */
export async function updateTasks(store: TaskStore, { me, people }: Asking, body: Record<string, unknown>, now = Date.now()): Promise<{ tasks: Task[]; boards: Set<string>; tell: TaskMessage[] }> {
  if (body.action === 'create') {
    const team = typeof body.owner === 'string' && body.owner.startsWith('team:') ? teamsBelow(me, people).find(t => t.id === body.owner) : null;
    if (team === undefined) throw new Error('Choose someone in your own department.'); if (team && team.members.length > 60) throw new Error('That is more than 60 people at once. Choose them one by one, or ask their lead to pass it on.');
    // All of them are checked before the first one is saved.
    const wanted = (team ? team.members : [body.owner]).map(owner => createTask(me, { ...body, owner }, people, now)), tasks: Task[] = [];
    for (const w of wanted) tasks.push(await store.add(w.task));
    await noted(store, tasks.map(t => entry(t, me.id, 'create', null)));
    return { tasks, boards: new Set(tasks.flatMap(t => [...boardsTouched(t)])), tell: wanted.flatMap(w => w.tell) };
  }
  const action = body.action as TaskAction, id = Number(body.id);
  if (!TASK_ACTIONS.includes(action)) throw new Error('That is not possible with a task.');
  const before = Number.isSafeInteger(id) ? await store.get(id) : null;
  if (!before) throw new Error('That task is no longer there.');
  const handTo = action === 'handoff' ? handoverTo(me, people, me.department ? await store.plan(me.department) : undefined, now) : [];
  const { task, tell } = changeTask(before, me, action, body, { people, handTo }, now), saved = await store.save(task);
  if (!saved) throw new Error('Someone just changed this task. Have another look and try again.');
  await noted(store, [entry(saved, me.id, action, before)]);
  return { tasks: [saved], boards: boardsTouched(saved, before), tell };
}
export async function deskOf(store: TaskStore, me: TaskPerson, wanted: unknown) {
  const all = await store.departments(), mine = all.filter(d => inScope(me, d.id)), department = mine.find(d => d.id === wanted)?.id ?? mine[0]?.id ?? '';
  if (wanted !== undefined && wanted !== '' && wanted !== department) throw new NotAllowed('You can only see the shifts of your own department.');
  return { department, departments: mine, plan: await store.plan(department) };
}
/** The window with the shifts and the recurring tasks. */
export async function taskDesk(store: TaskStore, { me, people }: Asking, body: Record<string, unknown>): Promise<TaskDesk> {
  const { department, departments, plan } = await deskOf(store, me, body.department), lead = leads(me, department) && me.assign;
  if (!lead && !seesShifts(me, plan)) throw new NotAllowed('Your role does not include this.');
  const flags = lead ? await store.flags(department) : [];
  return { department, departments, lead, rota: plan.rota, covers: [...plan.covers].reverse(), routines: plan.routines, flags, people: only(people, [me.id, ...plan.rota.map(r => r.person), ...plan.covers.flatMap(c => [c.original, c.covering]), ...flags.flatMap(f => [f.to, f.by])], p => lead && p.department === department) };
}
const words = (v: unknown, limit: number) => typeof v === 'string' ? v.trim().slice(0, limit) : '';
/** One change to the shifts or the recurring tasks. */
export async function updateDesk(store: TaskStore, { me, people }: Asking, body: Record<string, unknown>, now = Date.now()): Promise<{ boards: Set<string>; tell: TaskMessage[] }> {
  const { department, plan } = await deskOf(store, me, body.department), lead = leads(me, department) && me.assign, name = (id: string) => people.find(p => p.id === id)?.name || 'A teammate';
  const nothing = { boards: new Set<string>(), tell: [] }, bosses = chiefs(people, department);
  if (body.action === 'cover') {
    // Whoever is on the rota can jump in for the current shift; planning ahead is for whoever runs the department.
    const current = shiftAt(now), planned = lead && body.date !== undefined, covering = planned ? String(body.covering) : me.id, original = String(body.original);
    if (planned && (!validDate(body.date) || !SHIFT_NAMES.includes(body.shift as ShiftName))) throw new Error('Choose a day and a shift.');
    const shift = planned ? shiftOn(body.date as string, body.shift as ShiftName) : current;
    if (shift.end <= now) throw new Error('That shift is over.'); if (Date.parse(shift.date) - now > 400 * 86400000) throw new Error('Choose a day within the next year.');
    if (!plan.rota.some(r => r.person === covering)) throw new NotAllowed('Only someone who works these shifts can cover one.');
    if (covering === original) throw new Error('Choose two different people.'); if (!onShift(plan, shift).includes(original)) throw new Error(`${name(original)} does not work that shift.`);
    const reason = words(body.reason, 500); if (!reason) throw new Error('Say why the shift is covered.');
    await store.addCover(department, { date: shift.date, shift: shift.name, original, covering, reason, active: true }, me.id);
    const boards = new Set([original, covering]), said = `the ${shift.name.toLowerCase()} shift of ${new Date(shift.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
    if (sameShift(shift, current)) for (const t of await store.list()) {
      if (t.department !== department) continue;
      // Somebody may be ticking the same task right now: then it is taken as it is afterwards.
      for (let before: Task | null = t, tries = 0; before && tries < 3; tries++) { const next = coverTask(before, original, covering, now); if (!next) break; const saved = await store.save(next); if (saved) { boardsTouched(saved, before).forEach(b => boards.add(b)); await noted(store, [entry(saved, me.id, 'cover', before, reason)]); break; } before = await store.get(t.id); }
    }
    return { boards, tell: [{ to: original, text: `${name(covering)} covers ${said} for you.` }, { to: covering, text: `You cover ${said} for ${name(original)}.` }, ...bosses.map(p => ({ to: p.id, text: `${name(covering)} covers ${said} for ${name(original)}: ${reason}` }))].filter(m => m.to !== me.id) };
  }
  if (!lead) throw new NotAllowed('Only whoever runs the department can change its shifts and recurring tasks.');
  if (body.action === 'uncover') { const c = plan.covers.find(c => c.id === body.id && c.active); if (!c) throw new Error('That cover has already ended.'); await store.endCover(department, c.id); return { boards: new Set([c.original, c.covering]), tell: [] }; }
  if (body.action === 'week') {
    const person = people.find(p => p.id === body.person); if (!validWeek(body.week)) throw new Error('Choose morning, night or off for every day.');
    if (person?.department !== department && !plan.rota.some(r => r.person === body.person)) throw new Error('Choose someone in this department.');
    await store.saveWeek(department, String(body.person), body.week); return { boards: new Set([String(body.person)]), tell: [] };
  }
  if (body.action === 'remove-routine') { if (!plan.routines.some(r => r.code === body.code)) throw new Error('That task is no longer there.'); await store.removeRoutine(department, String(body.code)); return nothing; }
  if (body.action === 'routine') {
    const old = body.code === undefined ? undefined : plan.routines.find(r => r.code === body.code); if (body.code !== undefined && !old) throw new Error('That task is no longer there.');
    if (!old && plan.routines.length >= 300) throw new Error('That is more recurring tasks than fit (300).');
    const title = words(body.title, 140), due = minutesOf(body.due), shift = body.shift as ShiftName, frequency = body.frequency === 'Monthly' ? 'Monthly' as const : 'Daily' as const, day = Number(body.day);
    if (!title) throw new Error('Give the task a title.'); if (!SHIFT_NAMES.includes(shift)) throw new Error('Choose a shift.'); if (due === null) throw new Error('Choose a time.');
    if ((due >= 540 && due < 1260) !== (shift === 'Morning')) throw new Error(`That time is not in the ${shift.toLowerCase()} shift (${shift === 'Morning' ? '9 AM to 9 PM' : '9 PM to 9 AM'}).`);
    if (frequency === 'Monthly' && !(Number.isInteger(day) && day >= 1 && day <= 31)) throw new Error('Choose a day of the month.');
    const r: Omit<Routine, 'code'> = { title, details: words(body.details, 4000), frequency, shift, priority: PRIORITIES.find(p => p === body.priority) ?? 'Normal', due, day: frequency === 'Monthly' ? day : null, active: body.active !== false, notes: words(body.notes, 500) };
    await store.saveRoutine(department, { ...r, code: old?.code ?? newCode(plan.routines, r) }); return nothing;
  }
  throw new Error('That is not possible here.');
}
/** Finished and cancelled tasks: of the whole department for whoever runs it, otherwise one's own. */
export async function taskHistory(store: TaskStore, { me, people }: Asking, body: Record<string, unknown>): Promise<TaskHistory> {
  const all = me.assign && me.level >= LEADS, page = Number(body.page);
  const { tasks, more } = await store.history({ department: all ? me.department : '', mine: all ? '' : me.id, person: words(body.person, 254), text: words(body.text, 80), page: Number.isInteger(page) && page > 0 && page < 5000 ? page : 0 });
  return { tasks, more, people: only(people, [me.id, ...onTasks(tasks)]) };
}
/** Everything that happened to one task. */
export async function taskEvents(store: TaskStore, { me, people }: Asking, id: unknown): Promise<{ events: TaskEvent[]; people: TaskPerson[] }> {
  const task = Number.isSafeInteger(id) ? await store.get(id as number) : null;
  if (!task || !maySee(task, me, people)) throw new Error('That task is not on your board.');
  const events = await store.events(task.id); return { events, people: only(people, events.flatMap(e => [e.by, e.fromOwner, e.toOwner])) };
}
