// The Christmas event (src/lib/event.ts): the teaser's items revealed, each under the task that
// wins it, with how far you've got. A finished task has a Claim button: its items are yours once
// you press it (the tasks button beside the tree has the same, src/components/EventButtons.tsx). Once the admin releases the event it takes the teaser's place:
// it opens by itself once for each member (src/lib/christmas.ts) and from Menu → More. The admin
// can open it before that (to try it out) and has the "Release everything" button here: one press
// gives every member the event, all the Christmas decorations, Starlight, the profile covers and the
// update notices at once (src/lib/releases.ts EVENT_RELEASES). Nothing is released until they press it.
// Starlight (src/components/Starlight.tsx) has its own section here, above the tasks, for whoever has
// it. It stays after Christmas, so "Take everything back" leaves it: its own switch turns it off.
// The event stays on until the admin presses "End the event" here (the release 'christmas_ended'): the
// tasks and Claim go for everyone, and members keep every item they've claimed.

import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { isScenery } from '../lib/decor';
import { COVERS, type CoverId } from '../lib/covers';
import { OLD_EVENT_UNTIL, claimedTask, taskProgress, type DecoItem, type EventItem, type EventProgress, type EventTask, type TaskRarity } from '../lib/event';
import { useLang, useT, type Lang } from '../lib/i18n';
import { EVENT_RELEASES, EVENT_TAKE_BACK, type Release } from '../lib/releases';
import type { Starlight } from '../lib/starlight';
import { CANE_BIG, CANE_PAL, GIFTS, GIFTS_PAL, LANTERN_BIG, LANTERN_PAL, SNOWMAN, SNOWMAN_PAL, STAR_BIG, STAR_PAL, artSize, type Art, type ArtPal } from '../scene/decor-art';
import { SNOWFIELD, SNOWFIELD_PAL } from '../scene/snowfield-art';
import { Snow } from './ChristmasTeaser';
import { Cover } from './Cover';
import { StarEventSection } from './Starlight';
import './christmas-event.css';

