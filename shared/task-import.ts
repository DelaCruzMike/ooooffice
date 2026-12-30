import { HANDOFF_REASONS, isClosed, PRIORITIES, STATUSES, SYSTEM, type Task, type TaskEvent } from './tasks.js';
import { dayOf, SHIFT_NAMES, validDate, type Cover, type Routine } from './shifts.js';
import { deskOf, type Asking, type TaskLog, type TaskStore } from './task-board.js';
import { NotAllowed } from './company.js';
/**
 * Tasks a team had somewhere else, brought in with everything that happened to them. An owner picks one file; the page
 * sends it in parts (server/index.ts allows 200 kB at a time). The shifts and recurring tasks go last, so that nothing of
 * the running shift is made a second time.
 */
export type OldTask = Omit<Task, 'department' | 'version'> & { events: TaskEvent[] };
/** Where they come from, a week was seven letters from Sunday on: M morning, N night, - off. */
export type RotaLine = { person: string; week: string };
const validWeek = (v: unknown): v is string => typeof v === 'string' && /^[MN-]{7}$/.test(v), HOURS = [['M', 540, 1260], ['N', 1260, 540]] as const;
export type OldPlan = { routines: Routine[]; rota: RotaLine[]; covers: Omit<Cover, 'id'>[] };
export type TaskFile = { format: 'ooooffice-tasks'; department: string; people: { id: string; name: string; role: string }[]; tasks: OldTask[] } & OldPlan;
export type Brought = { added: number; known: number };
/** New tasks are numbered from 10001; numbers below keep what the tasks were called before. */
export const OLD_NUMBERS = 10000, PART = 100;
const text = (v: unknown, limit: number) => typeof v === 'string' ? v.slice(0, limit) : '';
const list = (v: unknown, most: number): Record<string, unknown>[] => { if (v === undefined) return []; if (!Array.isArray(v) || v.length > most || v.some(x => !x || typeof x !== 'object')) throw new Error('This file cannot be read.'); return v; };
/** What is in a file somebody picked. */
export function readTaskFile(content: string): TaskFile {
  let f: TaskFile; try { f = JSON.parse(content); } catch { throw new Error('This is not a file with tasks.'); }
  if (f?.format !== 'ooooffice-tasks' || typeof f.department !== 'string' || ![f.people, f.tasks, f.routines, f.rota, f.covers].every(Array.isArray)) throw new Error('This is not a file with tasks.');
  return f;
}
/** The parts in which a file is sent. */
export function partsOf(f: TaskFile): Record<string, unknown>[] {
  const { department, people, tasks, routines, rota, covers } = f, parts: Record<string, unknown>[] = [];
  let some: OldTask[] = [], size = 0; const send = () => { if (some.length) parts.push({ department, people, tasks: some }); some = []; size = 0; };
  for (const t of tasks) { const n = new TextEncoder().encode(JSON.stringify(t)).length; if (some.length === PART || size + n > 150000) send(); some.push(t); size += n; }
  send();
  return [...parts, { department, people, routines, rota, covers }];
}
/** One part. Whatever is already in the office stays as it is, so the same file can be sent again. */
export async function bringTasks(store: TaskStore, { me, people }: Asking, body: Record<string, unknown>): Promise<Brought & { boards: Set<string> }> {
  if (me.role !== 'owner') throw new NotAllowed('Only an owner can bring in tasks from elsewhere.');
  const { department, plan } = await deskOf(store, me, body.department), members = new Set(people.map(p => p.id)), names = list(body.people, 500);
  if (!department) throw new Error('Choose a department first.');
  const person = (v: unknown) => { if (typeof v === 'string' && (v === SYSTEM || members.has(v))) return v; const known = names.find(n => n.id === v); throw new Error(`${text(known?.name, 60) || 'Somebody in this file'} is not in your company yet. Let them in first, then try again.`); };
  const maybe = (v: unknown) => v === null || v === undefined ? null : person(v);
  const at = (v: unknown) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; if (!Number.isFinite(t)) throw new Error('A date in this file cannot be read.'); return new Date(t).toISOString(); };
  const when = (v: unknown) => v === null || v === undefined ? null : at(v);
  const status = (v: unknown) => { const s = STATUSES.find(s => s === v); if (!s) throw new Error('This file cannot be read.'); return s; };
  const tasks: Task[] = [], events: (TaskLog & { at: string })[] = [];
  for (const t of list(body.tasks, PART)) {
    const id = Number(t.id), title = text(t.title, 140).trim(), recurring = t.recurring === null || t.recurring === undefined ? null : text(t.recurring, 80);
    if (!Number.isInteger(id) || id < 1 || id > OLD_NUMBERS || !title || recurring === '') throw new Error('A task in this file cannot be read.');
    const task: Task = {
      id, title, recurring, department, version: 1, details: text(t.details, 4000), priority: PRIORITIES.find(p => p === t.priority) ?? 'Normal', status: status(t.status),
      createdBy: person(t.createdBy), primaryOwner: person(t.primaryOwner), owner: person(t.owner), nextOwner: maybe(t.nextOwner), deadline: when(t.deadline),
      proof: /^https:\/\/\S+$/.test(text(t.proof, 2048)) ? text(t.proof, 2048) : '', note: text(t.note, 2000), handoffReason: HANDOFF_REASONS.find(r => r === t.handoffReason) ?? '', handoffNotes: text(t.handoffNotes, 2000),
      createdAt: at(t.createdAt), updatedAt: at(t.updatedAt), updatedBy: person(t.updatedBy), lastAction: text(t.lastAction, 20) || 'create',
      completedBy: maybe(t.completedBy), completedAt: when(t.completedAt), verifiedBy: maybe(t.verifiedBy), verifiedAt: when(t.verifiedAt),
    };
    if (task.owner === SYSTEM || (task.status === 'For Handoff') !== (task.nextOwner !== null)) throw new Error('A task in this file cannot be read.');
    tasks.push(task);
    for (const e of list(t.events, 100)) events.push({ taskId: id, at: at(e.at), by: person(e.by), action: text(e.action, 20), fromStatus: e.fromStatus ? status(e.fromStatus) : null, toStatus: status(e.toStatus), fromOwner: maybe(e.fromOwner), toOwner: person(e.toOwner), notes: text(e.notes, 4500) });
  }
  const added = await store.bring(tasks, events);
  for (const r of list(body.routines, 300) as unknown as Routine[]) {
    if (plan.routines.some(x => x.code === r.code)) continue;
    const monthly = r.frequency === 'Monthly';
    if (!/^[A-Z0-9-]{1,40}$/.test(r.code) || !text(r.title, 140).trim() || !SHIFT_NAMES.includes(r.shift) || !Number.isInteger(r.due) || r.due < 0 || r.due > 1439 || (r.due >= 540 && r.due < 1260) !== (r.shift === 'Morning') || (monthly && !(Number.isInteger(r.day) && r.day! >= 1 && r.day! <= 31))) throw new Error('A recurring task in this file cannot be read.');
    await store.saveRoutine(department, { code: r.code, title: text(r.title, 140).trim(), details: text(r.details, 4000), frequency: monthly ? 'Monthly' : 'Daily', shift: r.shift, priority: PRIORITIES.find(p => p === r.priority) ?? 'Normal', due: r.due, day: monthly ? r.day : null, active: r.active !== false, notes: text(r.notes, 500), role: text(r.role, 40), startsOn: validDate(r.startsOn) ? r.startsOn : null });
  }
  const own = (v: unknown) => { const id = person(v); if (people.find(p => p.id === id)?.department !== department) throw new Error(`${people.find(p => p.id === id)?.name || 'Somebody'} works a shift in this file, but is not in this department.`); return id; };
  for (const r of list(body.rota, 200)) { if (!validWeek(r.week)) throw new Error('A shift in this file cannot be read.'); const id = own(r.person); if (plan.schedules.some(x => x.person === id)) continue;
    for (const [letter, start, end] of HOURS) if ((r.week as string).includes(letter)) await store.saveSchedule({ person: id, from: dayOf(Date.now() - 86400000), until: null, start, end, days: [...r.week as string].map(l => l === letter ? '1' : '0').join(''), temporary: false, paused: false }, me.id); }
  for (const c of list(body.covers, 1000)) {
    const shift = SHIFT_NAMES.find(s => s === c.shift), reason = text(c.reason, 500).trim(), original = own(c.original), covering = own(c.covering); if (!validDate(c.date) || !shift || !reason || original === covering) throw new Error('A cover in this file cannot be read.');
    if (!plan.covers.some(x => x.date === c.date && x.shift === shift && x.original === original && x.covering === covering)) await store.addCover(department, { date: c.date, shift, original, covering, reason, active: c.active !== false }, me.id);
  }
  // At the end everybody's board is new; before that only the page that sends it is waiting.
  return { added, known: tasks.length - added, boards: new Set(body.rota === undefined ? [] : [...tasks.filter(t => !isClosed(t)).map(t => t.owner), ...members]) };
}
