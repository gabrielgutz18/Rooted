import type { ReactNode } from 'react';
import { ItemArt, itemName, useEventWords } from '../components/ChristmasEvent';
import { Plain, SilSvg, Snow, useChristmasText } from '../components/ChristmasTeaser';
import { Cover } from '../components/Cover';
import { FAR_PINE, GIFT, PAROL, STAR, type PixelMap } from '../components/christmas-sprites';
import { christmasOn } from '../lib/christmas';
import { COVERS } from '../lib/covers';
import { coverItem, type EventItem } from '../lib/event';
import { useLang, type Lang } from '../lib/i18n';
import { christmasEventOn, type Release } from '../lib/releases';
import { GAP_MINUTES, STAR_MINUTES, STAR_MULTIPLIER } from '../lib/starlight';
import starlightTree from '../assets/updates/starlight-tree.png';
import './landing-events.css';

// The landing page's upcoming events: special times in Rooted, and what each brings. For now
// that's the Christmas special (src/lib/christmas.ts), with a line on the hero card too. Until
// the admin releases the event ('christmas_event', src/lib/releases.ts) both open its teaser
// (src/components/ChristmasTeaser.tsx), every item still a dark shape. Once it's released the
// card shows the event as it is: every item in colour, the legendary covers moving, and a way
// in to start winning them, until the admin ends the event.
// Starlight (src/lib/starlight.ts) has a card too while it's on for everyone (the admin's switch, the
// release 'starlight'). It has no end, so after Christmas the section stays with just that card.

const EVERY = STAR_MINUTES + GAP_MINUTES;

const COPY = {
  en: {
    title: 'Upcoming events',
    titleNow: 'Happening in Rooted', // after Christmas, with only Starlight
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
    nowWhen: 'From December 1',
    nowName: 'Christmas event',
    nowBody: 'Every item is revealed. Win them by coming back and writing faith notes while the event is on. What you claim stays yours.',
    decos: 'Decorations for your tree',
    scenery: 'Scenery',
    covers: 'Profile covers',
    legendary: 'Legendary covers',
    moves: 'Moves',
    join: 'Join and start winning',
    nowPill: 'Christmas event: win items for your tree',
    seeNow: 'see the Christmas event',
    starWhen: `Every ${EVERY} minutes, at Christmas and after`,
    starWhenNow: `Every ${EVERY} minutes`,
    starName: 'Starlight',
    starBody: `Every ${EVERY} minutes the sky over your tree turns dark for ${STAR_MINUTES} minutes, and a big, bright star shines on it, like the star that led the wise men to Jesus. The Milky Way comes out, shooting stars cross the sky, and everyone sees it at the same moment.`,
    starGrow: `Notes you write while it shines grow your tree ${STAR_MULTIPLIER}×.`,
    starAlt: 'An oak under a dark, starry sky, lit by a big, bright star shining right above it, with the Milky Way behind',
    starJoin: 'Grow your tree under the star',
  },
  tl: {
    title: 'Mga paparating na kaganapan',
    titleNow: 'Nangyayari sa Rooted',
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
    nowWhen: 'Mula Disyembre 1',
    nowName: 'Pamaskong event',
    nowBody: 'Inilabas na ang bawat item. Mapapanalunan mo ang mga ito sa pagbabalik at pagsusulat ng mga tala ng pananampalataya habang tuloy ang event. Sa iyo na ang makuha mo.',
    decos: 'Mga dekorasyon para sa iyong puno',
    scenery: 'Tanawin',
    covers: 'Mga profile cover',
    legendary: 'Mga maalamat na cover',
    moves: 'Gumagalaw',
    join: 'Sumali at magsimulang manalo',
    nowPill: 'Pamaskong event: manalo ng mga item',
    seeNow: 'tingnan ang Pamaskong event',
    starWhen: `Tuwing ${EVERY} minuto, sa Pasko at pagkatapos nito`,
    starWhenNow: `Tuwing ${EVERY} minuto`,
    starName: 'Liwanag ng Bituin',
    starBody: `Tuwing ${EVERY} minuto, didilim ang langit sa iyong puno nang ${STAR_MINUTES} minuto, at magniningning dito ang isang malaki at maliwanag na bituin, gaya ng bituing gumabay sa mga pantas patungo kay Hesus. Lalabas ang Milky Way, tatawid sa langit ang mga bulalakaw, at sabay-sabay itong nakikita ng lahat.`,
    starGrow: `Lalago nang ${STAR_MULTIPLIER}× ang iyong puno sa mga talang isusulat mo habang nagniningning ito.`,
    starAlt: 'Isang roble sa ilalim ng madilim at mabituing langit, naiilawan ng malaki at maliwanag na bituing nagniningning mismo sa ibabaw nito, at nasa likod ang Milky Way',
    starJoin: 'Palaguin ang iyong puno sa liwanag nito',
  },
} satisfies Record<Lang, unknown>;

