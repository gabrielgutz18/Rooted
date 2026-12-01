import type { ReactNode } from 'react';
import { ItemArt, itemName, useEventWords } from '../components/ChristmasEvent';
import { Plain, SilSvg, Snow, useChristmasText } from '../components/ChristmasTeaser';
import { Cover } from '../components/Cover';
import { FAR_PINE, GIFT, PAROL, STAR, type PixelMap } from '../components/christmas-sprites';
import { christmasOn } from '../lib/christmas';
import { COVERS } from '../lib/covers';
import { coverItem, type EventItem } from '../lib/event';
import { useLang, type Lang } from '../lib/i18n';
import './landing-events.css';

// The landing page's upcoming events: special times in Rooted, and what each brings. For now
// that's the Christmas special (src/lib/christmas.ts), with a line on the hero card too. Until
// the admin releases the event ('christmas_event', src/lib/releases.ts) both open its teaser
// (src/components/ChristmasTeaser.tsx), every item still a dark shape. Once it's released the
// card shows the event as it is: every item in colour, the legendary covers moving, and a way
// in to start winning them. An event is shown until it's over.

const COPY = {
  en: {
    title: 'Upcoming events',
    lead: 'Special times in Rooted, and what each one brings to your garden.',
    soon: 'Coming soon',
    when: 'December 2026',
    name: 'Christmas special',
    body: 'This December, your garden gets ready for Christmas. Here is a first look, still in the dark.',
    look: 'Take a first look',
    more: 'More events will show here as they’re planned.',
    pillTag: 'Soon',
    pill: 'Christmas special in December',
    seeEvent: 'see the Christmas special',
    // once the event is released
    nowTag: 'Now on',
    nowWhen: 'December 1 to 26',
    nowName: 'Christmas event',
    nowBody: 'Every item is revealed. Win them by coming back and writing faith notes until December 26. What you win stays yours.',
    decos: 'Decorations for your tree',
    scenery: 'Scenery',
    covers: 'Profile covers',
    legendary: 'Legendary covers',
    moves: 'Moves',
    join: 'Join and start winning',
    nowPill: 'Christmas event until December 26',
    seeNow: 'see the Christmas event',
  },
  tl: {
    title: 'Mga paparating na kaganapan',
    lead: 'Mga espesyal na panahon sa Rooted, at ang dala ng bawat isa sa iyong hardin.',
    soon: 'Malapit na',
    when: 'Disyembre 2026',
    name: 'Pamaskong espesyal',
    body: 'Ngayong Disyembre, maghahanda para sa Pasko ang iyong hardin. Narito ang unang silip, nasa dilim pa.',
    look: 'Silipin ito',
    more: 'Lalabas dito ang iba pang kaganapan kapag naplano na.',
    pillTag: 'Malapit na',
    pill: 'Pamaskong espesyal sa Disyembre',
    seeEvent: 'tingnan ang Pamaskong espesyal',
    nowTag: 'Ngayon na',
    nowWhen: 'Disyembre 1 hanggang 26',
    nowName: 'Pamaskong event',
    nowBody: 'Inilabas na ang bawat item. Mapapanalunan mo ang mga ito sa pagbabalik at pagsusulat ng mga tala ng pananampalataya hanggang Disyembre 26. Sa iyo na ang mapanalunan mo.',
    decos: 'Mga dekorasyon para sa iyong puno',
    scenery: 'Tanawin',
    covers: 'Mga profile cover',
    legendary: 'Mga maalamat na cover',
    moves: 'Gumagalaw',
    join: 'Sumali at magsimulang manalo',
    nowPill: 'Pamaskong event hanggang Disyembre 26',
    seeNow: 'tingnan ang Pamaskong event',
  },
} satisfies Record<Lang, unknown>;

/** The footer's link to this section. */
export function useEventsLabel(): string {
  return COPY[useLang()].title;
}

/**
 * On the hero card, under the newest update: the Christmas special. While it's coming it opens
 * the teaser; once it's released (`revealed`) it says so, and `onOpen` takes you to its card.
 */
export function ChristmasPill({ onOpen, revealed = false }: { onOpen(): void; revealed?: boolean }) {
  const c = COPY[useLang()];
  if (!christmasOn()) return null;
  return (
    <button type="button" className={`evt-pill ${revealed ? 'is-now' : ''}`} onClick={onOpen}>
      <span className="evt-pill-tag">{revealed ? c.nowTag : c.pillTag}</span>
      <span className="evt-pill-title">{revealed ? c.nowPill : c.pill}</span>
      <span className="evt-pill-go" aria-hidden="true">
        →
      </span>
      <span className="upd-sr"> — {revealed ? c.seeNow : c.seeEvent}</span>
    </button>
  );
}

