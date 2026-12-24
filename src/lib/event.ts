// The Christmas event (December 2026): members win the Christmas items by doing tasks: coming back
// on a few days for the common ones, many faith notes a day for the rare and legendary ones. There
// are no points to spend and no shop. Once a task is done, its items wait to be claimed: a red dot
// on the tasks button beside the tree (src/components/EventButtons.tsx) says so, and Claim there
// or on the event page makes them yours, for good. The database checks the task again before it
// gives anything (claim_task, supabase/migrations/20261201000001_event_claims.sql).
//
// The database counts the days (supabase/migrations/20261201000000_christmas_event.sql): a day the
// member opens the app (a check-in), and how many faith notes arrived that day. It never reads a
// note. A faith note is one the app gives more than OFF_TOPIC_POINTS. Days don't need to be in a
// row, and a day runs midnight to midnight (Philippine time on the server). Trial mode counts the
// same way on the device.
//
// The event has no end date: it stays on until the admin ends it ("End the event" on its page, the
// release 'christmas_ended', supabase/migrations/20261224000000_end_christmas_event.sql). Then the
// tasks and Claim go, and what's been claimed stays: the claimed items are always loaded.
//
// The admin has every item, always. A member has an item once it's released (the admin's switch,
// src/lib/releases.ts) AND they've won it. Nothing here is released by itself.

import { OFF_TOPIC_POINTS } from './analyze';
import type { Release } from './releases';
import type { CoverId } from './covers';

export type DecoItem =
  | 'christmas_lights'
  | 'christmas_balls'
  | 'christmas_star'
  | 'christmas_canes'
  | 'christmas_lanterns'
  | 'christmas_snowman'
  | 'christmas_gifts'
  | 'christmas_snowfield';
export type CoverItem = `cover_${CoverId}`;
export type EventItem = DecoItem | CoverItem;
export type TaskRarity = 'common' | 'rare' | 'legendary';

export interface EventTask {
  id: string;
  /** login: open the app on `days` days; notes: write `notes` faith notes a day on `days` days */
  kind: 'login' | 'notes';
  days: number;
  notes: number;
  /** and also a Sunday Service note on this many Sundays (a faith note written on a Sunday) */
  sundays?: number;
  rarity: TaskRarity;
  items: EventItem[];
}

/** The event's first day, and a last one far away: the admin ends it, not a date. */
export const EVENT_FROM = '2026-12-01';
export const EVENT_UNTIL = '2099-12-31';
/** The last day the database had before the update that lets the admin end the event (it stops counting days after it). */
export const OLD_EVENT_UNTIL = '2026-12-26';

/**
 * The tasks, easiest first (the database keeps its own copy, which the admin can change; the app
 * shows the database's when it has them). The parol, when it's built, joins the 5-notes task.
 * The last two are two rounds of the same thing, each winning two legendary covers: 7 days logged in
 * and a Sunday Service note, then the same again (14 days and 2 Sundays in all).
 */
export const TASKS: EventTask[] = [
  { id: 'login_1', kind: 'login', days: 1, notes: 0, rarity: 'common', items: ['christmas_snowfield', 'christmas_balls'] },
  { id: 'login_2', kind: 'login', days: 2, notes: 0, rarity: 'common', items: ['christmas_canes', 'cover_gifts'] },
  { id: 'login_5', kind: 'login', days: 5, notes: 0, rarity: 'common', items: ['christmas_lanterns', 'christmas_gifts', 'cover_snowman'] },
  { id: 'notes_3x1', kind: 'notes', days: 1, notes: 3, rarity: 'rare', items: ['christmas_snowman'] },
  { id: 'notes_5x1', kind: 'notes', days: 1, notes: 5, rarity: 'rare', items: ['christmas_star', 'cover_tree'] },
  { id: 'notes_5x2', kind: 'notes', days: 2, notes: 5, rarity: 'rare', items: ['cover_cat'] },
  { id: 'notes_7x2', kind: 'notes', days: 2, notes: 7, rarity: 'legendary', items: ['christmas_lights'] },
  { id: 'notes_7x3', kind: 'notes', days: 3, notes: 7, rarity: 'legendary', items: ['cover_star'] },
  { id: 'login_15', kind: 'login', days: 15, notes: 0, rarity: 'legendary', items: ['cover_waving'] },
  { id: 'login_7_sunday', kind: 'login', days: 7, notes: 0, sundays: 1, rarity: 'legendary', items: ['cover_david', 'cover_jesus'] },
  { id: 'login_14_sunday', kind: 'login', days: 14, notes: 0, sundays: 2, rarity: 'legendary', items: ['cover_aurora', 'cover_bible'] },
];

const DECO_ITEMS: DecoItem[] = [
  'christmas_lights',
  'christmas_balls',
  'christmas_star',
  'christmas_canes',
  'christmas_lanterns',
  'christmas_snowman',
  'christmas_gifts',
  'christmas_snowfield',
];
export const isEventItem = (v: unknown): v is EventItem =>
  typeof v === 'string' && (DECO_ITEMS.includes(v as DecoItem) || /^cover_[a-z]+$/.test(v));