const WORDS = {
  en: {
    menu: 'Christmas event',
    kicker: 'Christmas event · from December 1',
    title: 'Christmas has come to Rooted',
    lead: 'Every item is revealed. Win decorations for your tree and covers for your profile: come back on a few days for the common ones, and write many faith notes in a day for the rare and legendary ones.',
    testing: 'Testing · only you can see this',
    startsOn: (d: string) => `It starts on ${d}. Your days count from then.`,
    tasksTitle: 'Christmas tasks',
    tasksLead: 'When a task is done, press Claim to get its items. They stay yours.',
    yourDays: (n: number) => `Days you’ve logged in: ${n}`,
    today: (n: number) => `Faith notes today: ${n}`,
    adminHas: 'As the admin, you already have every item. Your own days still count here.',
    loading: 'Counting your days…',
    missing: 'The Christmas event needs a database update before it can count anything.',
    rarity: { common: 'Common', rare: 'Rare', legendary: 'Legendary' } satisfies Record<TaskRarity, string>,
    task: (t: EventTask) =>
      (t.kind === 'login'
        ? `Log in on ${t.days} ${t.days === 1 ? 'day' : 'days'}`
        : t.days === 1
          ? `Write ${t.notes} faith notes in one day`
          : `Write ${t.notes} faith notes a day on ${t.days} days`) +
      (t.sundays ? ` and write ${t.sundays} Sunday Service ${t.sundays === 1 ? 'note' : 'notes'}` : ''),
    days: (have: number, need: number) => `${have} of ${need} ${need === 1 ? 'day' : 'days'}`,
    todayNotes: (k: number, n: number) => `Today: ${Math.min(k, n)} of ${n} notes`,
    sundayNotes: (have: number, need: number) => `Sunday Service ${need === 1 ? 'note' : 'notes'}: ${have} of ${need}`,
    won: 'Won',
    claim: 'Claim',
    claiming: 'Claiming…',
    claimed: 'Claimed',
    claimName: (task: string) => `Claim: ${task}`,
    ready: 'Done · ready to claim',
    deco: 'Decoration',
    scenery: 'Scenery',
    cover: 'Profile cover',
    moves: 'Moves',
    items: {
      christmas_lights: 'Christmas lights',
      christmas_balls: 'Christmas balls',
      christmas_star: 'Star',
      christmas_canes: 'Candy canes',
      christmas_lanterns: 'Lanterns',
      christmas_snowman: 'Snowman',
      christmas_gifts: 'Gifts',
      christmas_snowfield: 'Snowy plain',
    } satisfies Record<DecoItem, string>,
    covers: {
      gifts: 'Gifts',
      snowman: 'Snowman',
      tree: 'Christmas tree',
      cat: 'Cat with a gift',
      star: 'Shooting star',
      waving: 'Waving snowman',
      david: 'David and Goliath',
      jesus: 'Jesus and the candy canes',
      aurora: 'Northern lights',
      bible: 'Holy Bible',
    } satisfies Record<CoverId, string>,
    rulesTitle: 'How it counts',
    rules: [
      'A day you open Rooted counts as a day logged in, and so does a day you write a note.',
      'A faith note is one Rooted gives more than 2 points, so a quick hello doesn’t count.',
      'A Sunday Service note is a faith note you write on a Sunday, about the service.',
      'The days don’t need to be in a row. A day runs from midnight to midnight.',
      'Claim what you’ve won before the event ends. What you claim stays yours, even after it ends.',
    ],
    admin: 'Admin',
    releaseTitle: 'Release the Christmas event',
    statusNone: 'Not released: only you have the Christmas items, and members still see the teaser.',
    statusSome: (n: number, all: number) => `${n} of ${all} parts released. The rest is still only yours.`,
    statusAll: 'Released to everyone: members are winning the items by the tasks.',
    statusEnded: 'Released to everyone. The event has ended, and members keep the items they claimed.',
    releaseBtn: 'Release everything…',
    releaseAsk:
      'This gives every member, at once: the Christmas event and its tasks, all seven decorations, Starlight, Profile customization with its covers, and the update notices. This page opens by itself for each of them. They still win each item by its task.',
    releaseYes: 'Release to everyone',
    takeBtn: 'Take everything back…',
    takeAsk: 'Everything goes back to only you: members lose the event, its items and the update notice until you release again. Their days and what they’ve won are kept. Starlight stays as it is: turn it on or off with its own switch, in the star beside the greeting. To finish the event and let members keep their items, press End the event instead.',
    takeYes: 'Take it all back',
    cancel: 'Cancel',
    saving: 'Saving…',
    needsDb: 'Run the database update first (supabase/migrations/20261201000000_christmas_event.sql). Without it, members can’t win anything.',
    endTitle: 'End the Christmas event',
    endOn: 'The event is on, and stays on until you end it.',
    endOff: 'You ended the event. Members keep every decoration and profile cover they claimed.',
    endNeedsDb: 'Run the database update (supabase/migrations/20261224000000_end_christmas_event.sql). Without it, days stop counting after December 26.',
    endBtn: 'End the event…',
    endAsk:
      'The tasks and the Claim buttons go away for every member, and days stop counting. Everyone keeps the decorations and profile covers they’ve claimed. What’s won but not claimed yet can’t be claimed any more, so tell your members to claim first.',
    endYes: 'End it for everyone',
    againBtn: 'Start it again',
  },
  tl: {
    menu: 'Pamaskong event',
    kicker: 'Pamaskong event · mula Disyembre 1',
    title: 'Dumating na ang Pasko sa Rooted',
    lead: 'Nakalantad na ang bawat item. Manalo ng mga dekorasyon para sa iyong puno at mga cover para sa iyong profile: bumalik sa ilang araw para sa mga karaniwan, at sumulat ng maraming tala ng pananampalataya sa isang araw para sa mga bihira at maalamat.',
    testing: 'Sinusubukan · ikaw lang ang nakakakita nito',
    startsOn: (d: string) => `Magsisimula ito sa ${d}. Mula noon bibilangin ang iyong mga araw.`,
    tasksTitle: 'Mga pamaskong gawain',
    tasksLead: 'Kapag tapos na ang isang gawain, pindutin ang Kunin para makuha ang mga item nito. Sa iyo na ang mga ito.',
    yourDays: (n: number) => `Mga araw na nag-log in ka: ${n}`,
    today: (n: number) => `Mga tala ng pananampalataya ngayon: ${n}`,
    adminHas: 'Bilang admin, nasa iyo na ang bawat item. Binibilang pa rin dito ang sarili mong mga araw.',
    loading: 'Binibilang ang iyong mga araw…',
    missing: 'Kailangan muna ng database update ang Pamaskong event bago ito makabilang.',
    rarity: { common: 'Karaniwan', rare: 'Bihira', legendary: 'Maalamat' } satisfies Record<TaskRarity, string>,
    task: (t: EventTask) =>
      (t.kind === 'login'
        ? `Mag-log in sa ${t.days} araw`
        : t.days === 1
          ? `Sumulat ng ${t.notes} tala ng pananampalataya sa isang araw`
          : `Sumulat ng ${t.notes} tala ng pananampalataya bawat araw sa ${t.days} araw`) +
      (t.sundays ? ` at sumulat ng ${t.sundays} tala ng Sunday Service` : ''),
    days: (have: number, need: number) => `${have} sa ${need} araw`,
    todayNotes: (k: number, n: number) => `Ngayon: ${Math.min(k, n)} sa ${n} tala`,
    sundayNotes: (have: number, need: number) => `Tala ng Sunday Service: ${have} sa ${need}`,
    won: 'Napanalunan',
    claim: 'Kunin',
    claiming: 'Kinukuha…',
    claimed: 'Nakuha na',
    claimName: (task: string) => `Kunin: ${task}`,
    ready: 'Tapos na · puwede nang kunin',
    deco: 'Dekorasyon',
    scenery: 'Tanawin',
    cover: 'Profile cover',
    moves: 'Gumagalaw',
    items: {
      christmas_lights: 'Christmas lights',
      christmas_balls: 'Mga Christmas ball',
      christmas_star: 'Bituin',
      christmas_canes: 'Mga candy cane',
      christmas_lanterns: 'Mga lampara',
      christmas_snowman: 'Snowman',
      christmas_gifts: 'Mga regalo',
      christmas_snowfield: 'Maniyebeng kapatagan',
    } satisfies Record<DecoItem, string>,
    covers: {
      gifts: 'Mga regalo',
      snowman: 'Snowman',
      tree: 'Christmas tree',
      cat: 'Pusang may dalang regalo',
      star: 'Bulalakaw',
      waving: 'Kumakaway na snowman',
      david: 'David at Goliath',
      jesus: 'Si Hesus at ang mga candy cane',
      aurora: 'Northern lights',
      bible: 'Banal na Bibliya',
    } satisfies Record<CoverId, string>,
    rulesTitle: 'Paano ito binibilang',
    rules: [
      'Ang araw na binuksan mo ang Rooted ay bilang na araw na nag-log in ka, pati ang araw na sumulat ka ng tala.',
      'Ang tala ng pananampalataya ay ang binibigyan ng Rooted ng higit sa 2 puntos, kaya hindi bilang ang mabilis na “hello”.',
      'Ang tala ng Sunday Service ay tala ng pananampalataya na isinulat mo sa araw ng Linggo, tungkol sa pagsamba.',
      'Hindi kailangang magkakasunod ang mga araw. Mula hatinggabi hanggang hatinggabi ang isang araw.',
      'Kunin ang mga napanalunan mo bago matapos ang event. Sa iyo na ang makuha mo, kahit tapos na ito.',
    ],
    admin: 'Admin',
    releaseTitle: 'Ilabas ang Pamaskong event',
    statusNone: 'Hindi pa nailalabas: ikaw lang ang may mga pamaskong item, at ang teaser pa rin ang nakikita ng mga miyembro.',
    statusSome: (n: number, all: number) => `${n} sa ${all} bahagi ang nailabas na. Sa iyo pa lang ang iba.`,
    statusAll: 'Nailabas na sa lahat: nananalo na ng mga item ang mga miyembro sa pamamagitan ng mga gawain.',
    statusEnded: 'Nailabas na sa lahat. Tapos na ang event, at nasa mga miyembro pa rin ang mga item na nakuha nila.',
    releaseBtn: 'Ilabas lahat…',
    releaseAsk:
      'Ibibigay nito sa bawat miyembro nang sabay-sabay: ang Pamaskong event at ang mga gawain nito, ang pitong dekorasyon, ang Liwanag ng Bituin, ang I-customize ang profile kasama ang mga cover, at ang mga update notice. Kusang bubukas ang pahinang ito sa bawat isa sa kanila. Kailangan pa rin nilang mapanalunan ang bawat item sa gawain nito.',
    releaseYes: 'Ilabas sa lahat',
    takeBtn: 'Bawiin lahat…',
    takeAsk: 'Babalik sa iyo lang ang lahat: mawawala sa mga miyembro ang event, ang mga item nito at ang update notice hanggang ilabas mo ulit. Mananatili ang kanilang mga araw at ang mga napanalunan nila. Hindi magbabago ang Liwanag ng Bituin: may sarili itong switch, sa bituin sa tabi ng pagbati. Para tapusin ang event at manatili sa mga miyembro ang mga item nila, pindutin ang Tapusin ang event.',
    takeYes: 'Bawiin lahat',
    cancel: 'Kanselahin',
    saving: 'Sine-save…',
    needsDb: 'Patakbuhin muna ang database update (supabase/migrations/20261201000000_christmas_event.sql). Kung wala ito, walang mapapanalunan ang mga miyembro.',
    endTitle: 'Tapusin ang Pamaskong event',
    endOn: 'Tuloy ang event hanggang tapusin mo ito.',
    endOff: 'Tinapos mo na ang event. Nasa mga miyembro pa rin ang bawat dekorasyon at profile cover na nakuha nila.',
    endNeedsDb: 'Patakbuhin ang database update (supabase/migrations/20261224000000_end_christmas_event.sql). Kung wala ito, hindi na bibilangin ang mga araw pagkatapos ng Disyembre 26.',
    endBtn: 'Tapusin ang event…',
    endAsk:
      'Mawawala sa bawat miyembro ang mga gawain at ang mga button na Kunin, at hindi na bibilangin ang mga araw. Mananatili sa lahat ang mga dekorasyon at profile cover na nakuha na nila. Hindi na makukuha ang napanalunan pero hindi pa kinukuha, kaya sabihan muna ang mga miyembro na kunin ang sa kanila.',
    endYes: 'Tapusin para sa lahat',
    againBtn: 'Simulan ulit',
  },
} satisfies Record<Lang, unknown>;

