// Notices from the developer: cards like the letter's (src/components/Letter.tsx), but without the
// envelope, one on top of the other: a click or tap on the card for the next. Each opens by itself
// once for each member (src/App.tsx says when):
//  - maintenance: the database's maintenance window (src/lib/maintenance.ts), until it's over
//  - recovery: keep your recovery key safe, or make a new one (src/lib/recovery-card.ts). It shows
//    the Recovery key window where a new key is made, and its button opens that window.

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useLang, useT, type Lang } from '../lib/i18n';
import { MAINTENANCE, maintenanceNow } from '../lib/maintenance';
import shotEn from '../assets/recovery/make-new-key-en.png';
import shotTl from '../assets/recovery/make-new-key-tl.png';
import './letter.css'; // the deck and the cards look like the letter's
import './notice-cards.css';

export type NoticeId = 'maintenance' | 'recovery';
type Device = 'click' | 'tap';

const TEXT = {
  en: {
    label: 'Notices from the developer',
    next: { click: 'Click the card to see the next one', tap: 'Tap the card to see the next one' },
    first: { click: 'Click the card to see the first one again', tap: 'Tap the card to see the first one again' },
    count: (i: number, n: number) => `Card ${i} of ${n}`,
    maintenance: {
      kicker: 'A notice from the developer',
      greeting: 'Hello Rooted community!',
      title: 'Database maintenance',
      lead: 'Rooted’s database will be under maintenance on',
      now: 'Happening now',
      body: 'During that hour Rooted may not open, sign in or save your notes. A note that can’t be saved isn’t lost: Rooted keeps it on this device to send later, or leaves it in the box for you to save again once the maintenance is over.',
      thanks: 'Thank you for your patience!',
    },
    recovery: {
      kicker: 'A reminder from the developer',
      title: 'Keep your recovery key safe',
      body: 'Your recovery key opens your notes again if you ever forget your password. If you’ve already saved it somewhere safe, you’re all set.',
      ask: 'Haven’t saved it, or can’t find it? Make a new one with the password you sign in with now.',
      shot: shotEn,
      alt: 'The Recovery key window: a password filled in, and a red ring around the Make new key button',
      where: 'Menu → More → Recovery key',
      steps: [
        <>
          Enter your password and press <b>Make new key</b>.
        </>,
        <>
          Press <b>Copy</b>, and keep the key in a password manager or write it on paper.
        </>,
        <>Your old key stops working, so keep the new one.</>,
      ],
      make: 'Make a new key',
      saved: 'I’ve already saved it',
    },
    sign: 'Gabrlrtx',
    role: 'Developer, Rooted',
  },
  tl: {
    label: 'Mga paunawa mula sa developer',
    next: { click: 'I-click ang card para makita ang susunod', tap: 'I-tap ang card para makita ang susunod' },
    first: { click: 'I-click ang card para makita ulit ang una', tap: 'I-tap ang card para makita ulit ang una' },
    count: (i: number, n: number) => `Card ${i} sa ${n}`,
    maintenance: {
      kicker: 'Paunawa mula sa developer',
      greeting: 'Hello, Rooted community!',
      title: 'Maintenance ng database',
      lead: 'Magkakaroon ng maintenance ang database ng Rooted sa',
      now: 'Nagaganap na ngayon',
      body: 'Sa oras na iyon, maaaring hindi magbukas ang Rooted, hindi maka-sign in, o hindi ma-save ang inyong mga tala. Hindi mawawala ang talang hindi na-save: itatago ito ng Rooted sa device na ito para maipadala mamaya, o iiwan sa kahon para i-save ninyo ulit pagkatapos ng maintenance.',
      thanks: 'Salamat po sa inyong pasensya!',
    },
    recovery: {
      kicker: 'Paalala mula sa developer',
      title: 'Ingatan ang iyong recovery key',
      body: 'Ang iyong recovery key ang magbubukas muli ng iyong mga tala kapag nakalimutan mo ang iyong password. Kung naitago mo na ito sa ligtas na lugar, ayos ka na.',
      ask: 'Hindi pa naitatago, o hindi mo na mahanap? Gumawa ng bago gamit ang password na ginagamit mo ngayon sa pag-sign in.',
      shot: shotTl,
      alt: 'Ang window ng Recovery key: may nakalagay na password, at may pulang bilog sa paligid ng button na Gumawa ng bagong key',
      where: 'Menu → Iba pa → Recovery key',
      steps: [
        <>
          Ilagay ang iyong password at pindutin ang <b>Gumawa ng bagong key</b>.
        </>,
        <>
          Pindutin ang <b>Kopyahin</b>, at itago ang key sa isang password manager o isulat sa papel.
        </>,
        <>Hindi na gagana ang luma mong key, kaya itago ang bago.</>,
      ],
      make: 'Gumawa ng bagong key',
      saved: 'Naitago ko na ito',
    },
    sign: 'Gabrlrtx',
    role: 'Developer, Rooted',
  },
} satisfies Record<Lang, unknown>;

