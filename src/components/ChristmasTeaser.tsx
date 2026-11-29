// The Christmas special's teaser: everything coming in December, shown as dark pixel silhouettes
// in a snowy night. Tap one to guess what it is. It opens by itself once as the garden opens
// (src/App.tsx, src/lib/christmas.ts), and from Menu → More until Christmas is over.

import { memo, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type { Profile } from '../lib/backend';
import { stageFor } from '../lib/growth';
import { useLang, useT, type Lang } from '../lib/i18n';
import { speciesOf } from '../scene/species';
import { Avatar } from './Avatar';
import {
  BALL, BULB, CANE, COVERS, DAVID_SWING, DAVID_THROW, FAR_PINE, GIFT, GOLIATH, LANTERN, PAROL, PLAIN_TREE, SNOWMAN, SNOWMAN_WAVE,
  STAR, STICK,
  sizeOf, type PixelMap,
} from './christmas-sprites';
import './christmas-teaser.css';

type DecoId = 'bulbs' | 'sticks' | 'parol' | 'ball' | 'cane' | 'snowman' | 'gifts' | 'lantern';
type CoverId = (typeof COVERS)[number]['id'];
type LegendId = 'star' | 'snowman' | 'david';

const TEXT: Record<
  Lang,
  {
    kicker: string;
    title: string;
    lead: string;
    plainTitle: string;
    plain: string;
    decoTitle: string;
    deco: string;
    coverTitle: string;
    cover: string;
    yourCard: string;
    legendTitle: string;
    legend: string;
    legendTag: string;
    guess: string;
    when: string;
    menu: string;
    deco_: Record<DecoId, string>;
    cover_: Record<CoverId, string>;
    legend_: Record<LegendId, string>;
  }
> = {
  en: {
    kicker: 'Christmas special · December',
    title: 'Christmas is coming to Rooted',
    lead: 'This December, your garden gets ready for Christmas. Here is a first look, still in the dark. Tap a shape to guess what it is.',
    plainTitle: 'A snowy plain',
    plain: 'Snow covers the land around your tree.',
    decoTitle: 'Decorations for your tree',
    deco: 'Hang them on your tree.',
    coverTitle: 'Profile covers · Christmas edition',
    cover: 'A cover picture for your profile. Your friends see it behind your name in their Friends list, like this:',
    yourCard: 'Your card, with a cover',
    legendTitle: 'Legendary items',
    legend: 'Special items that move.',
    legendTag: 'Legendary',
    guess: 'Guess this item',
    when: 'Coming this December.',
    menu: 'Christmas special',
    deco_: {
      bulbs: 'Christmas lights: bulbs',
      sticks: 'Christmas lights: sticks',
      parol: 'Parol',
      ball: 'Christmas ball',
      cane: 'Candy cane',
      snowman: 'Snowman',
      gifts: 'Gifts',
      lantern: 'Lantern',
    },
    cover_: { gifts: 'Gifts', snowman: 'Snowman', cat: 'Cat in a Santa hat', tree: 'Christmas tree' },
    legend_: { star: 'Shooting star', snowman: 'Waving snowman', david: 'David and Goliath' },
  },
  tl: {
    kicker: 'Pamaskong espesyal · Disyembre',
    title: 'Darating ang Pasko sa Rooted',
    lead: 'Ngayong Disyembre, maghahanda para sa Pasko ang iyong hardin. Narito ang unang silip, nasa dilim pa. I-tap ang isang hugis para hulaan kung ano ito.',
    plainTitle: 'Maniyebeng kapatagan',
    plain: 'Tatakpan ng niyebe ang lupain sa paligid ng iyong puno.',
    decoTitle: 'Mga dekorasyon para sa iyong puno',
    deco: 'Isabit ang mga ito sa iyong puno.',
    coverTitle: 'Mga cover ng profile · Pamaskong edisyon',
    cover: 'Isang cover na larawan para sa iyong profile. Makikita ito ng iyong mga kaibigan sa likod ng iyong pangalan sa kanilang listahan ng Mga Kaibigan, ganito:',
    yourCard: 'Ang iyong card, may cover',
    legendTitle: 'Mga maalamat na item',
    legend: 'Mga espesyal na item na gumagalaw.',
    legendTag: 'Maalamat',
    guess: 'Hulaan ang item na ito',
    when: 'Darating ngayong Disyembre.',
    menu: 'Pamaskong espesyal',
    deco_: {
      bulbs: 'Christmas lights: bombilya',
      sticks: 'Christmas lights: patpat',
      parol: 'Parol',
      ball: 'Christmas ball',
      cane: 'Candy cane',
      snowman: 'Snowman',
      gifts: 'Mga regalo',
      lantern: 'Lampara',
    },
    cover_: { gifts: 'Mga regalo', snowman: 'Snowman', cat: 'Pusang may sombrero ni Santa', tree: 'Christmas tree' },
    legend_: { star: 'Bulalakaw', snowman: 'Kumakaway na snowman', david: 'David at Goliath' },
  },
};

/** The menu's label for the teaser (Menu → More). */
export function useChristmasMenuLabel(): string {
  return TEXT[useLang()].menu;
}

/** The teaser's words, for what else tells of the Christmas special (the landing page's events). */
export function useChristmasText() {
  return TEXT[useLang()];
}

const DECOS: [DecoId, PixelMap][] = [
  ['bulbs', BULB],
  ['sticks', STICK],
  ['parol', PAROL],
  ['ball', BALL],
  ['cane', CANE],
  ['snowman', SNOWMAN],
  ['gifts', GIFT],
  ['lantern', LANTERN],
];

// ---------- drawing a silhouette ----------

/**
 * A pixel map as a dark shape, one rect per run of same-coloured pixels: the shape, its inner
 * lines a shade lighter, and a faint rim on the top and left edges, as if lit from behind.
 */
const Sil = memo(function Sil({ map, x = 0, y = 0 }: { map: PixelMap; x?: number; y?: number }) {
  const at = (i: number, j: number) => (map[j]?.[i] ?? '.') !== '.';
  const rects: ReactElement[] = [];
  map.forEach((row, j) => {
    let run = '', from = 0;
    const flush = (end: number) => {
      if (run) rects.push(<rect key={`${from},${j}`} className={`xs-${run}`} x={x + from} y={y + j} width={end - from} height={1} />);
    };
    for (let i = 0; i <= row.length; i++) {
      const ch = row[i] ?? '.';
      const kind = ch === '.' ? '' : !at(i, j - 1) || !at(i - 1, j) ? 'r' : ch === '+' ? 'd' : 'b';
      if (kind !== run) {
        flush(i);
        run = kind;
        from = i;
      }
    }
  });
  return <>{rects}</>;
});

export function SilSvg({ map, pad = 1 }: { map: PixelMap; pad?: number }) {
  const { w, h } = sizeOf(map);
  return (
    <svg className="xmas-sil" viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`} shapeRendering="crispEdges" aria-hidden="true">
      <Sil map={map} />
    </svg>
  );
}

// ---------- the pieces ----------

/** Pixel snowflakes drifting down behind everything. */
export function Snow() {
  return (
    <div className="xmas-snow" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          className="xmas-flake"
          style={{
            left: `${(i * 37) % 100}%`,
            width: i % 5 === 0 ? 4 : 2,
            height: i % 5 === 0 ? 4 : 2,
            animationDuration: `${7 + ((i * 13) % 9)}s`,
            animationDelay: `${-((i * 7) % 16)}s`,
          }}
        />
      ))}
    </div>
  );
}

/** The snowy plain, still dark: drifts of snow under a moon, and a tree with its lights waking up. */
export function Plain() {
  const W = 120, H = 40;
  const tx = 45, ty = H - 4 - PLAIN_TREE.length; // the tree's roots sink into the near drifts
  const far: ReactElement[] = [], near: ReactElement[] = [], pines: ReactElement[] = [];
  const farTop = (x: number) => H - Math.round(11 + 3 * Math.sin(x * 0.07 + 1) + 2 * Math.sin(x * 0.19));
  for (let x = 0; x < W; x++) {
    const f = farTop(x);
    const n = H - Math.round(5 + 1.5 * Math.sin(x * 0.11 + 2) + Math.sin(x * 0.31));
    far.push(<rect key={x} x={x} y={f} width={1} height={H - f} />);
    near.push(<rect key={x} className="xmas-near-top" x={x} y={n} width={1} height={1} />, <rect key={`${x}b`} x={x} y={n + 1} width={1} height={H - n - 1} />);
  }
  [4, 11, 20, 84, 95, 104, 113].forEach((x) => pines.push(<Sil key={x} map={FAR_PINE} x={x} y={farTop(x + 2) - FAR_PINE.length + 1} />));
  // three strings of lights draped across the leaves, a bulb every other pixel
  const lights: [number, number, number][] = [];
  ([[8, 6, 22, 6, 3], [4, 10, 26, 10, 4], [8, 14, 22, 14, 2]] as const).forEach(([x0, y0, x1, y1, sag], k) => {
    for (let x = x0; x <= x1; x += 2) {
      const t = (x - x0) / (x1 - x0);
      const y = Math.round(y0 + (y1 - y0) * t + sag * Math.sin(Math.PI * t));
      if ((PLAIN_TREE[y]?.[x] ?? '.') !== '.') lights.push([x, y, k]);
    }
  });
  const colors = ['r', 'y', 'g', 'b'];
  return (
    <svg className="xmas-plain-art" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">
      {[[12, 6], [30, 3], [44, 9], [80, 4], [108, 14], [20, 15], [100, 2], [63, 2], [72, 10]].map(([x, y]) => (
        <rect key={`${x}-${y}`} className="xmas-star" x={x} y={y} width={1} height={1} />
      ))}
      <g className="xmas-moon">
        <rect x={93} y={4} width={5} height={7} />
        <rect x={92} y={5} width={7} height={5} />
      </g>
      <rect className="xmas-moon-dent" x={94} y={6} width={1} height={1} />
      <rect className="xmas-moon-dent" x={96} y={8} width={2} height={1} />
      <g className="xmas-far">
        {far}
        {pines}
      </g>
      <g className="xmas-plain-tree">
        <Sil map={PLAIN_TREE} x={tx} y={ty} />
      </g>
      {lights.map(([x, y, k], i) => (
        <rect
          key={i}
          className={`xmas-tw xmas-tw-${colors[(i + k) % colors.length]}`}
          x={tx + x}
          y={ty + y}
          width={1}
          height={1}
          style={{ animationDelay: `${((i * 0.37) % 2.6).toFixed(2)}s` }}
        />
      ))}
      <g className="xmas-near">{near}</g>
    </svg>
  );
}

/** A silhouette in a tile; tapping it shows its name (and tapping again hides it). */
function Mystery({ name, guess, children, legendary }: { name: string; guess: string; children: ReactNode; legendary?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <button
      type="button"
      className={`xmas-tile ${legendary ? 'xmas-tile-legend' : ''} ${shown ? 'is-shown' : ''}`}
      onClick={() => setShown((s) => !s)}
      aria-label={shown ? name : guess}
    >
      {legendary && <span className="xmas-legend-tag">{legendary}</span>}
      <span className="xmas-glow">{children}</span>
      <span className="xmas-name" aria-hidden="true">
        {shown ? name : '???'}
      </span>
    </button>
  );
}

function CoverArt({ map }: { map: PixelMap }) {
  const { w, h } = sizeOf(map);
  return (
    <svg className="xmas-cover-art" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      <Sil map={map} />
    </svg>
  );
}

function ShootingStar() {
  return (
    <svg className="xmas-sil" viewBox="0 0 32 24" shapeRendering="crispEdges" aria-hidden="true">
      {[[4, 3], [26, 5], [12, 18], [28, 19], [19, 2]].map(([x, y]) => (
        <rect key={`${x}-${y}`} className="xs-d" x={x} y={y} width={1} height={1} />
      ))}
      <g className="xmas-shoot">
        <Sil map={STAR} x={6} y={8} />
      </g>
    </svg>
  );
}

const LITTLE_DRIFT: PixelMap = ['......##########......', '..####################..', '##########################'];

function WavingSnowman() {
  return (
    <svg className="xmas-sil" viewBox="0 0 32 24" shapeRendering="crispEdges" aria-hidden="true">
      <g className="xmas-wave-a">
        <Sil map={SNOWMAN} x={9} y={3} />
      </g>
      <g className="xmas-wave-b">
        <Sil map={SNOWMAN_WAVE} x={9} y={3} />
      </g>
      <Sil map={LITTLE_DRIFT} x={3} y={21} />
    </svg>
  );
}

function DavidAndGoliath() {
  return (
    <svg className="xmas-sil" viewBox="0 0 40 24" shapeRendering="crispEdges" aria-hidden="true">
      <g className="xmas-goliath">
        <Sil map={GOLIATH} x={22} y={4} />
      </g>
      <g className="xmas-dg-a">
        <Sil map={DAVID_SWING} x={3} y={12} />
      </g>
      <g className="xmas-dg-b">
        <Sil map={DAVID_THROW} x={3} y={12} />
      </g>
      <rect className="xmas-stone xs-r" x={12} y={17} width={1} height={1} />
    </svg>
  );
}

// ---------- the teaser ----------

export default function ChristmasTeaser({ me, points, onClose }: { me: Profile | null; points: number; onClose(): void }) {
  const lang = useLang();
  const t = useT();
  const x = TEXT[lang];
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const name = me?.display_name ?? '…';
  const cat = COVERS.find((c) => c.id === 'cat') ?? COVERS[0];

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="xmas" role="dialog" aria-modal="true" aria-labelledby="xmas-title" tabIndex={-1}>
        <Snow />
        <div className="xmas-body">
          <header className="xmas-head">
            <button className="btn btn-small xmas-x" onClick={onClose}>
              {t.close}
            </button>
            <span className="xmas-kicker">{x.kicker}</span>
            <h2 id="xmas-title" className="xmas-title">
              {x.title}
            </h2>
            <p className="xmas-lead">{x.lead}</p>
          </header>

          <section className="xmas-section">
            <h3 className="xmas-h">{x.plainTitle}</h3>
            <p className="xmas-p">{x.plain}</p>
            <div className="xmas-plain">
              <Plain />
            </div>
          </section>

          <section className="xmas-section">
            <h3 className="xmas-h">{x.decoTitle}</h3>
            <p className="xmas-p">{x.deco}</p>
            <div className="xmas-grid xmas-grid-deco">
              {DECOS.map(([id, map]) => (
                <Mystery key={id} name={x.deco_[id]} guess={x.guess}>
                  <SilSvg map={map} />
                </Mystery>
              ))}
            </div>
          </section>

          <section className="xmas-section">
            <h3 className="xmas-h">{x.coverTitle}</h3>
            <p className="xmas-p">{x.cover}</p>
            <figure className="xmas-card-demo">
              <div className="xmas-card">
                <CoverArt map={cat.map} />
                <Avatar value={me?.avatar} name={name} />
                <span className="xmas-card-name">{name}</span>
                <span className="xmas-card-meta">
                  {t.species[speciesOf(me?.tree).id].name} · {t.stages[stageFor(points).index]} · {points}
                </span>
              </div>
              <figcaption className="xmas-card-label">{x.yourCard}</figcaption>
            </figure>
            <div className="xmas-grid xmas-grid-covers">
              {COVERS.map((c) => (
                <Mystery key={c.id} name={x.cover_[c.id]} guess={x.guess}>
                  <CoverArt map={c.map} />
                </Mystery>
              ))}
            </div>
          </section>

          <section className="xmas-section">
            <h3 className="xmas-h xmas-h-legend">{x.legendTitle}</h3>
            <p className="xmas-p">{x.legend}</p>
            <div className="xmas-grid xmas-grid-legend">
              <Mystery name={x.legend_.star} guess={x.guess} legendary={x.legendTag}>
                <ShootingStar />
              </Mystery>
              <Mystery name={x.legend_.snowman} guess={x.guess} legendary={x.legendTag}>
                <WavingSnowman />
              </Mystery>
              <Mystery name={x.legend_.david} guess={x.guess} legendary={x.legendTag}>
                <DavidAndGoliath />
              </Mystery>
            </div>
          </section>

          <footer className="xmas-foot">
            <p className="xmas-when">{x.when}</p>
            <button className="btn btn-primary xmas-ok" onClick={onClose}>
              {t.close}
            </button>
          </footer>
        </div>
      </div>
    </>
  );
}