/** The event's words, for what else shows a task (Profile customization's locked covers). */
export function useEventWords() {
  return WORDS[useLang()];
}

// ---------- the items' pictures ----------

const BALL: Art = ['..g..', '.rrr.', 'rWrrr', 'rrrrr', 'rrrrd', '.rdd.'];
const BALL_PAL: ArtPal = { g: '#d8b450', r: '#e8342e', W: '#ffd0c8', d: '#a8221e' };
const LIGHTS: Art = ['kkkkkkkkkkk', '.k...k...k.', 'RRR.YYY.GGG', '.R...Y...G.'];
const LIGHTS_PAL: ArtPal = { k: '#5a6a52', R: '#e8342e', Y: '#f7c12e', G: '#3fb54a' };
const DECO_ART: Record<DecoItem, [Art, ArtPal]> = {
  christmas_lights: [LIGHTS, LIGHTS_PAL],
  christmas_balls: [BALL, BALL_PAL],
  christmas_star: [STAR_BIG, STAR_PAL],
  christmas_canes: [CANE_BIG, CANE_PAL],
  christmas_lanterns: [LANTERN_BIG, LANTERN_PAL],
  christmas_snowman: [SNOWMAN, SNOWMAN_PAL],
  christmas_gifts: [GIFTS, GIFTS_PAL],
  christmas_snowfield: [SNOWFIELD, SNOWFIELD_PAL],
};

