import { NotAllowed } from './company.js';
import { clash, dayOf, daysText, hoursText, readSchedule, stateOf, worksAround, countsOn, hasDays, type Cover, type NewSchedule, type Schedule } from './shifts.js';
import { passOnShift, type Asking, type TaskStore } from './task-board.js';
import { isBelow, LEADS, type TaskActor, type TaskMessage, type TaskPerson } from './tasks.js';
/** Everything that can be asked of the schedules: the same for the office server and the local preview. */
const everywhere = (a: TaskActor) => a.role === 'owner' || a.wide === true && a.level >= 2;
/** Everyone sees the schedules of their own department; whoever is there for the whole company sees all of them. */
export const seesSchedule = (a: TaskActor, p: TaskPerson) => p.id === a.id || everywhere(a) || a.department !== '' && a.department === p.department;
/** Whoever is above somebody sets their hours. One's own only when running the department. */
export const maySchedule = (a: TaskActor, p: TaskPerson) => a.assign && (p.id === a.id ? a.level >= LEADS : a.role === 'owner' || (everywhere(a) ? p.level < a.level : isBelow(a, p)));
export type Attendance = 'available' | 'busy' | 'away';
export type SchedulePerson = TaskPerson & {/** In the office right now, and how. */here: Attendance | null };
export type ScheduleView = { me: TaskActor; departments: { id: string; name: string }[]; people: SchedulePerson[]; schedules: Schedule[]; covers: Cover[];/** Whose schedule I may set. */may: string[] };
export type Online = ReadonlyMap<string, Attendance>;
export async function scheduleView(store: TaskStore, { me, people }: Asking, online: Online): Promise<ScheduleView> {
  const seen = people.filter(p => seesSchedule(me, p)), ids = new Set(seen.map(p => p.id)), departments = (await store.departments()).filter(d => seen.some(p => p.department === d.id));
  // Why somebody is away is not everybody's business.
  const covers = (await Promise.all(departments.map(d => store.plan(d.id)))).flatMap(p => p.covers).filter(c => c.active && ids.has(c.original) && ids.has(c.covering)).map(c => ({ ...c, reason: '' }));
  return { me, departments, covers, people: seen.map(p => ({ ...p, here: online.get(p.id) ?? null })), schedules: (await store.schedules()).filter(s => ids.has(s.person)), may: seen.filter(p => maySchedule(me, p)).map(p => p.id) };
}
const MOST = 60;
/** One change. Several people, or a whole file, at once: all of it or nothing. */
export async function updateSchedule(store: TaskStore, asking: Asking, body: Record<string, unknown>, now = Date.now()): Promise<{ boards: Set<string>; tell: TaskMessage[] }> {
  const { me, people } = asking, all = await store.schedules(), today = dayOf(now), touched = new Set<string>(), tell: TaskMessage[] = [];
  const person = (id: unknown) => { const p = people.find(p => p.id === id); if (!p || !seesSchedule(me, p)) throw new Error('Choose someone from the list.'); if (!maySchedule(me, p)) throw new NotAllowed(p.id === me.id ? 'Your own schedule is set by whoever runs your department.' : `You cannot set the schedule of ${p.name}.`); return p; };
  const fits = (s: NewSchedule, others: readonly NewSchedule[]) => { const other = others.find(o => clash(s, o)); if (other) throw new Error(`${people.find(p => p.id === s.person)?.name} already has ${s.temporary ? 'a temporary' : 'a'} schedule on some of those days: ${daysText(other.days)}${hasDays(other) ? `, ${hoursText(other)}` : ''}. ${s.temporary ? 'Change that one instead.' : 'Change that one, or make this one temporary.'}`); };
  const said = (s: NewSchedule) => `${daysText(s.days)}${hasDays(s) ? `, ${hoursText(s)}` : ''}`;
  const save = async (s: NewSchedule & { id?: number }) => { await store.saveSchedule(s, me.id); touched.add(s.person); };
  if (body.action === 'add') {
    const rows = Array.isArray(body.rows) ? body.rows as Record<string, unknown>[] : [body], made: NewSchedule[] = [];
    if (!rows.length || rows.length > 300 || rows.some(r => !r || typeof r !== 'object')) throw new Error('There is nothing to add.');
    for (const row of rows) {
      const who = Array.isArray(row.people) ? [...new Set(row.people)] : []; if (!who.length) throw new Error('Choose at least one person.'); if (who.length > MOST) throw new Error(`Choose ${MOST} people at most.`);
      for (const id of who) { const s = readSchedule(row, person(id).id, today); fits(s, [...all, ...made]); made.push(s); }
    }
    if (all.length + made.length > 3000) throw new Error('There are too many schedules. Remove old ones first.');
    for (const s of made) { await save(s); tell.push({ to: s.person, text: `Your ${s.temporary ? 'temporary ' : ''}schedule: ${said(s)}.` }); }
  } else {
    const old = all.find(s => s.id === body.id); if (!old || !people.some(p => p.id === old.person && seesSchedule(me, p))) throw new Error('That schedule is no longer there.'); person(old.person);
    const others = all.filter(s => s.id !== old.id);
    if (body.action === 'edit') { const s = readSchedule(body, old.person, today, old); fits(s, others); await save({ ...s, id: old.id }); tell.push({ to: s.person, text: `Your schedule changed: ${said(s)}.` }); }
    else if (body.action === 'pause') await save({ ...old, paused: true });
    else if (body.action === 'resume') { const s = { ...old, paused: false }; fits(s, others); await save(s); }
    else if (body.action === 'remove') { await store.removeSchedule(old.id); touched.add(old.person); }
    else throw new Error('That is not possible here.');
  }
  const boards = new Set(touched);
  for (const d of new Set([...touched].flatMap(id => people.find(p => p.id === id)?.department || []))) (await passOnShift(store, asking, d, now)).forEach(b => boards.add(b));
  return { boards, tell: [...new Map(tell.filter(m => m.to !== me.id).map(m => [m.to, m])).values()] };
}

/** Where somebody stands right now. */
export type Standing = 'in' | 'missing' | 'later' | 'done' | 'off' | 'free' | 'none';
export type Row = { person: SchedulePerson; standing: Standing;/** Of the work it is about: running, still to come today, or just over. */start?: number; end?: number; instead?: string;/** Here outside their hours. */extra?: boolean };
/** Who is in, who should be, and who is not expected. */
export function whoIsIn(v: Pick<ScheduleView, 'people' | 'schedules' | 'covers'>, now = Date.now()): Row[] {
  const today = dayOf(now), works = worksAround(v, today).sort((a, b) => a.start - b.start);
  return v.people.map((person): Row => {
    const its = works.filter(w => w.person === person.id), running = its.find(w => w.start <= now && now < w.end), next = its.find(w => w.start > now && dayOf(w.start) === today), past = its.filter(w => w.end <= now && dayOf(w.end - 1) === today).at(-1), w = running ?? next ?? past;
    const about = w ? { start: w.start, end: w.end, ...w.instead ? { instead: w.instead } : {} } : {}, mine = v.schedules.filter(s => s.person === person.id && stateOf(s, today) !== 'ended'), counts = countsOn(v.schedules, person.id, today);
    if (person.here) return { person, standing: 'in', ...about, ...!running && mine.length && (!counts.length || counts.some(hasDays)) ? { extra: true } : {} };
    return { person, standing: running ? 'missing' : next ? 'later' : past ? 'done' : !mine.length ? 'none' : counts.length && !counts.some(hasDays) ? 'free' : 'off', ...about };
  });
}