/** A little picture from rows of text: X is coloured, anything else is clear. */
function Sprite({ rows, color, className }: { rows: string[]; color: string; className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === 'X' ? <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  );
}
const KEY = ['.XXXX..........', 'XX..XX.........', 'X....XXXXXXXXXX', 'X....XXXXXXXXXX', 'XX..XX......X.X', '.XXXX.......X.X'];
const CLOCK = ['..XXXXX..', '.X.....X.', 'X...X...X', 'X...X...X', 'X...XXX.X', 'X.......X', '.X.....X.', '..XXXXX..'];

function Maintenance({ text }: { text: (typeof TEXT)[Lang] }) {
  const t = useT();
  const m = text.maintenance;
  const start = new Date(MAINTENANCE.start);
  const end = new Date(MAINTENANCE.end);
  const day = start.toLocaleDateString(t.locale, { weekday: 'long', month: 'long', day: 'numeric' });
  const time = (d: Date) => d.toLocaleTimeString(t.locale, { hour: 'numeric', minute: '2-digit' });
  return (
    <>
      <Sprite rows={CLOCK} color="#7a2e1f" className="ncard-mark ncard-clock" />
      <p className="ncard-kicker">{m.kicker}</p>
      <p className="ncard-greeting">{m.greeting}</p>
      <h2 className="ncard-title">{m.title}</h2>
      <p>{m.lead}:</p>
      <p className="ncard-when">
        <span className="ncard-day">{day}</span>
        <time className="ncard-hours" dateTime={MAINTENANCE.start}>
          {time(start)} – {time(end)}
        </time>
        {maintenanceNow() && <span className="ncard-now">{m.now}</span>}
      </p>
      <p>{m.body}</p>
      <p className="card-closing">{m.thanks}</p>
      <p className="card-sign">{text.sign}</p>
      <p className="card-role">{text.role}</p>
    </>
  );
}

function Recovery({ text, onClose, onMake }: { text: (typeof TEXT)[Lang]; onClose(): void; onMake(): void }) {
  const r = text.recovery;
  return (
    <>
      <Sprite rows={KEY} color="#e0a020" className="ncard-mark ncard-key" />
      <p className="ncard-kicker">{r.kicker}</p>
      <h2 className="ncard-title">{r.title}</h2>
      <p>{r.body}</p>
      <p className="ncard-ask">{r.ask}</p>
      <figure className="ncard-shot">
        <img src={r.shot} alt={r.alt} width={480} height={282} decoding="async" />
        <figcaption>{r.where}</figcaption>
      </figure>
      <ol className="ncard-steps">
        {r.steps.map((s, k) => (
          <li key={k}>{s}</li>
        ))}
      </ol>
      <div className="ncard-actions">
        <button type="button" className="btn" onClick={onClose}>
          {r.saved}
        </button>
        <button type="button" className="btn btn-primary" onClick={onMake}>
          {r.make}
        </button>
      </div>
    </>
  );
}

export default function NoticeCards({ cards, onClose, onMake }: { cards: NoticeId[]; onClose(): void; onMake(): void }) {
  const t = useT();
  const text = TEXT[useLang()];
  const n = cards.length;
  const device: Device = useMemo(() => (matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'), []);
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [at, setAt] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function go(step: 1 | -1) {
    if (n < 2) return;
    setLeaving(at);
    setAt((a) => (a + step + n) % n);
    later(still ? 0 : 520, () => setLeaving(null));
  }

  // a click anywhere on the card is "next", except on its own buttons
  function onCard(e: MouseEvent) {
    if ((e.target as Element).closest('button, a')) return;
    go(1);
  }

  // Escape closes; the arrow keys turn the cards
  const keys = useRef({ onClose, go });
  keys.current = { onClose, go };
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keys.current.onClose();
      else if (e.key === 'ArrowRight') keys.current.go(1);
      else if (e.key === 'ArrowLeft') keys.current.go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="ncards" role="dialog" aria-modal="true" aria-label={text.label} tabIndex={-1}>
        <button type="button" className="btn btn-small ncards-x" onClick={onClose}>
          {t.close}
        </button>
        <div className="letter-deck" role="group" aria-label={text.count(at + 1, n)}>
          {cards.map((c, k) => (
            <article
              key={c}
              className={`letter-card card-thanks ncard ncard-${c} ${k === at ? 'is-top' : 'is-behind'} ${leaving === k ? 'is-leaving' : ''} ${n < 2 ? 'is-only' : ''}`}
              aria-hidden={k !== at}
              inert={k !== at}
              onClick={k === at ? onCard : undefined}
            >
              {c === 'maintenance' ? <Maintenance text={text} /> : <Recovery text={text} onClose={onClose} onMake={onMake} />}
            </article>
          ))}
        </div>
        {n > 1 && (
          <>
            <button type="button" className="letter-hint" onClick={() => go(1)}>
              {(at === n - 1 ? text.first : text.next)[device]} ▸
            </button>
            <div className="letter-dots" aria-hidden="true">
              {cards.map((c, k) => (
                <i key={c} className={k === at ? 'is-on' : ''} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
