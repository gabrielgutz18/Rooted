// The letter from the developer (src/lib/letter.ts says when it opens by itself): a pixel envelope
// with a star on its wax seal. Click or tap it and the flap opens and a card comes out. The cards come one
// at a time, a click or tap on the card for the next: the thank-you letter first, then (until
// Christmas is over) the Christmas special, whose card can open the Christmas teaser.

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useLang, type Lang } from '../lib/i18n';
import { christmasOn } from '../lib/christmas';
import { useChristmasText } from './ChristmasTeaser';
import './letter.css';

type CardId = 'thanks' | 'christmas';
type Device = 'click' | 'tap';

const TEXT = {
  en: {
    menu: 'A letter for you',
    title: 'A letter for you',
    from: 'From the developer of Rooted',
    envelope: 'Open the letter',
    open: { click: 'Click the envelope to open it', tap: 'Tap the envelope to open it' },
    next: { click: 'Click the card to see the next one', tap: 'Tap the card to see the next one' },
    first: { click: 'Click the card to see the first one again', tap: 'Tap the card to see the first one again' },
    close: 'Close',
    count: (i: number, n: number) => `Card ${i} of ${n}`,
    letter: {
      greeting: 'Dear Rooted Community,',
      body: [
        'I would like to express my sincere gratitude for your continued support of our web application. Your trust, feedback, and encouragement mean more to me than words can say.',
        'Knowing that this platform has become part of your spiritual journey motivates me to keep improving it. My goal is to build something that truly serves you — a space that brings you peace, encouragement, and joy as you grow in your faith.',
        'Thank you for being part of this journey. I look forward to continuing to grow together.',
      ],
      closing: 'With heartfelt gratitude,',
      name: 'Gabrlrtx',
      role: 'Developer, Rooted',
    },
    christmas: 'This December, your garden gets ready for Christmas: a snowy plain, decorations for your tree, profile covers, and legendary items that move.',
    look: 'Take a first look',
  },
  tl: {
    menu: 'Isang liham para sa iyo',
    title: 'Isang liham para sa iyo',
    from: 'Mula sa developer ng Rooted',
    envelope: 'Buksan ang liham',
    open: { click: 'I-click ang sobre para buksan ito', tap: 'I-tap ang sobre para buksan ito' },
    next: { click: 'I-click ang card para makita ang susunod', tap: 'I-tap ang card para makita ang susunod' },
    first: { click: 'I-click ang card para makita ulit ang una', tap: 'I-tap ang card para makita ulit ang una' },
    close: 'Isara',
    count: (i: number, n: number) => `Card ${i} sa ${n}`,
    letter: {
      greeting: 'Mahal kong komunidad ng Rooted,',
      body: [
        'Taos-puso akong nagpapasalamat sa patuloy ninyong pagsuporta sa aming web application. Ang inyong tiwala, puna, at pagpapalakas ng loob ay higit pa sa kayang sabihin ng mga salita.',
        'Ang malaman na naging bahagi na ng inyong espirituwal na paglalakbay ang platapormang ito ang nagtutulak sa akin na patuloy itong pagbutihin. Layunin kong bumuo ng isang bagay na tunay na naglilingkod sa inyo — isang lugar na nagbibigay sa inyo ng kapayapaan, lakas ng loob, at kagalakan habang lumalago kayo sa pananampalataya.',
        'Salamat sa pagiging bahagi ng paglalakbay na ito. Inaasahan kong patuloy tayong lalago nang magkasama.',
      ],
      closing: 'Taos-pusong nagpapasalamat,',
      name: 'Gabrlrtx',
      role: 'Developer, Rooted',
    },
    christmas: 'Ngayong Disyembre, maghahanda para sa Pasko ang iyong hardin: maniyebeng kapatagan, mga dekorasyon para sa iyong puno, mga cover ng profile, at mga maalamat na item na gumagalaw.',
    look: 'Silipin ito',
  },
} satisfies Record<Lang, unknown>;

/** The menu's label for the letter (Menu → More). */
export const useLetterMenuLabel = () => TEXT[useLang()].menu;

// ---------- the envelope, in pixels (61 × 40, drawn 5× bigger) ----------

