// The Christmas look (src/lib/christmas.ts): a pine garland hung in shallow swags, red bows at the
// pins, and small lights along it that twinkle. It hangs from the landing page's bar and across
// the top of your tree's view. Pixel art in steps of the cards' border (3 CSS px); it fits its
// width with whole swags, so it looks the same on a phone and a wide screen.

import { memo, useEffect, useRef, useState, type ReactElement } from 'react';
import { christmasLook } from '../lib/christmas';

const PX = 3; // CSS px per art pixel
const SWAG = 46; // about this many art pixels from one pin to the next
const SAG = 5; // how far each swag dips
const H = SAG + 9; // the strip's height, in art pixels

const BOW = ['##.##', '.###.', '#.#.#']; // tied at each pin
const LIGHTS = ['red', 'gold', 'green', 'blue'];

/** A steady little random number for each pixel, so the needles don't move between renders. */
function hash(x: number, k: number): number {
  const s = Math.sin(x * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

type Px = 'd' | 'm' | 'l' | 'r';

/** The garland for a strip this many art pixels wide: its pixels, run by run, and its lights. */
function build(W: number) {
  const n = Math.max(1, Math.round(W / SWAG));
  const span = W / n;
  const grid: (Px | '')[][] = Array.from({ length: H }, () => Array<Px | ''>(W).fill(''));
  const set = (x: number, y: number, c: Px) => {
    if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c;
  };
  const mid = (x: number) => {
    const t = (x % span) / span;
    return 2 + Math.round(SAG * Math.sin(Math.PI * t));
  };
  for (let x = 0; x < W; x++) {
    const y = mid(x);
    // three rows of needles: lit on top, dark underneath, and a few tufts sticking out
    set(x, y - 1, hash(x, 1) > 0.45 ? 'l' : 'm');
    set(x, y, hash(x, 2) > 0.3 ? 'm' : 'd');
    set(x, y + 1, hash(x, 3) > 0.4 ? 'd' : 'm');
    if (hash(x, 4) > 0.62) set(x, y - 2, 'm');
    if (hash(x, 5) > 0.66) set(x, y + 2, 'd');
  }
  // a bow at every pin, the two ends too
  for (let k = 0; k <= n; k++) {
    const px = Math.min(W - 3, Math.max(2, Math.round(k * span)));
    BOW.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && set(px - 2 + i, j, 'r')));
  }
  const rects: ReactElement[] = [];
  grid.forEach((row, y) => {
    let from = 0;
    for (let x = 1; x <= W; x++)
      if (x === W || row[x] !== row[from]) {
        if (row[from]) rects.push(<rect key={`${from},${y}`} className={`gl-${row[from]}`} x={from} y={y} width={x - from} height={1} />);
        from = x;
      }
  });
  // a light every few pixels, hanging just under the needles (none right at the pins)
  const bulbs: ReactElement[] = [];
  for (let x = 3, i = 0; x < W - 2; x += 5) {
    const t = (x % span) / span;
    if (t < 0.08 || t > 0.92) continue;
    const y = mid(x) + 2;
    bulbs.push(
      <rect
        key={x}
        className={`gl-bulb is-${LIGHTS[i % LIGHTS.length]}`}
        x={x}
        y={y}
        width={1}
        height={2}
        style={{ animationDelay: `${((i * 0.53) % 2.4).toFixed(2)}s` }}
      />,
    );
    i++;
  }
  return { rects, bulbs };
}

const Strip = memo(function Strip({ W }: { W: number }) {
  const { rects, bulbs } = build(W);
  return (
    <svg width={W * PX} height={H * PX} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">
      {rects}
      <g className="gl-lights">{bulbs}</g>
    </svg>
  );
});

/** The garland, across the top of whatever it's put in (that needs a position). */
export default function Garland({ className = '' }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const on = christmasLook();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.floor(el.clientWidth / PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [on]);

  if (!on) return null;
  return (
    <div ref={box} className={`garland ${className}`} aria-hidden="true">
      {W >= 20 && <Strip W={W} />}
    </div>
  );
}
