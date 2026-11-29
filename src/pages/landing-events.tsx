import type { ReactNode } from 'react';
import { Plain, SilSvg, Snow, useChristmasText } from '../components/ChristmasTeaser';
import { FAR_PINE, GIFT, PAROL, STAR, type PixelMap } from '../components/christmas-sprites';
import { christmasOn } from '../lib/christmas';
import { useLang, type Lang } from '../lib/i18n';
import './landing-events.css';

// The landing page's upcoming events: special times in Rooted, and what each brings. For now
// that's the Christmas special (src/lib/christmas.ts), with a line on the hero card too. Both
// open its teaser (src/components/ChristmasTeaser.tsx). An event is shown until it's over.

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
  },
} satisfies Record<Lang, unknown>;

/** The footer's link to this section. */
export function useEventsLabel(): string {
  return COPY[useLang()].title;
}

/** On the hero card, under the newest update: the Christmas special, while it's coming. */
export function ChristmasPill({ onOpen }: { onOpen(): void }) {
  const c = COPY[useLang()];
  if (!christmasOn()) return null;
  return (
    <button type="button" className="evt-pill" onClick={onOpen}>
      <span className="evt-pill-tag">{c.pillTag}</span>
      <span className="evt-pill-title">{c.pill}</span>
      <span className="evt-pill-go" aria-hidden="true">
        →
      </span>
      <span className="upd-sr"> — {c.seeEvent}</span>
    </button>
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

/** Further down the page: what's coming, each event on a card (hidden once there's none). */
export default function LandingEvents({ onLook }: { onLook(): void }) {
  const c = COPY[useLang()];
  const x = useChristmasText();
  if (!christmasOn()) return null;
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
