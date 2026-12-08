// Two small buttons in the tree's top-left corner, beside the greeting, while the Christmas event
// is on (for the admin while it's tried out, for everyone once it's released):
//
//   - a little Christmas tree: opens the Christmas event (src/components/ChristmasEvent.tsx)
//   - right of it, a task list: opens your progress in a small panel under the buttons. When a
//     task is done and its items aren't claimed yet, a red dot with how many sits on it, and the
//     task has a Claim button. The items are yours once you press it (src/lib/event.ts).
//
// The panel opens only when asked and closes with Escape, a click outside or its × (it doesn't
// stay over the tree).

import { useEffect, useId, useRef, useState } from 'react';
import { isScenery } from '../lib/decor';
import { claimable, claimedTask, taskMeters, type EventItem, type EventProgress, type EventTask, type Meter } from '../lib/event';
import { useLang, type Lang } from '../lib/i18n';
import { ClaimButton, ItemArt, itemName, useEventWords } from './ChristmasEvent';
import './event-buttons.css';

const WORDS = {
  en: {
    tree: 'All Christmas items and tasks',
    tasks: 'Your Christmas tasks',
    tasksReady: (n: number) => `Your Christmas tasks: ${n} ready to claim`,
    close: 'Close',
    loading: 'Counting your days…',
    missing: 'The Christmas event needs a database update before it can count anything.',
    days: (n: number) => `Days logged in: ${n}`,
    today: (n: number) => `Faith notes today: ${n}`,
    ready: (n: number) => (n === 1 ? '1 task is done. Claim its items!' : `${n} tasks are done. Claim their items!`),
    got: (names: string) => `${names}: yours now.`,
    showDecor: 'Put it up in Decorations',
    showCovers: 'Wear it in Profile customization',
    all: 'See every item',
    and: 'and',
    // a task's bars: how many faith notes today, and how many days so far
    notesToday: 'Faith notes today',
    loginDays: 'Days logged in',
    notesDays: (n: number) => `Days with ${n} notes`,
    sundayNotes: (n: number) => (n === 1 ? 'Sunday Service note' : 'Sunday Service notes'),
    count: (have: number, need: number) => `${have} of ${need}`,
  },
  tl: {
    tree: 'Lahat ng pamaskong item at gawain',
    tasks: 'Ang iyong mga pamaskong gawain',
    tasksReady: (n: number) => `Ang iyong mga pamaskong gawain: ${n} ang puwede nang kunin`,
    close: 'Isara',
    loading: 'Binibilang ang iyong mga araw…',
    missing: 'Kailangan muna ng database update ang Pamaskong event bago ito makabilang.',
    days: (n: number) => `Mga araw na nag-log in: ${n}`,
    today: (n: number) => `Tala ng pananampalataya ngayon: ${n}`,
    ready: (n: number) => (n === 1 ? 'Tapos na ang 1 gawain. Kunin ang mga item nito!' : `Tapos na ang ${n} gawain. Kunin ang mga item nila!`),
    got: (names: string) => `${names}: sa iyo na.`,
    showDecor: 'Ilagay sa Mga dekorasyon',
    showCovers: 'Isuot sa I-customize ang profile',
    all: 'Tingnan ang bawat item',
    and: 'at',
    notesToday: 'Tala ng pananampalataya ngayon',
    loginDays: 'Mga araw na nag-log in',
    notesDays: (n: number) => `Mga araw na may ${n} tala`,
    sundayNotes: () => 'Tala ng Sunday Service',
    count: (have: number, need: number) => `${have} sa ${need}`,
  },
} satisfies Record<Lang, unknown>;

/** A little Christmas tree with a star, baubles and a trunk. */
function TreeIcon() {
  return (
    <svg className="evb-icon" viewBox="0 0 11 14" width="20" height="25" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="5" y="0" width="1" height="1" fill="#ffd23f" />
      <rect x="4" y="1" width="3" height="1" fill="#ffd23f" />
      <rect x="5" y="2" width="1" height="1" fill="#3fa65a" />
      <rect x="4" y="3" width="3" height="1" fill="#3fa65a" />
      <rect x="3" y="4" width="5" height="1" fill="#2f8a4a" />
      <rect x="4" y="5" width="3" height="1" fill="#3fa65a" />
      <rect x="3" y="6" width="5" height="1" fill="#2f8a4a" />
      <rect x="2" y="7" width="7" height="1" fill="#3fa65a" />
      <rect x="3" y="8" width="5" height="1" fill="#2f8a4a" />
      <rect x="2" y="9" width="7" height="1" fill="#2f8a4a" />
      <rect x="1" y="10" width="9" height="1" fill="#3fa65a" />
      <rect x="0" y="11" width="11" height="1" fill="#2f8a4a" />
      <rect x="4" y="12" width="3" height="2" fill="#7a4a2a" />
      <rect x="5" y="4" width="1" height="1" fill="#e8342e" />
      <rect x="3" y="7" width="1" height="1" fill="#ffd23f" />
      <rect x="6" y="8" width="1" height="1" fill="#e8342e" />
      <rect x="2" y="10" width="1" height="1" fill="#e8342e" />
      <rect x="7" y="10" width="1" height="1" fill="#ffd23f" />
      <rect x="4" y="11" width="1" height="1" fill="#9fd0ff" />
    </svg>
  );
}