/** The release switch an item waits for: each decoration has its own, the covers share one. */
export const releaseOf = (item: EventItem): Release => (item.startsWith('cover_') ? 'profile_covers' : (item as DecoItem));
export const coverItem = (c: CoverId): CoverItem => `cover_${c}`;

/** One day of the event, for one member. */
export interface EventDay {
  day: string; // YYYY-MM-DD
  /** opened the app (or wrote a note) that day */
  login: boolean;
  /** faith notes that arrived that day */
  notes: number;
}

export interface EventProgress {
  tasks: EventTask[];
  days: EventDay[];
  /** what they've claimed (kept even if a task's numbers change later) */
  owned: EventItem[];
  /** the event's first and last days, and today, by the counting clock */
  from: string;
  until: string;
  today: string;
}

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A count toward a number: `have` of `need` (have never more than need). */
export interface Meter {
  have: number;
  need: number;
}

/** A YYYY-MM-DD day is a Sunday. */
export const isSunday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() === 0;

/**
 * A Sunday Service note: a faith note written on a Sunday. Notes are sealed, so neither the app's
 * server nor the admin can read one; the day and the count are all there is to go on.
 */
export const hasServiceNote = (d: EventDay) => isSunday(d.day) && d.notes >= 1;

/**
 * How far a member has got with a task: the days (have of need), and for a task that also asks
 * for Sunday Service notes, the Sundays with one. It's done when both are.
 */
export function taskProgress(t: EventTask, days: EventDay[], from = EVENT_FROM, until = EVENT_UNTIL) {
  const inside = days.filter((d) => d.day >= from && d.day <= until);
  const have = t.kind === 'login' ? inside.filter((d) => d.login).length : inside.filter((d) => d.notes >= t.notes).length;
  const sundays: Meter | null = t.sundays ? { have: Math.min(inside.filter(hasServiceNote).length, t.sundays), need: t.sundays } : null;
  return { have: Math.min(have, t.days), need: t.days, sundays, done: have >= t.days && (!sundays || sundays.have >= sundays.need) };
}

/**
 * A task's progress as its bars show it, so it fills as you go:
 *  - days: the days counted so far (a day logged in; for a faith-notes task, a day with enough)
 *  - today: for a faith-notes task, the faith notes written today toward that day's number
 *    (null for a login task, and outside the event's days)
 *  - sundays: for a task that asks for Sunday Service notes, the Sundays with one (else null)
 */
export function taskMeters(
  t: EventTask,
  p: Pick<EventProgress, 'days' | 'from' | 'until' | 'today'>,
): { days: Meter; today: Meter | null; sundays: Meter | null } {
  const { have, need, sundays } = taskProgress(t, p.days, p.from, p.until);
  const days = { have, need };
  if (t.kind !== 'notes' || p.today < p.from || p.today > p.until) return { days, today: null, sundays };
  const notes = p.days.find((d) => d.day === p.today)?.notes ?? 0;
  return { days, today: { have: Math.min(notes, t.notes), need: t.notes }, sundays };
}

/** What the tasks done so far have won (claimed or not). */
export function wonBy(tasks: EventTask[], days: EventDay[], from = EVENT_FROM, until = EVENT_UNTIL): EventItem[] {
  return [...new Set(tasks.filter((t) => taskProgress(t, days, from, until).done).flatMap((t) => t.items))];
}

/** A task's items are all claimed (a task with no items counts as claimed). */
export const claimedTask = (t: EventTask, owned: readonly EventItem[]) => t.items.every((i) => owned.includes(i));

/** The tasks that are done but not claimed yet: each one waits for its Claim button. */
export const claimable = (p: EventProgress | null): EventTask[] =>
  p ? p.tasks.filter((t) => !claimedTask(t, p.owned) && taskProgress(t, p.days, p.from, p.until).done) : [];

/** The task that wins an item (the first one, if several do). */
export const taskFor = (tasks: EventTask[], item: EventItem) => tasks.find((t) => t.items.includes(item)) ?? null;

/**
 * The event's days from notes and check-ins kept on this device (trial mode): a day with a note
 * counts as a day logged in, and a note over OFF_TOPIC_POINTS as a faith note.
 */
export function daysFrom(notes: { created_at: string; points: number }[], checkIns: string[]): EventDay[] {
  const byDay = new Map<string, EventDay>();
  const get = (day: string) => byDay.get(day) ?? byDay.set(day, { day, login: false, notes: 0 }).get(day)!;
  for (const day of checkIns) get(day).login = true;
  for (const n of notes) {
    const d = get(dayOf(new Date(n.created_at)));
    d.login = true;
    if (n.points > OFF_TOPIC_POINTS) d.notes++;
  }
  return [...byDay.values()].filter((d) => d.day >= EVENT_FROM && d.day <= EVENT_UNTIL).sort((a, b) => a.day.localeCompare(b.day));
}

/** The event is on today (from its first day to its last). */
export const eventOn = (now = new Date()) => dayOf(now) >= EVENT_FROM && dayOf(now) <= EVENT_UNTIL;

export const noProgress = (now = new Date()): EventProgress => ({ tasks: TASKS, days: [], owned: [], from: EVENT_FROM, until: EVENT_UNTIL, today: dayOf(now) });