/** The Christmas special for a visitor: its teaser ('soon'), the event while it's on ('now'), or nothing. */
export type Xmas = 'soon' | 'now' | null;
export const xmasFor = (released: readonly Release[]): Xmas =>
  christmasEventOn(released) ? 'now' : christmasOn() && !released.includes('christmas_event') && !released.includes('christmas_ended') ? 'soon' : null;

/** The footer's link to this section. */
export function useEventsLabel(xmas: Xmas): string {
  const c = COPY[useLang()];
  return xmas ? c.title : c.titleNow;
}

/** Whether the section has anything to show: the Christmas special, or Starlight on for everyone. */
export const hasEvents = (xmas: Xmas, starlight: boolean) => !!xmas || starlight;

/**
 * On the hero card, under the newest update: the Christmas special. While it's coming it opens
 * the teaser; once it's released ('now') it says so, and `onOpen` takes you to its card.
 */
export function ChristmasPill({ onOpen, xmas }: { onOpen(): void; xmas: Xmas }) {
  const c = COPY[useLang()];
  if (!xmas) return null;
  const revealed = xmas === 'now';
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

/** Starlight, while it's on for everyone: the star over a tree, and what it does. */
function StarlightCard({ onJoin }: { onJoin(): void }) {
  const c = COPY[useLang()];
  return (
    <li className="px-panel snowcap evt-card is-star" aria-labelledby="evt-star">
      <div className="evt-art evt-photo">
        <img src={starlightTree} alt={c.starAlt} width={980} height={592} loading="lazy" decoding="async" />
      </div>
      <div className="evt-text">
        <p className="evt-when">
          <span className="evt-tag evt-tag-star">{c.nowTag}</span>
          <span>{christmasOn() ? c.starWhen : c.starWhenNow}</span>
        </p>
        <h3 id="evt-star" className="landing-h3 evt-name">
          {c.starName}
        </h3>
        <p className="muted">{c.starBody}</p>
        <p className="evt-grow">{c.starGrow}</p>
        <button type="button" className="btn btn-primary evt-look" onClick={onJoin}>
          {c.starJoin} <span aria-hidden="true">→</span>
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
 * `xmas`: 'now' while the Christmas event is on, so its card shows every item and `onJoin`.
 * `starlight`: Starlight is on for everyone, so it has a card, after Christmas too.
 */
export default function LandingEvents({ onLook, onJoin, xmas, starlight = false }: { onLook(): void; onJoin(): void; xmas: Xmas; starlight?: boolean }) {
  const c = COPY[useLang()];
  const x = useChristmasText();
  const title = useEventsLabel(xmas);
  if (!hasEvents(xmas, starlight)) return null;
  if (xmas !== 'soon')
    return (
      <section id="events" className="landing-section evt" aria-labelledby="evt-heading">
        <div className="evt-head">
          <h2 id="evt-heading" className="landing-h2">
            {title}
          </h2>
          <p className="muted">{c.lead}</p>
        </div>
        <ul className="evt-list">
          {xmas === 'now' && <Revealed onJoin={onJoin} />}
          {starlight && <StarlightCard onJoin={onJoin} />}
        </ul>
        <p className="muted small evt-more">{c.more}</p>
      </section>
    );
  return (
    <section id="events" className="landing-section evt" aria-labelledby="evt-heading">
      <div className="evt-head">
        <h2 id="evt-heading" className="landing-h2">
          {title}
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
        {starlight && <StarlightCard onJoin={onJoin} />}
      </ul>
      <p className="muted small evt-more">{c.more}</p>
    </section>
  );
}