/** A paper list of tasks, two ticked. */
function TasksIcon() {
  return (
    <svg className="evb-icon" viewBox="0 0 12 14" width="21" height="25" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="1" y="1" width="10" height="13" fill="#3b2716" />
      <rect x="2" y="2" width="8" height="11" fill="#f3e4bf" />
      <rect x="4" y="0" width="4" height="2" fill="#8a6a40" />
      <rect x="5" y="0" width="2" height="1" fill="#c9a96a" />
      <rect x="3" y="4" width="1" height="1" fill="#3fa65a" />
      <rect x="4" y="5" width="1" height="1" fill="#3fa65a" />
      <rect x="5" y="4" width="4" height="1" fill="#8a6a40" />
      <rect x="3" y="7" width="1" height="1" fill="#3fa65a" />
      <rect x="4" y="8" width="1" height="1" fill="#3fa65a" />
      <rect x="5" y="7" width="4" height="1" fill="#8a6a40" />
      <rect x="3" y="10" width="2" height="2" fill="#c9a96a" />
      <rect x="6" y="10" width="3" height="1" fill="#8a6a40" />
    </svg>
  );
}

/** Where a claimed item is put to use: Decorations, or Profile customization for a cover. */
export type ShowWhere = 'decor' | 'covers';

export default function EventButtons({
  progress,
  missing,
  onOpenEvent,
  onClaim,
  onShow,
}: {
  /** null while it's being counted */
  progress: EventProgress | null;
  /** the database can't count yet (its update hasn't been run) */
  missing: boolean;
  onOpenEvent(): void;
  /** claims a finished task's items; returns why it couldn't, or null */
  onClaim(task: string): Promise<string | null>;
  /** opens where the items just claimed are used */
  onShow(where: ShowWhere): void;
}) {
  const lang = useLang();
  const w = WORDS[lang];
  const x = useEventWords();
  const ids = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [got, setGot] = useState<EventItem[] | null>(null); // what the last claim gave
  const ready = claimable(progress);

  // Escape or a click outside closes the panel
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const claim = async (task: EventTask) => {
    // a task can win new items after it was claimed: only the new ones are named
    const fresh = task.items.filter((i) => !progress?.owned.includes(i));
    const err = await onClaim(task.id);
    if (!err) setGot(fresh);
    return err;
  };

  const days = progress?.days ?? [];
  const loggedIn = days.filter((d) => d.login && progress && d.day >= progress.from && d.day <= progress.until).length;
  const today = days.find((d) => d.day === progress?.today);
  // ready to claim first, then the ones under way, then the ones claimed
  const order = (t: EventTask) => (!progress ? 1 : ready.includes(t) ? 0 : claimedTask(t, progress.owned) ? 2 : 1);
  const tasks = [...(progress?.tasks ?? [])].sort((a, b) => order(a) - order(b));
  const names = (items: EventItem[]) => {
    const list = items.map((i) => itemName(x, i));
    return list.length > 1 ? `${list.slice(0, -1).join(', ')} ${w.and} ${list[list.length - 1]}` : (list[0] ?? '');
  };
  const gotDecor = got?.some((i) => !i.startsWith('cover_'));
  const gotCover = got?.some((i) => i.startsWith('cover_'));

  return (
    <div ref={root} className="evb">
      <button type="button" className="evb-btn evb-tree" aria-label={w.tree} title={w.tree} onClick={onOpenEvent}>
        <TreeIcon />
      </button>
      <button
        type="button"
        className={`evb-btn evb-tasks ${open ? 'is-on' : ''}`}
        aria-label={ready.length ? w.tasksReady(ready.length) : w.tasks}
        title={w.tasks}
        aria-expanded={open}
        aria-controls={`${ids}-panel`}
        onClick={() => {
          setOpen((o) => !o);
          setGot(null);
        }}
      >
        <TasksIcon />
        {ready.length > 0 && (
          <span className="evb-dot" aria-hidden="true">
            {ready.length}
          </span>
        )}
      </button>

      {open && (
        <div ref={panel} id={`${ids}-panel`} className="evb-panel" role="dialog" aria-labelledby={`${ids}-title`} tabIndex={-1}>
          <div className="evb-head">
            <h2 id={`${ids}-title`} className="evb-title">
              {w.tasks}
            </h2>
            <button type="button" className="evb-x" aria-label={w.close} onClick={() => setOpen(false)}>
              ×
            </button>
          </div>

          {missing ? (
            <p className="evb-note">{w.missing}</p>
          ) : !progress ? (
            <p className="evb-note">{w.loading}</p>
          ) : (
            <>
              <p className="evb-tally">
                <span>{w.days(loggedIn)}</span>
                <span>{w.today(today?.notes ?? 0)}</span>
              </p>
              {got && (
                <div className="evb-got" role="status">
                  <p>✓ {w.got(names(got))}</p>
                  {gotDecor && (
                    <button type="button" className="btn btn-small" onClick={() => { setOpen(false); onShow('decor'); }}>
                      {w.showDecor}
                    </button>
                  )}
                  {gotCover && (
                    <button type="button" className="btn btn-small" onClick={() => { setOpen(false); onShow('covers'); }}>
                      {w.showCovers}
                    </button>
                  )}
                </div>
              )}
              {ready.length > 0 && !got && <p className="evb-ready">{w.ready(ready.length)}</p>}
            </>
          )}

          <ol className="evb-list">
            {tasks.map((task) => {
              const m = progress ? taskMeters(task, progress) : null;
              const claimed = !!progress && claimedTask(task, progress.owned);
              const isReady = ready.includes(task);
              // its bars: a login task counts days; a faith-notes task counts today's notes too,
              // and its days when it needs more than one; a task that asks for Sunday Service
              // notes has a bar for those as well
              const meters: { kind: 'today' | 'days' | 'sundays'; label: string; m: Meter }[] = !m
                ? []
                : [
                    ...(task.kind === 'login'
                      ? [{ kind: 'days' as const, label: w.loginDays, m: m.days }]
                      : [
                          ...(m.today ? [{ kind: 'today' as const, label: w.notesToday, m: m.today }] : []),
                          ...(task.days > 1 || !m.today ? [{ kind: 'days' as const, label: w.notesDays(task.notes), m: m.days }] : []),
                        ]),
                    ...(m.sundays ? [{ kind: 'sundays' as const, label: w.sundayNotes(m.sundays.need), m: m.sundays }] : []),
                  ];
              return (
                <li key={task.id} className={`evb-task is-${task.rarity} ${isReady ? 'is-ready' : ''} ${claimed ? 'is-claimed' : ''}`}>
                  <div className="evb-task-top">
                    <span className={`xev-rarity is-${task.rarity}`}>{x.rarity[task.rarity]}</span>
                    <span className="evb-task-name">{x.task(task)}</span>
                  </div>
                  <div className="evb-task-row">
                    <span className="evb-items">
                      {task.items.map((item) => (
                        <span key={item} className={`evb-item ${item.startsWith('cover_') ? 'is-cover' : isScenery(item.replace(/^christmas_/, '')) ? 'is-scenery' : ''}`} title={itemName(x, item)}>
                          <ItemArt item={item} />
                        </span>
                      ))}
                    </span>
                    {isReady ? (
                      <ClaimButton task={task} onClaim={() => claim(task)} className="btn-small" />
                    ) : (
                      claimed && <span className="evb-state">✓ {x.claimed}</span>
                    )}
                  </div>
                  {!claimed && !isReady && (
                    <div className="evb-meters">
                      {meters.map(({ kind, label, m: { have, need } }) => (
                        <div key={kind} className={`evb-meter is-${kind}`}>
                          <span className="evb-meter-label">{label}</span>
                          <span className="evb-meter-count">{w.count(have, need)}</span>
                          <div className="evb-bar" role="progressbar" aria-label={`${x.task(task)}: ${label}`} aria-valuemin={0} aria-valuemax={need} aria-valuenow={have}>
                            <span style={{ width: `${(100 * have) / need}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            className="btn btn-small evb-all"
            onClick={() => {
              setOpen(false);
              onOpenEvent();
            }}
          >
            {w.all}
          </button>
        </div>
      )}
    </div>
  );
}