// every item of the event, as it shows on the event page (src/components/ChristmasEvent.tsx)
const DECOS: EventItem[] = ['christmas_lights', 'christmas_balls', 'christmas_star', 'christmas_canes', 'christmas_lanterns', 'christmas_snowman', 'christmas_gifts'];
const PLAIN_COVERS = COVERS.filter((c) => !c.moving);
const LEGENDARY_COVERS = COVERS.filter((c) => c.moving);

/** One item in colour, its name under it. */
function Thing({ item, wide = false }: { item: EventItem; wide?: boolean }) {
  const x = useEventWords();
  return (
    <li className={`evt-thing ${wide ? 'is-cover' : ''}`}>
      <span className="evt-thing-art">
        <ItemArt item={item} />
      </span>
      <span className="evt-thing-name">{itemName(x, item)}</span>
    </li>
  );
}

/** The Christmas event once it's out: everything in it, in colour. */
function Revealed({ onJoin }: { onJoin(): void }) {
  const c = COPY[useLang()];
  const x = useEventWords();
  return (
    <li className="px-panel snowcap evt-card is-now" aria-labelledby="evt-xmas">
      <div className="evt-art evt-legends">
        <Snow />
        <p className="evt-legends-title">
          <span className="evt-legend-tag">{c.legendary}</span> <span>{c.moves}</span>
        </p>
        <ul className="evt-legend-list">
          {LEGENDARY_COVERS.map((cv) => (
            <li key={cv.id} className="evt-legend">
              <Cover id={cv.id} />
              <span className="evt-legend-name">{x.covers[cv.id]}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="evt-text">
        <p className="evt-when">
          <span className="evt-tag">{c.nowTag}</span>
          <span>{c.nowWhen}</span>
        </p>
        <h3 id="evt-xmas" className="landing-h3 evt-name">
          {c.nowName}
        </h3>
        <p className="muted">{c.nowBody}</p>
        <h4 className="evt-group">{c.decos}</h4>
        <ul className="evt-things">
          {DECOS.map((d) => (
            <Thing key={d} item={d} />
          ))}
          <Thing item="christmas_snowfield" />
        </ul>
        <h4 className="evt-group">{c.covers}</h4>
        <ul className="evt-things evt-covers">
          {PLAIN_COVERS.map((cv) => (
            <Thing key={cv.id} item={coverItem(cv.id)} wide />
          ))}
        </ul>
        <button type="button" className="btn btn-primary evt-look" onClick={onJoin}>
          {c.join} <span aria-hidden="true">→</span>
        </button>
      </div>
    </li>
  );
}

function Icon({ map }: { map: PixelMap }) {
  return (
    <span className="evt-icon">
      <SilSvg map={map} pad={0} />
    </span>
  );
}

function Item({ map, children }: { map: PixelMap; children: ReactNode }) {
  return (
    <li>
      <Icon map={map} />
      {children}
    </li>
  );
}

/**
 * Further down the page: what's coming, each event on a card (hidden once there's none).
 * `revealed`: the Christmas event has been released, so its card shows every item and `onJoin`.
 */
export default function LandingEvents({ onLook, onJoin, revealed = false }: { onLook(): void; onJoin(): void; revealed?: boolean }) {
  const c = COPY[useLang()];
  const x = useChristmasText();
  if (!christmasOn()) return null;
  if (revealed)
    return (
      <section id="events" className="landing-section evt" aria-labelledby="evt-heading">
        <div className="evt-head">
          <h2 id="evt-heading" className="landing-h2">
            {c.title}
          </h2>
          <p className="muted">{c.lead}</p>
        </div>
        <ul className="evt-list">
          <Revealed onJoin={onJoin} />
        </ul>
        <p className="muted small evt-more">{c.more}</p>
      </section>
    );
  return (
    <section id="events" className="landing-section evt" aria-labelledby="evt-heading">
      <div className="evt-head">
        <h2 id="evt-heading" className="landing-h2">
          {c.title}
        </h2>
        <p className="muted">{c.lead}</p>
      </div>

      <ul className="evt-list">
        <li className="px-panel snowcap evt-card" aria-labelledby="evt-xmas">
          <div className="evt-art" aria-hidden="true">
            <Snow />
            <Plain />
          </div>
          <div className="evt-text">
            <p className="evt-when">
              <span className="evt-tag">{c.soon}</span>
              <span>{c.when}</span>
            </p>
            <h3 id="evt-xmas" className="landing-h3 evt-name">
              {c.name}
            </h3>
            <p className="muted">{c.body}</p>
            <ul className="evt-items">
              <Item map={FAR_PINE}>{x.plainTitle}</Item>
              <Item map={PAROL}>{x.decoTitle}</Item>
              <Item map={GIFT}>{x.coverTitle}</Item>
              <Item map={STAR}>{x.legendTitle}</Item>
            </ul>
            <button type="button" className="btn btn-primary evt-look" onClick={onLook}>
              {c.look} <span aria-hidden="true">→</span>
            </button>
          </div>
        </li>
      </ul>
      <p className="muted small evt-more">{c.more}</p>
    </section>
  );
}