type Px = [x: number, y: number, w: number, h: number, c: keyof typeof INK];
const INK = {
  l: 'var(--line)', // outline
  f: '#ecd39a', // the front
  s: '#c9a464', // the fold of the bottom flap
  b: '#a37d45', // inside
  d: '#8a6636', // inside, in the shadow at the top
  p: '#f4e0ad', // the flap
  i: '#c9a464', // the flap's inside
  r: '#c8382e', // the wax seal
  h: '#f6d27a', // the star on it
};
const W = 61;
const H = 40;
const OPEN = 20; // the front is open (a V) down to this row
const FLAP = 23;

/** Where row `y` of a slope from the corner (0) to the middle (30) starts. */
const slope = (y: number, rows: number) => Math.round((y * 30) / rows);

const BACK: Px[] = [
  [0, 0, W, H, 'l'],
  [1, 1, W - 2, H - 2, 'b'],
  [1, 1, W - 2, 3, 'd'],
];

const FRONT: Px[] = (() => {
  const px: Px[] = [];
  for (let y = 0; y < H; y++) {
    if (y >= OPEN) {
      px.push([0, y, W, 1, 'f']);
      continue;
    }
    const a = slope(y, OPEN - 1);
    if (!a) continue;
    const prev = y ? slope(y - 1, OPEN - 1) : 0;
    const edge = Math.max(1, a - prev);
    px.push([0, y, a, 1, 'f'], [W - a, y, a, 1, 'f']);
    px.push([a - edge, y, edge, 1, 'l'], [W - a, y, edge, 1, 'l']);
  }
  // the bottom flap's folds, from the bottom corners up to the middle
  for (let y = OPEN + 1; y < H - 1; y++) {
    const x = Math.round(((H - 1 - y) * 30) / (H - 2 - OPEN));
    px.push([x, y, 1, 1, 's'], [W - 1 - x, y, 1, 1, 's']);
  }
  px.push([0, 0, 1, H, 'l'], [W - 1, 0, 1, H, 'l'], [0, H - 1, W, 1, 'l']);
  return px;
})();

/** The flap: pointing down (shut, with the seal), or its inside, drawn pointing up (see .env-flap). */
function flapPx(inside: boolean): Px[] {
  const px: Px[] = [];
  for (let r = 0; r < FLAP; r++) {
    const a = slope(r, FLAP - 1);
    const next = r < FLAP - 1 ? slope(r + 1, FLAP - 1) : a + 1;
    const edge = Math.max(1, next - a);
    const y = inside ? FLAP - 1 - r : r;
    px.push([a, y, W - 2 * a, 1, inside ? 'i' : 'p']);
    px.push([a, y, Math.min(edge, W - 2 * a), 1, 'l'], [W - a - Math.min(edge, W - 2 * a), y, Math.min(edge, W - 2 * a), 1, 'l']);
  }
  px.push([0, inside ? FLAP - 1 : 0, W, 1, 'l']);
  if (inside) return px;
  // the wax seal, with a star
  for (let y = 10; y <= 22; y++)
    for (let x = 24; x <= 36; x++) {
      const d = Math.hypot(x - 30, y - 16);
      if (d <= 3.7) px.push([x, y, 1, 1, 'r']);
      else if (d <= 4.7) px.push([x, y, 1, 1, 'l']);
    }
  px.push(
    [30, 13, 1, 1, 'h'],
    [29, 14, 3, 1, 'h'],
    [27, 15, 7, 1, 'h'],
    [28, 16, 5, 1, 'h'],
    [29, 17, 3, 1, 'h'],
    [28, 18, 2, 1, 'h'],
    [31, 18, 2, 1, 'h'],
  );
  return px;
}
const FLAP_SHUT = flapPx(false);
const FLAP_INSIDE = flapPx(true);

function Pix({ px, w, h, className }: { px: Px[]; w: number; h: number; className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
      {px.map(([x, y, pw, ph, c], k) => (
        <rect key={k} x={x} y={y} width={pw} height={ph} fill={INK[c]} />
      ))}
    </svg>
  );
}