function ArtSvg({ art, pal }: { art: Art; pal: ArtPal }) {
  const { w, h } = artSize(art);
  const rects: ReactElement[] = [];
  art.forEach((row, j) => {
    for (let i = 0; i < row.length; ) {
      const ch = row[i];
      let k = i + 1;
      while (k < row.length && row[k] === ch) k++;
      if (ch !== '.') rects.push(<rect key={`${j}-${i}`} x={i} y={j} width={k - i} height={1} fill={pal[ch]} />);
      i = k;
    }
  });
  return (
    <svg className="xev-art-svg" viewBox={`-1 -1 ${w + 2} ${h + 2}`} shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  );
}

const coverOf = (item: EventItem): CoverId | null => {
  const id = item.startsWith('cover_') ? item.slice(6) : '';
  return COVERS.some((c) => c.id === id) ? (id as CoverId) : null;
};

/** An item's name in the chosen language. */
export function itemName(x: (typeof WORDS)[Lang], item: EventItem) {
  const cover = coverOf(item);
  return cover ? x.covers[cover] : x.items[item as DecoItem];
}

/** An item's picture: a decoration's pixel art, or the cover itself. */
export function ItemArt({ item }: { item: EventItem }) {
  const cover = coverOf(item);
  if (cover) return <Cover id={cover} />;
  const art = DECO_ART[item as DecoItem];
  return art ? <ArtSvg art={art[0]} pal={art[1]} /> : null;
}

function Item({ item, at }: { item: EventItem; at: number }) {
  const x = WORDS[useLang()];
  const cover = coverOf(item);
  const moving = cover ? COVERS.find((c) => c.id === cover)?.moving : false;
  const scenery = !cover && isScenery(item.replace(/^christmas_/, ''));
  return (
    <li className={`xev-item ${cover ? 'is-cover' : 'is-deco'}`} style={{ '--at': at } as CSSProperties}>
      <span className="xev-art">
        <ItemArt item={item} />
      </span>
      <span className="xev-item-name">{itemName(x, item)}</span>
      <span className="xev-item-kind">
        {cover ? x.cover : scenery ? x.scenery : x.deco}
        {moving && <b> · {x.moves}</b>}
      </span>
    </li>
  );
}

/**
 * A finished task's Claim button. `onClaim` returns why it couldn't, or null; once claimed, the
 * task's items are in the progress and the button goes (the task says "Claimed").
 */
export function ClaimButton({ task, onClaim, className = '' }: { task: EventTask; onClaim(id: string): Promise<string | null>; className?: string }) {
  const x = WORDS[useLang()];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await onClaim(task.id);
    setBusy(false);
    setError(err);
  };
  return (
    <>
      <button type="button" className={`btn btn-primary xev-claim ${className}`} disabled={busy} aria-label={x.claimName(x.task(task))} onClick={() => void go()}>
        {busy ? x.claiming : x.claim}
      </button>
      {error && (
        <p className="form-error xev-claim-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

// ---------- the admin's button ----------

function ReleaseAll({ released, missing, onRelease }: { released: readonly Release[]; missing: boolean; onRelease(on: boolean): Promise<string | null> }) {
  const x = WORDS[useLang()];
  const [asking, setAsking] = useState<'release' | 'take' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const all = EVENT_RELEASES.length;
  const out = EVENT_RELEASES.filter((r) => released.includes(r)).length;
  const canTake = EVENT_TAKE_BACK.some((r) => released.includes(r)); // Starlight on its own isn't the event
  const go = async (on: boolean) => {
    setSaving(true);
    setError(null);
    const err = await onRelease(on);
    setSaving(false);
    setError(err);
    if (!err) setAsking(null);
  };
  return (
    <section className="xev-admin" aria-labelledby="xev-admin-title">
      <p id="xev-admin-title" className="xev-admin-title">
        <span className="xev-admin-tag">{x.admin}</span> {x.releaseTitle}
      </p>
      <p className="xev-admin-status" role="status">
        {!canTake ? x.statusNone : out === all ? (released.includes('christmas_ended') ? x.statusEnded : x.statusAll) : x.statusSome(out, all)}
      </p>
      {missing && <p className="xev-admin-warn">{x.needsDb}</p>}
      {asking ? (
        <div className="xev-ask" role="group" aria-label={asking === 'release' ? x.releaseBtn : x.takeBtn}>
          <p>{asking === 'release' ? x.releaseAsk : x.takeAsk}</p>
          <div className="xev-ask-buttons">
            <button type="button" className={`btn ${asking === 'release' ? 'btn-primary' : ''}`} disabled={saving} onClick={() => void go(asking === 'release')}>
              {saving ? x.saving : asking === 'release' ? x.releaseYes : x.takeYes}
            </button>
            <button type="button" className="btn" disabled={saving} onClick={() => setAsking(null)}>
              {x.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="xev-ask-buttons">
          {out < all && (
            <button type="button" className="btn btn-primary" disabled={missing} onClick={() => setAsking('release')}>
              {x.releaseBtn}
            </button>
          )}
          {canTake && (
            <button type="button" className="btn" onClick={() => setAsking('take')}>
              {x.takeBtn}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** The admin's button that ends the event (it asks first), or starts it again. Members keep what they've claimed. */
function EndEvent({ ended, needsDb, onEnd }: { ended: boolean; needsDb: boolean; onEnd(end: boolean): Promise<string | null> }) {
  const x = WORDS[useLang()];
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (end: boolean) => {
    setSaving(true);
    setError(null);
    const err = await onEnd(end);
    setSaving(false);
    setError(err);
    if (!err) setAsking(false);
  };
  return (
    <section className="xev-admin" aria-labelledby="xev-end-title">
      <p id="xev-end-title" className="xev-admin-title">
        <span className="xev-admin-tag">{x.admin}</span> {x.endTitle}
      </p>
      <p className="xev-admin-status" role="status">
        {ended ? x.endOff : x.endOn}
      </p>
      {needsDb && !ended && <p className="xev-admin-warn">{x.endNeedsDb}</p>}
      {asking && !ended ? (
        <div className="xev-ask" role="group" aria-label={x.endBtn}>
          <p>{x.endAsk}</p>
          <div className="xev-ask-buttons">
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void go(true)}>
              {saving ? x.saving : x.endYes}
            </button>
            <button type="button" className="btn" disabled={saving} onClick={() => setAsking(false)}>
              {x.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="xev-ask-buttons">
          <button type="button" className="btn" disabled={saving} onClick={() => (ended ? void go(false) : setAsking(true))}>
            {ended ? (saving ? x.saving : x.againBtn) : x.endBtn}
          </button>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

// ---------- the event ----------

export default function ChristmasEvent({
  progress,
  missing,
  isAdmin,
  released,
  onRelease,
  onEnd,
  onClaim,
  star,
  onClose,
}: {
  /** null while it's being counted */
  progress: EventProgress | null;
  /** the database can't count yet (its update hasn't been run) */
  missing: boolean;
  isAdmin: boolean;
  released: readonly Release[];
  /** the admin's button: releases everything (`on`) or takes it all back; returns why it couldn't, or null */
  onRelease?: (on: boolean) => Promise<string | null>;
  /** the admin's button: ends the event, or starts it again; returns why it couldn't, or null */
  onEnd?: (end: boolean) => Promise<string | null>;
  /** claims a finished task's items; returns why it couldn't, or null. Left out once the event has ended */
  onClaim?: (task: string) => Promise<string | null>;
  /** Starlight: its section shows for whoever has it */
  star?: Starlight;
  onClose(): void;
}) {
  const t = useT();
  const x = WORDS[useLang()];
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const longDate = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(t.locale, { month: 'long', day: 'numeric' });
  };
  const days = progress?.days ?? [];
  const today = days.find((d) => d.day === progress?.today);
  const loggedIn = days.filter((d) => d.login && progress && d.day >= progress.from && d.day <= progress.until).length;
  const notStarted = !!progress && progress.today < progress.from;
  let at = 0; // the order the items light up in

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="xmas xev" role="dialog" aria-modal="true" aria-labelledby="xev-title" tabIndex={-1}>
        <Snow />
        <div className="xmas-body">
          <header className="xmas-head">
            <button className="btn btn-small xmas-x" onClick={onClose}>
              {t.close}
            </button>
            <span className="xmas-kicker">{x.kicker}</span>
            <h2 id="xev-title" className="xmas-title">
              {x.title}
            </h2>
            <p className="xmas-lead">{x.lead}</p>
            {isAdmin && !released.includes('christmas_event') && <p className="xev-testing">{x.testing}</p>}
          </header>

          {isAdmin && onRelease && <ReleaseAll released={released} missing={missing} onRelease={onRelease} />}
          {isAdmin && onEnd && released.includes('christmas_event') && (
            <EndEvent ended={released.includes('christmas_ended')} needsDb={progress?.until === OLD_EVENT_UNTIL} onEnd={onEnd} />
          )}

          {star && <StarEventSection star={star} />}

          <section className="xmas-section" aria-labelledby="xev-tasks">
            <h3 id="xev-tasks" className="xmas-h">
              {x.tasksTitle}
            </h3>
            <p className="xmas-p">{x.tasksLead}</p>
            {missing ? (
              <p className="xev-note">{x.missing}</p>
            ) : !progress ? (
              <p className="xev-note">{x.loading}</p>
            ) : (
              <>
                {notStarted && <p className="xev-note">{x.startsOn(longDate(progress.from))}</p>}
                <p className="xev-tally">
                  <span>{x.yourDays(loggedIn)}</span>
                  <span>{x.today(today?.notes ?? 0)}</span>
                </p>
                {isAdmin && <p className="xev-note">{x.adminHas}</p>}
              </>
            )}
            <ol className="xev-tasks">
              {(progress?.tasks ?? []).map((task) => {
                const p = taskProgress(task, days, progress?.from, progress?.until);
                const got = !!progress && claimedTask(task, progress.owned);
                const ready = p.done && !got;
                return (
                  <li key={task.id} className={`xev-task is-${task.rarity} ${p.done ? 'is-done' : ''} ${ready ? 'is-ready' : ''} ${got ? 'is-claimed' : ''}`}>
                    <div className="xev-task-top">
                      <span className={`xev-rarity is-${task.rarity}`}>{x.rarity[task.rarity]}</span>
                      <h4 className="xev-task-name">{x.task(task)}</h4>
                      <span className="xev-task-state">{got ? `✓ ${x.claimed}` : ready ? x.ready : x.days(p.have, p.need)}</span>
                    </div>
                    {ready && onClaim && (
                      <div className="xev-claim-row">
                        <ClaimButton task={task} onClaim={onClaim} />
                      </div>
                    )}
                    <div className="xev-bar" role="progressbar" aria-label={x.task(task)} aria-valuemin={0} aria-valuemax={p.need} aria-valuenow={p.have}>
                      <span style={{ width: `${(100 * p.have) / p.need}%` }} />
                    </div>
                    {task.kind === 'notes' && !p.done && <p className="xev-today">{x.todayNotes(today?.notes ?? 0, task.notes)}</p>}
                    {p.sundays && !p.done && <p className="xev-today">{x.sundayNotes(p.sundays.have, p.sundays.need)}</p>}
                    <ul className="xev-items">
                      {task.items.map((item) => (
                        <Item key={item} item={item} at={at++} />
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="xmas-section" aria-labelledby="xev-rules">
            <h3 id="xev-rules" className="xmas-h">
              {x.rulesTitle}
            </h3>
            <ul className="xev-rules">
              {x.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>

          <footer className="xmas-foot">
            <span />
            <button className="btn btn-primary xmas-ok" onClick={onClose}>
              {t.close}
            </button>
          </footer>
        </div>
      </div>
    </>
  );
}