/** A little picture from rows of text: X is coloured, anything else is clear. */
function Sprite({ rows, color, className }: { rows: string[]; color: string; className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === 'X' ? <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  );
}
const STAR = ['....X....', '....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '..XX.XX..', '.XX...XX.', '.X.....X.'];

// ---------- the letter ----------

const OPENING_MS = 1100; // the flap opens, then the card comes up out of the envelope

export default function Letter({ onClose, onPeek }: { onClose(): void; onPeek?: () => void }) {
  const text = TEXT[useLang()];
  const xmas = useChristmasText();
  const cards: CardId[] = useMemo(() => (christmasOn() ? ['thanks', 'christmas'] : ['thanks']), []);
  const n = cards.length;
  const device: Device = useMemo(() => (matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'), []);
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [stage, setStage] = useState<'sealed' | 'opening' | 'cards'>('sealed');
  const [at, setAt] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function open() {
    if (stage !== 'sealed') return;
    if (still) return setStage('cards');
    setStage('opening');
    later(OPENING_MS, () => setStage('cards'));
  }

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

  useEffect(() => {
    box.current?.focus();
  }, []);
  useEffect(() => {
    if (stage === 'cards') (hint.current ?? closeBtn.current)?.focus({ preventScroll: true });
  }, [stage]);

  // Escape closes; the arrow keys turn the cards
  const keys = useRef({ onClose, go, stage });
  keys.current = { onClose, go, stage };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.key === 'Escape') k.onClose();
      else if (k.stage === 'cards' && e.key === 'ArrowRight') k.go(1);
      else if (k.stage === 'cards' && e.key === 'ArrowLeft') k.go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const card = (c: CardId) =>
    c === 'thanks' ? (
      <>
        <Sprite rows={STAR} color="#e0a020" className="card-mark" />
        <p className="card-greeting">{text.letter.greeting}</p>
        {text.letter.body.map((p, k) => (
          <p key={k}>{p}</p>
        ))}
        <p className="card-closing">{text.letter.closing}</p>
        <p className="card-sign">{text.letter.name}</p>
        <p className="card-role">{text.letter.role}</p>
      </>
    ) : (
      <>
        <Sprite rows={STAR} color="#f6d27a" className="card-star" />
        <p className="card-kicker">{xmas.kicker}</p>
        <h3 className="card-xmas-title">{xmas.title}</h3>
        <p>{text.christmas}</p>
        <p className="card-when">{xmas.when}</p>
        {onPeek && (
          <button type="button" className="btn" onClick={onPeek}>
            {text.look}
          </button>
        )}
      </>
    );

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className={`letter is-${stage}`} role="dialog" aria-modal="true" aria-labelledby="letter-title" tabIndex={-1}>
        <button ref={closeBtn} type="button" className="btn btn-small letter-x" onClick={onClose}>
          {text.close}
        </button>
        <header className="letter-head">
          <h2 id="letter-title" className="letter-title">
            {text.title}
          </h2>
          <p className="letter-from">{text.from}</p>
        </header>

        {stage !== 'cards' ? (
          <>
            <button type="button" className="letter-envelope" onClick={open} aria-label={text.envelope}>
              <Pix px={BACK} w={W} h={H} className="env-back" />
              <span className="env-peek" />
              <Pix px={FRONT} w={W} h={H} className="env-front" />
              <span className="env-flap">
                <Pix px={FLAP_SHUT} w={W} h={FLAP} className="flap-face" />
                <Pix px={FLAP_INSIDE} w={W} h={FLAP} className="flap-face flap-inside" />
              </span>
            </button>
            <p className="letter-hint" aria-hidden="true">
              {text.open[device]}
            </p>
          </>
        ) : (
          <>
            <div className="letter-deck" role="group" aria-label={text.count(at + 1, n)}>
              {cards.map((c, k) => (
                <article
                  key={c}
                  className={`letter-card card-${c} ${k === at ? 'is-top' : 'is-behind'} ${leaving === k ? 'is-leaving' : ''}`}
                  aria-hidden={k !== at}
                  inert={k !== at}
                  onClick={k === at ? onCard : undefined}
                >
                  {card(c)}
                </article>
              ))}
            </div>
            {n > 1 && (
              <>
                <button ref={hint} type="button" className="letter-hint" onClick={() => go(1)}>
                  {(at === n - 1 ? text.first : text.next)[device]} ▸
                </button>
                <div className="letter-dots" aria-hidden="true">
                  {cards.map((c, k) => (
                    <i key={c} className={k === at ? 'is-on' : ''} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
