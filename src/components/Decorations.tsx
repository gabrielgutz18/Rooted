// Menu → Decorations: the Christmas decorations, each in its own tab, in two groups.
//
//   On the tree, one at a time: the Christmas lights (src/lib/lights.ts, legendary), the Christmas
//   balls (src/lib/balls.ts, common), the hanging star (epic), candy canes and lanterns (common,
//   src/lib/decor.ts). Hanging one takes the others down (src/App.tsx does that).
//   On the land, as many as you like, with whatever hangs on the tree: the snowman and the gifts.
//   Scenery, the land itself, with everything else: the snowy plain (snow over the land around the tree).
//
// Opens inside the side menu, like My profile. The lights have a style (bulbs on a string, or hanging
// sticks: glowing tubes), an effect (blink, breathe, fade in and out) and colours, from a ready-made
// set or your own by HEX; the balls have colours; the rest just go up or come down. Every change
// shows on the tree straight away and is kept on this device; what's showing is saved on your profile
// too, so friends who visit see it (src/lib/shared-decor.ts). Only the admin has each one while it's
// being tried out, and the admin's switch at the top of its tab (Only me / Everyone) releases it to
// every member (canHave, src/lib/releases.ts).

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react';
import { BALL_COLORS, type Balls } from '../lib/balls';
import { RARITY, isOrnament, isScenery, type Deco, type Decos, type Rarity } from '../lib/decor';
import { useLang, useT, type Lang } from '../lib/i18n';
import {
  CANE_BIG, CANE_PAL, GIFTS, GIFTS_PAL, LANTERN_BIG, LANTERN_GLOW, LANTERN_PAL, SNOWMAN, SNOWMAN_PAL, STAR_BIG, STAR_GLOW, STAR_PAL,
  artSize, type Art, type ArtPal,
} from '../scene/decor-art';
import {
  LIGHT_EFFECTS, LIGHT_PRESETS, LIGHT_PRESET_IDS, LIGHT_STYLES, MAX_COLORS, lightLevel, parseHex, tubeLevel, tubeStar,
  type LightEffect, type LightPreset, type LightStyle, type Lights,
} from '../lib/lights';
import { SNOWFIELD, SNOWFIELD_PAL } from '../scene/snowfield-art';
import './decorations.css';

const TEXT = {
  en: {
    title: 'Decorations',
    testing: 'Only you can see this while you try it out. Friends who visit your tree don’t see it yet.',
    released: 'Your lights show on your tree, and friends who visit see them too.',
    admin: 'Admin',
    whoHas: (name: string) => `Who has the ${name}`,
    items: 'Your decorations',
    common: 'Common',
    epic: 'Epic',
    onTree: 'On your tree',
    onLand: 'Beside your tree',
    groupTree: 'On the tree · one at a time',
    groupLand: 'On the land · as many as you like',
    groupScenery: 'Scenery · the land around your tree',
    onScene: 'Around your tree',
    sceneryOn: 'Cover my land in snow',
    sceneryAny: 'Scenery goes with every decoration, on the tree and on the land.',
    oneDeco: (other: string) => `One hanging decoration per tree: hanging these takes down the ${other}.`,
    landAny: 'Land decorations go with anything: as many as you like, and one hanging decoration on the tree.',
    place: 'Put it beside my tree',
    deco: {
      star: {
        name: 'Hanging star',
        preview: 'How your stars look',
        hint: 'Little gold stars that glow yellow, brighter as it gets dark. Now and then one twinkles.',
        released: 'Your stars show on your tree, and friends who visit see them too.',
      },
      canes: {
        name: 'Candy cane',
        preview: 'How your candy canes look',
        hint: 'Red and white, hung by their hooks all over your tree.',
        released: 'Your candy canes show on your tree, and friends who visit see them too.',
      },
      lanterns: {
        name: 'Lantern',
        preview: 'How your lanterns look',
        hint: 'Mini lanterns hanging in your tree, each with a warm little light.',
        released: 'Your lanterns show on your tree, and friends who visit see them too.',
      },
      snowman: {
        name: 'Snowman',
        preview: 'How your snowman looks',
        hint: 'It stands on the land beside your tree, in a little drift of snow.',
        released: 'Your snowman stands beside your tree, and friends who visit see it too.',
      },
      gifts: {
        name: 'Gifts',
        preview: 'How your gifts look',
        hint: 'A little pile of wrapped gifts on the land under your tree.',
        released: 'Your gifts sit beside your tree, and friends who visit see them too.',
      },
      snowfield: {
        name: 'Snowy plain',
        preview: 'How your snowy plain looks',
        hint: 'Snow covers the land around your tree: the hills, the meadow and the little trees far off. It settles on your tree’s leaves and branches too, and a lake freezes over.',
        released: 'Your snowy plain shows around your tree, and friends who visit see it too.',
      },
    },
    balls: {
      name: 'Christmas balls',
      preview: 'How your balls look',
      hint: 'Every kind of tree has them in its own places.',
      released: 'Your Christmas balls show on your tree, and friends who visit see them too.',
      colorsHint: 'The balls take these colours in turn. Pick one to change it.',
      reset: 'Back to red, blue, yellow and green',
    },
    onlyMe: { name: 'Only me', note: 'Hidden from everyone else. They see Decorations as “Soon”.' },
    everyone: { name: 'Everyone', note: 'Every member gets them in Menu → Decorations, for their own tree.' },
    saving: 'Saving…',
    name: 'Christmas lights',
    legendary: 'Legendary',
    preview: 'How your lights look',
    hang: 'Hang them on my tree',
    hangHint: 'Every kind of tree is hung its own way.',
    style: 'Style',
    styles: {
      string: { name: 'Bulbs on a string', note: 'Wound round the trunk and strung across the leaves.' },
      sticks: { name: 'Hanging sticks', note: 'Glowing tubes hanging all through the tree.' },
    },
    effect: 'Effect',
    effects: {
      blink: { name: 'Blink', note: 'On and off, every other bulb in turn.' },
      breathe: { name: 'Breathe', note: 'All of them glow up and down together, slowly.' },
      fade: { name: 'Fade in and out', note: 'One after another, like a wave. On sticks, like falling stars.' },
    },
    colors: 'Colours',
    colorsHint: 'The bulbs take these colours in turn. Pick one to change it.',
    colorN: (n: number, hex: string) => `Colour ${n}: ${hex}`,
    pick: 'Pick a colour',
    hex: 'HEX',
    badHex: 'Write a colour like #FF3B30.',
    add: 'Add colour',
    remove: 'Remove',
    presets: 'Ready-made sets',
    preset: {
      classic: 'Classic',
      warm: 'Warm white',
      candy: 'Candy cane',
      ice: 'Ice',
      rainbow: 'Rainbow',
    },
  },
  tl: {
    title: 'Mga dekorasyon',
    testing: 'Ikaw lang ang nakakakita nito habang sinusubukan mo. Hindi pa ito nakikita ng mga kaibigang bumibisita sa puno mo.',
    released: 'Makikita ang mga ilaw mo sa iyong puno, pati ng mga kaibigang bumibisita.',
    admin: 'Admin',
    whoHas: (name: string) => `Sino ang may ${name}`,
    items: 'Mga dekorasyon mo',
    common: 'Karaniwan',
    epic: 'Epiko',
    onTree: 'Nasa puno mo',
    onLand: 'Nasa tabi ng puno mo',
    groupTree: 'Sa puno · isa lang',
    groupLand: 'Sa lupa · kahit ilan',
    groupScenery: 'Tanawin · ang lupain sa paligid ng puno mo',
    onScene: 'Nasa paligid ng puno mo',
    sceneryOn: 'Takpan ng niyebe ang lupain ko',
    sceneryAny: 'Puwedeng isabay ang tanawin sa lahat ng dekorasyon, sa puno man o sa lupa.',
    oneDeco: (other: string) => `Isang nakasabit na dekorasyon bawat puno: kapag isinabit ito, matatanggal ang ${other}.`,
    landAny: 'Puwedeng pagsabayin ang mga dekorasyon sa lupa: kahit ilan, kasama ang isang nakasabit sa puno.',
    place: 'Ilagay sa tabi ng puno ko',
    deco: {
      star: {
        name: 'Nakabiting bituin',
        preview: 'Ganito ang iyong mga bituin',
        hint: 'Maliliit na gintong bituin na kumikinang nang dilaw, mas maliwanag pagdilim. Paminsan-minsan, may kumikislap.',
        released: 'Makikita ang iyong mga bituin sa iyong puno, pati ng mga kaibigang bumibisita.',
      },
      canes: {
        name: 'Candy cane',
        preview: 'Ganito ang iyong mga candy cane',
        hint: 'Pula at puti, nakasabit sa kanilang kawit sa buong puno mo.',
        released: 'Makikita ang iyong mga candy cane sa iyong puno, pati ng mga kaibigang bumibisita.',
      },
      lanterns: {
        name: 'Lampara',
        preview: 'Ganito ang iyong mga lampara',
        hint: 'Maliliit na lamparang nakabitin sa puno mo, may munting mainit na liwanag ang bawat isa.',
        released: 'Makikita ang iyong mga lampara sa iyong puno, pati ng mga kaibigang bumibisita.',
      },
      snowman: {
        name: 'Snowman',
        preview: 'Ganito ang iyong snowman',
        hint: 'Nakatayo ito sa lupa sa tabi ng puno mo, sa munting tumpok ng niyebe.',
        released: 'Nakatayo ang iyong snowman sa tabi ng puno mo, at makikita rin ito ng mga kaibigang bumibisita.',
      },
      gifts: {
        name: 'Mga regalo',
        preview: 'Ganito ang iyong mga regalo',
        hint: 'Isang munting tumpok ng nakabalot na regalo sa lupa, sa ilalim ng puno mo.',
        released: 'Nasa tabi ng puno mo ang iyong mga regalo, at makikita rin ito ng mga kaibigang bumibisita.',
      },
      snowfield: {
        name: 'Maniyebeng kapatagan',
        preview: 'Ganito ang iyong maniyebeng kapatagan',
        hint: 'Tatakpan ng niyebe ang lupain sa paligid ng puno mo: ang mga burol, ang parang at ang maliliit na puno sa malayo. Lalatag din ito sa mga dahon at sanga ng puno mo, at magyeyelo ang lawa.',
        released: 'Makikita ang iyong maniyebeng kapatagan sa paligid ng puno mo, pati ng mga kaibigang bumibisita.',
      },
    },
    balls: {
      name: 'Christmas balls',
      preview: 'Ganito ang iyong mga bola',
      hint: 'May sariling puwesto ang mga ito sa bawat uri ng puno.',
      released: 'Makikita ang iyong Christmas balls sa iyong puno, pati ng mga kaibigang bumibisita.',
      colorsHint: 'Salitan ang mga kulay na ito sa mga bola. Pumili ng isa para baguhin ito.',
      reset: 'Ibalik sa pula, asul, dilaw at berde',
    },
    onlyMe: { name: 'Ako lang', note: 'Nakatago sa iba. “Malapit na” ang nakikita nila sa Mga dekorasyon.' },
    everyone: { name: 'Lahat', note: 'Makukuha ito ng bawat miyembro sa Menu → Mga dekorasyon, para sa sarili nilang puno.' },
    saving: 'Sine-save…',
    name: 'Christmas lights',
    legendary: 'Maalamat',
    preview: 'Ganito ang iyong mga ilaw',
    hang: 'Isabit sa puno ko',
    hangHint: 'Iba-iba ang pagkakasabit sa bawat uri ng puno.',
    style: 'Istilo',
    styles: {
      string: { name: 'Bombilya sa kable', note: 'Nakapulupot sa katawan ng puno at nakalaylay sa mga dahon.' },
      sticks: { name: 'Nakabiting patpat', note: 'Kumikinang na mga tubo na nakabitin sa buong puno.' },
    },
    effect: 'Epekto',
    effects: {
      blink: { name: 'Kumukurap', note: 'Sindi at patay, salitan ang mga bombilya.' },
      breathe: { name: 'Humihinga', note: 'Sabay-sabay na lumiliwanag at dumidilim, dahan-dahan.' },
      fade: { name: 'Dahan-dahang sindi at patay', note: 'Isa-isa, parang alon. Sa patpat, parang bulalakaw.' },
    },
    colors: 'Mga kulay',
    colorsHint: 'Salitan ang mga kulay na ito sa mga bombilya. Pumili ng isa para baguhin ito.',
    colorN: (n: number, hex: string) => `Kulay ${n}: ${hex}`,
    pick: 'Pumili ng kulay',
    hex: 'HEX',
    badHex: 'Isulat ang kulay na gaya ng #FF3B30.',
    add: 'Magdagdag ng kulay',
    remove: 'Alisin',
    presets: 'Mga handang set',
    preset: {
      classic: 'Klasiko',
      warm: 'Mainit na puti',
      candy: 'Candy cane',
      ice: 'Yelo',
      rainbow: 'Bahaghari',
    },
  },
} satisfies Record<
  Lang,
  {
    styles: Record<LightStyle, { name: string; note: string }>;
    effects: Record<LightEffect, { name: string; note: string }>;
    preset: Record<LightPreset, string>;
    deco: Record<Deco, { name: string; preview: string; hint: string; released: string }>;
    [k: string]: unknown;
  }
>;

// ---------- the preview ----------

const W = 64; // the preview's size, in art pixels
const H = 24;
const TOP = 4; // where the branch ends and the sticks hang from

interface Shape {
  /** the parts that don't light up: the branch, and the wire */
  wires: ReactElement[];
  /** each bulb, in order along the string (as on the tree); `dot`: a tiny fairy light wound round the branch */
  bulbs: { x: number; y: number; dot: boolean }[];
  /** each hanging stick */
  tubes: { x: number; len: number }[];
}

function shapeFor(style: LightStyle): Shape {
  const wires: ReactElement[] = [<rect key="branch" className="lt-branch" x={0} y={1} width={W} height={TOP - 1} />];
  const bulbs: Shape['bulbs'] = [];
  const tubes: Shape['tubes'] = [];
  if (style === 'string') {
    // fairy lights wound round the branch (only the turns in front show)…
    for (let x = 1; x < W; x += 2) {
      const a = (x / 6) * 2 * Math.PI;
      if (Math.cos(a) > 0.2) bulbs.push({ x, y: Math.round(2 + Math.sin(a) * 1.2), dot: true });
    }
    // …and bulbs strung under it in two swags, one every 5 pixels
    for (const [x0, x1, y0, sag] of [[1, 33, 7, 8], [31, 63, 6, 9]] as const)
      for (let x = x0; x <= x1; x++) {
        const y = Math.round(y0 + sag * Math.sin((Math.PI * (x - x0)) / (x1 - x0)));
        wires.push(<rect key={`w${x0}-${x}`} className="lt-wire" x={x} y={y} width={1} height={1} />);
        if ((x - x0) % 5 === 2) bulbs.push({ x, y, dot: false });
      }
  } else {
    [4, 11, 18, 25, 32, 39, 46, 53, 60].forEach((x, k) => tubes.push({ x, len: [12, 17, 10, 19, 14, 11, 18, 13, 15][k] }));
  }
  return { wires, bulbs, tubes };
}

/** What lights up of a bulb hanging under the wire at (x, y), or of a tiny fairy light. */
function BulbShape({ x, y, dot, fill }: { x: number; y: number; dot: boolean; fill: string }) {
  if (dot) return <rect x={x} y={y} width={1} height={1} fill={fill} />;
  return (
    <>
      <rect x={x - 1} y={y + 1} width={3} height={1} fill={fill} />
      <rect x={x} y={y + 2} width={1} height={1} fill={fill} />
    </>
  );
}

/** The lights on a little night scene, with the chosen style, colours and effect, moving. */
function Preview({ lights, label }: { lights: Lights; label: string }) {
  const { wires, bulbs, tubes } = shapeFor(lights.style);
  const lit = useRef<(SVGGElement | null)[]>([]);
  const halo = useRef<(SVGGElement | null)[]>([]);
  const segs = useRef<(SVGRectElement | null)[][]>([]);
  const glows = useRef<(SVGRectElement | null)[][]>([]);
  const stars = useRef<(SVGGElement | null)[]>([]);
  const { effect, style } = lights;

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lens = shapeFor(style).tubes.map((tube) => tube.len);
    const start = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      lit.current.forEach((el, i) => {
        if (!el) return;
        const lv = lightLevel(effect, t, i, still);
        el.style.opacity = String(lv);
        const h = halo.current[i];
        if (h) h.style.opacity = String(lv * 0.3);
      });
      lens.forEach((len, k) => {
        for (let d = 0; d < len; d++) {
          const lv = tubeLevel(effect, t, k, d / (len - 1), still);
          const s = segs.current[k]?.[d], g = glows.current[k]?.[d];
          if (s) s.style.opacity = String(lv);
          if (g) g.style.opacity = String(lv * 0.3);
        }
        const star = stars.current[k];
        if (!star) return;
        const st = tubeStar(effect, t, k, still);
        star.style.opacity = st ? String(st.lv) : '0';
        if (st) star.setAttribute('transform', `translate(0 ${Math.round(st.f * (len - 1))})`);
      });
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [effect, style]);

  return (
    <svg className="lt-preview" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect className="lt-sky" x={0} y={0} width={W} height={H} />
      {wires}
      {bulbs.map(({ x, y, dot }, i) => {
        const col = lights.colors[i % lights.colors.length];
        return (
          <g key={i} className="lt-bulb" data-color={col}>
            <g ref={(el) => void (halo.current[i] = el)} fill={col} opacity={0}>
              {dot ? (
                <>
                  <rect x={x - 1} y={y} width={3} height={1} />
                  <rect x={x} y={y - 1} width={1} height={3} />
                </>
              ) : (
                <>
                  <rect x={x - 2} y={y + 1} width={5} height={2} />
                  <rect x={x - 1} y={y} width={3} height={4} />
                </>
              )}
            </g>
            <g opacity={0.3}>
              <BulbShape x={x} y={y} dot={dot} fill={col} />
            </g>
            <g ref={(el) => void (lit.current[i] = el)} opacity={0}>
              <BulbShape x={x} y={y} dot={dot} fill={col} />
            </g>
          </g>
        );
      })}
      {tubes.map(({ x, len }, k) => {
        const col = lights.colors[k % lights.colors.length];
        return (
          <g key={`t${k}`} className="lt-tube" data-color={col}>
            <rect className="lt-frost" x={x} y={TOP} width={1} height={len} />
            {Array.from({ length: len }, (_, d) => (
              <g key={d}>
                <rect ref={(el) => void ((glows.current[k] ??= [])[d] = el)} x={x - 1} y={TOP + d} width={3} height={1} fill={col} opacity={0} />
                <rect ref={(el) => void ((segs.current[k] ??= [])[d] = el)} x={x} y={TOP + d} width={1} height={1} fill={col} opacity={0} />
              </g>
            ))}
            <g ref={(el) => void (stars.current[k] = el)} className="lt-star" opacity={0}>
              <rect x={x - 2} y={TOP} width={5} height={1} />
              <rect x={x} y={TOP - 2} width={1} height={5} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** A tiny icon of each style, for its choice. */
function StyleIcon({ style }: { style: LightStyle }) {
  return (
    <svg className="lt-style-icon" viewBox="0 0 18 10" width="36" height="20" aria-hidden="true" shapeRendering="crispEdges">
      {style === 'string' ? (
        <>
          {Array.from({ length: 18 }, (_, x) => (
            <rect key={`w${x}`} x={x} y={Math.round(2 + 3 * Math.sin((Math.PI * x) / 17))} width={1} height={1} fill="var(--line)" />
          ))}
          {([[2, 4, '#e8342e'], [6, 6, '#f7c12e'], [10, 6, '#3fb54a'], [14, 4, '#3a7beb']] as const).map(([x, y, c]) => (
            <rect key={x} x={x} y={y} width={2} height={2} fill={c} />
          ))}
        </>
      ) : (
        <>
          <rect x={0} y={0} width={18} height={1} fill="var(--line)" />
          {([[3, 7, '#ffd9a0'], [9, 9, '#bdebff'], [15, 6, '#ffd9a0']] as const).map(([x, len, c]) => (
            <rect key={x} x={x} y={1} width={1} height={len} fill={c} />
          ))}
          <rect x={7} y={6} width={5} height={1} fill="#ffffff" />
          <rect x={9} y={4} width={1} height={5} fill="#ffffff" />
        </>
      )}
    </svg>
  );
}

// ---------- the balls' preview ----------

/** Where each ball hangs in the preview: how far along the branch, and how far down on its thread. */
const BALL_SPOTS = [[5, 4], [13, 8], [21, 3], [29, 10], [37, 5], [45, 9], [53, 4], [60, 7]] as const;

/** The balls on a branch, in the chosen colours. */
function BallsPreview({ balls, label }: { balls: Balls; label: string }) {
  return (
    <svg className="lt-preview" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect className="lt-sky" x={0} y={0} width={W} height={H} />
      <rect className="lt-branch" x={0} y={1} width={W} height={TOP - 1} />
      {BALL_SPOTS.map(([x, len], k) => {
        const col = balls.colors[k % balls.colors.length];
        const y = TOP + len; // the cap
        return (
          <g key={k} className="bl-ball" data-color={col}>
            <rect className="lt-wire" x={x} y={TOP} width={1} height={len} />
            <rect className="bl-cap" x={x} y={y} width={1} height={1} />
            <rect x={x - 1} y={y + 1} width={3} height={1} fill={col} />
            <rect x={x - 2} y={y + 2} width={5} height={3} fill={col} />
            <rect x={x - 1} y={y + 5} width={3} height={1} fill={col} />
            <rect className="bl-shine" x={x - 1} y={y + 2} width={1} height={1} />
            <rect className="bl-shade" x={x + 1} y={y + 4} width={1} height={1} />
            <rect className="bl-shade" x={x} y={y + 5} width={2} height={1} />
          </g>
        );
      })}
    </svg>
  );
}

// ---------- the star, candy canes, lanterns, snowman and gifts: previews and icons ----------

/** A piece of pixel art (src/scene/decor-art.ts) with its top-left at (x, y): a rect for each run of one colour. */
function ArtRects({ art, pal, x, y, flip = false }: { art: Art; pal: ArtPal; x: number; y: number; flip?: boolean }) {
  const rects: ReactElement[] = [];
  art.forEach((line, j) => {
    const row = flip ? [...line].reverse().join('') : line;
    for (let i = 0; i < row.length; ) {
      const ch = row[i];
      let k = i + 1;
      while (k < row.length && row[k] === ch) k++;
      if (ch !== '.') rects.push(<rect key={`${j}-${i}`} x={x + i} y={y + j} width={k - i} height={1} fill={pal[ch]} />);
      i = k;
    }
  });
  return <>{rects}</>;
}

/** A round pixel glow, `r` pixels out from (cx, cy), soft at its edge. */
function Glow({ cx, cy, r, color, delay }: { cx: number; cy: number; r: number; color: string; delay: number }) {
  const ring = (R: number, op: number) =>
    Array.from({ length: 2 * R + 1 }, (_, k) => {
      const dy = k - R, hw = Math.floor(Math.sqrt(R * R - dy * dy));
      return <rect key={`${R}-${k}`} x={cx - hw} y={cy + dy} width={2 * hw + 1} height={1} opacity={op} />;
    });
  return (
    <g className="dc-glow" fill={color} style={{ animationDelay: `${delay}s` }}>
      {ring(r, 0.28)}
      {ring(Math.max(1, Math.round(r * 0.55)), 0.5)}
    </g>
  );
}

/** Where each one hangs in the previews: how far along the branch, and how far down on its thread. */
const STAR_SPOTS = [[6, 3], [19, 8], [32, 2], [45, 9], [58, 4]] as const;
const CANE_SPOTS = [4, 15, 26, 37, 48, 59] as const;
const LANTERN_SPOTS = [[8, 3], [24, 7], [40, 2], [56, 6]] as const;

/** How one of the star, candy canes, lanterns, snowman or gifts looks: on a branch at night, or on the snowy land beside a trunk. */
function DecoPreview({ id, label }: { id: Deco; label: string }) {
  let body: ReactElement;
  if (id === 'star') {
    const { w } = artSize(STAR_BIG);
    body = (
      <>
        <rect className="lt-branch" x={0} y={1} width={W} height={TOP - 1} />
        {STAR_SPOTS.map(([x, len], k) => (
          <g key={k} className="dc-star">
            <rect className="dc-gold" x={x} y={TOP} width={1} height={len} />
            <Glow cx={x} cy={TOP + len + 4} r={5} color={STAR_GLOW} delay={-k * 0.7} />
            <ArtRects art={STAR_BIG} pal={STAR_PAL} x={x - Math.floor(w / 2)} y={TOP + len} />
          </g>
        ))}
      </>
    );
  } else if (id === 'canes') {
    // hooked over the branch, every other one facing the other way
    body = (
      <>
        <rect className="lt-branch" x={0} y={1} width={W} height={TOP - 1} />
        {CANE_SPOTS.map((x, k) => (
          <g key={k} className="dc-cane">
            <ArtRects art={CANE_BIG} pal={CANE_PAL} x={x - 2} y={0} flip={k % 2 === 1} />
          </g>
        ))}
      </>
    );
  } else if (id === 'lanterns') {
    const { w } = artSize(LANTERN_BIG);
    body = (
      <>
        <rect className="lt-branch" x={0} y={1} width={W} height={TOP - 1} />
        {LANTERN_SPOTS.map(([x, len], k) => (
          <g key={k} className="dc-lantern">
            <rect className="lt-wire" x={x} y={TOP} width={1} height={len} />
            <Glow cx={x} cy={TOP + len + 5} r={4} color={LANTERN_GLOW} delay={-k * 0.37} />
            <ArtRects art={LANTERN_BIG} pal={LANTERN_PAL} x={x - Math.floor(w / 2)} y={TOP + len} />
          </g>
        ))}
      </>
    );
  } else if (id === 'snowfield') {
    // the snowy plain: snowy hills far off, a snowy pine on the plain, drifts, and the trunk of your tree
    const GY = 18;
    body = (
      <>
        <path className="dc-far" d={`M0 ${GY}V13h6v-1h5v-1h6v1h4v-2h7v1h5v1h6v-2h6v1h7v1h8v${GY - 11}z`} />
        <rect className="dc-snow-shade" x={0} y={GY} width={W} height={H - GY} />
        <rect className="dc-snow" x={0} y={GY} width={W} height={2} />
        <rect className="dc-snow" x={0} y={GY + 3} width={20} height={1} />
        <rect className="dc-snow" x={30} y={GY + 4} width={34} height={2} />
        {/* a little pine, snow on each tier */}
        <rect className="dc-pine" x={47} y={7} width={1} height={2} />
        <rect className="dc-pine" x={46} y={9} width={3} height={2} />
        <rect className="dc-pine" x={45} y={11} width={5} height={2} />
        <rect className="dc-pine" x={44} y={13} width={7} height={3} />
        <rect className="dc-pine-trunk" x={47} y={16} width={1} height={2} />
        <rect className="dc-snow" x={47} y={7} width={1} height={1} />
        <rect className="dc-snow" x={46} y={9} width={2} height={1} />
        <rect className="dc-snow" x={45} y={11} width={3} height={1} />
        <rect className="dc-snow" x={44} y={13} width={4} height={1} />
        {/* your tree's trunk, with snow along its roots */}
        <rect className="lt-branch" x={14} y={0} width={6} height={GY} />
        <rect className="lt-branch" x={12} y={GY - 1} width={10} height={1} />
        <rect className="dc-snow" x={11} y={GY - 1} width={2} height={1} />
        <rect className="dc-snow" x={21} y={GY - 1} width={3} height={1} />
      </>
    );
  } else {
    // on the land: a trunk, the snowy ground, and the snowman (facing the tree) or the gifts (under it)
    const GY = 21;
    const art = id === 'snowman' ? SNOWMAN : GIFTS;
    const { w, h } = artSize(art);
    const trunk = id === 'snowman' ? 14 : 32;
    const x = id === 'snowman' ? 30 : trunk - w - 4;
    body = (
      <>
        <rect className="lt-branch" x={trunk} y={0} width={6} height={GY} />
        <rect className="lt-branch" x={trunk - 2} y={GY - 1} width={10} height={1} />
        <rect className="dc-ground" x={0} y={GY} width={W} height={H - GY} />
        <rect className="dc-ground-top" x={0} y={GY} width={W} height={1} />
        {id === 'snowman' && <rect className="dc-ground" x={x - 2} y={GY - 1} width={w + 4} height={1} />}
        <g className={`dc-${id}`}>
          <ArtRects art={art} pal={id === 'snowman' ? SNOWMAN_PAL : GIFTS_PAL} x={x} y={GY - h} flip={id === 'snowman'} />
        </g>
      </>
    );
  }
  return (
    <svg className="lt-preview" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" role="img" aria-label={label} data-deco={id}>
      <rect className="lt-sky" x={0} y={0} width={W} height={H} />
      {body}
    </svg>
  );
}

/** A little Christmas ball and a string of lights, for their tabs. */
const BALL_ICON: Art = ['..g..', '.rrr.', 'rWrrr', 'rrrrr', 'rrrrd', '.rdd.'];
const BALL_ICON_PAL: ArtPal = { g: '#d8b450', r: '#e8342e', W: '#ffd0c8', d: '#a8221e' };
const LIGHTS_ICON: Art = ['kkkkkkkkkkk', '.k...k...k.', 'RRR.YYY.GGG', '.R...Y...G.'];
const LIGHTS_ICON_PAL: ArtPal = { k: '#5a6a52', R: '#e8342e', Y: '#f7c12e', G: '#3fb54a' };

const ICONS: Record<DecorId, [Art, ArtPal]> = {
  lights: [LIGHTS_ICON, LIGHTS_ICON_PAL],
  balls: [BALL_ICON, BALL_ICON_PAL],
  star: [STAR_BIG, STAR_PAL],
  canes: [CANE_BIG, CANE_PAL],
  lanterns: [LANTERN_BIG, LANTERN_PAL],
  snowman: [SNOWMAN, SNOWMAN_PAL],
  gifts: [GIFTS, GIFTS_PAL],
  snowfield: [SNOWFIELD, SNOWFIELD_PAL],
};

/** Each decoration's own little picture, on its tab. */
function TabIcon({ id }: { id: DecorId }) {
  const [art, pal] = ICONS[id];
  const { w, h } = artSize(art);
  return (
    <svg className="decor-icon" viewBox={`0 0 ${w} ${h}`} width="24" height="22" aria-hidden="true" shapeRendering="crispEdges">
      <ArtRects art={art} pal={pal} x={0} y={0} />
    </svg>
  );
}

// ---------- the panel ----------

/** The admin's switch: whether everyone has an item. `onChange` returns why it couldn't be saved, or null. */
export interface ReleaseSwitch {
  everyone: boolean;
  onChange(everyone: boolean): Promise<string | null>;
}

/** One decoration this person has: its settings, and (for the admin) who else has it. */
export interface DecorItem<T> {
  value: T;
  onChange(next: T): void;
  /** released to everyone (for the admin too) */
  released: boolean;
  /** the admin only */
  release?: ReleaseSwitch;
}

/** The star, candy canes, lanterns, snowman and gifts this person has, which of them are up, and (for the admin) who else has each. */
export interface DecoItems {
  value: Decos;
  onChange(next: Decos): void;
  have: Partial<Record<Deco, { released: boolean; release?: ReleaseSwitch }>>;
}

export type DecorId = 'lights' | 'balls' | Deco;

/** Every decoration, in the order of their tabs: what hangs on the tree, what stands on the land, then the scenery. */
const ORDER: DecorId[] = ['lights', 'balls', 'star', 'canes', 'lanterns', 'snowman', 'gifts', 'snowfield'];
const hangs = (id: DecorId): boolean => id === 'lights' || id === 'balls' || isOrnament(id);
const rarityOf = (id: DecorId): Rarity => (id === 'lights' ? 'legendary' : id === 'balls' ? 'common' : RARITY[id]);

/** The admin's switch for one item: Only me, or Everyone. */
function ReleaseBox({ name, release }: { name: string; release: ReleaseSwitch }) {
  const x = TEXT[useLang()];
  const ids = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choose = async (everyone: boolean) => {
    if (saving || everyone === release.everyone) return;
    setSaving(true);
    setError(null);
    setError(await release.onChange(everyone));
    setSaving(false);
  };
  return (
    <div className="lt-admin" role="radiogroup" aria-labelledby={`${ids}-who`} aria-busy={saving}>
      <p id={`${ids}-who`} className="lt-admin-title">
        <span className="tag lt-admin-tag">{x.admin}</span> {x.whoHas(name)}
      </p>
      <div className="lt-choices lt-choices-2">
        {([false, true] as const).map((everyone) => {
          const c = everyone ? x.everyone : x.onlyMe;
          return (
            <label key={String(everyone)} className={`lt-choice ${release.everyone === everyone ? 'is-on' : ''}`}>
              <input type="radio" name={`${ids}-release`} checked={release.everyone === everyone} onChange={() => void choose(everyone)} />
              <span className="lt-choice-name">{c.name}</span>
              <span className="lt-choice-note">{c.note}</span>
            </label>
          );
        })}
      </div>
      {saving && (
        <p className="lt-hint" role="status">
          {x.saving}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The colours: swatches (pick one to change it), a colour picker and its HEX, add and remove
 * (1 to MAX_COLORS), and ready-made sets (`presets`) or a way back to the first ones (`reset`).
 */
function ColourEditor({
  colors,
  onChange,
  hint,
  presets,
  reset,
}: {
  colors: string[];
  onChange(next: string[]): void;
  hint: string;
  presets: boolean;
  reset?: { label: string; colors: string[] };
}) {
  const x = TEXT[useLang()];
  const ids = useId();
  const [pick, setPick] = useState(0); // which colour is being changed
  const chosen = Math.min(pick, colors.length - 1);
  const color = colors[chosen];
  const [hexText, setHexText] = useState(color.toUpperCase());
  const [badHex, setBadHex] = useState(false);

  // the HEX box follows the colour being changed (from the swatches, the picker or a set),
  // unless it already says that colour (in its own way, e.g. lowercase)
  useEffect(() => {
    setHexText((typed) => (parseHex(typed) === color ? typed : color.toUpperCase()));
    setBadHex(false);
  }, [color, chosen]);

  const setColor = (c: string) => onChange(colors.map((old, i) => (i === chosen ? c : old)));
  // while typing, a full 6-digit colour applies at once; the short '#f30' only once it's done
  // (it's also the start of a longer one), and anything else is pointed out then
  const commitHex = () => {
    const c = parseHex(hexText);
    if (!c) return setBadHex(true);
    setColor(c);
    setHexText(c.toUpperCase());
  };
  const isReset = !!reset && reset.colors.length === colors.length && reset.colors.every((c, i) => c === colors[i]);

  return (
    <fieldset className="lt-group">
      <legend className="lt-legend">{x.colors}</legend>
      <p className="lt-hint">{hint}</p>
      <div className="lt-swatches">
        {colors.map((c, i) => (
          <button
            key={i}
            type="button"
            className="lt-swatch"
            style={{ background: c }}
            aria-pressed={i === chosen}
            aria-label={x.colorN(i + 1, c.toUpperCase())}
            onClick={() => setPick(i)}
          />
        ))}
        {colors.length < MAX_COLORS && (
          <button
            type="button"
            className="btn btn-small lt-add"
            onClick={() => {
              onChange([...colors, color]);
              setPick(colors.length);
            }}
          >
            + {x.add}
          </button>
        )}
      </div>
      <div className="lt-edit">
        <input type="color" className="lt-picker" value={color} aria-label={x.pick} onChange={(e) => setColor(e.target.value)} />
        <label className="lt-hex">
          <span className="lt-hex-label">{x.hex}</span>
          <input
            type="text"
            className="mono"
            value={hexText}
            maxLength={7}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={badHex}
            aria-describedby={badHex ? `${ids}-bad` : undefined}
            onChange={(e) => {
              const typed = e.target.value;
              setHexText(typed);
              setBadHex(false);
              if (/^#?[0-9a-f]{6}$/i.test(typed.trim())) setColor(parseHex(typed)!);
            }}
            onBlur={commitHex}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              commitHex();
            }}
          />
        </label>
        {colors.length > 1 && (
          <button
            type="button"
            className="btn btn-small"
            aria-label={`${x.remove}: ${x.colorN(chosen + 1, color.toUpperCase())}`}
            onClick={() => onChange(colors.filter((_, i) => i !== chosen))}
          >
            {x.remove}
          </button>
        )}
      </div>
      {badHex && (
        <p id={`${ids}-bad`} className="form-error" role="alert">
          {x.badHex}
        </p>
      )}
      {presets && (
        <>
          <p className="lt-sub">{x.presets}</p>
          <div className="lt-presets">
            {LIGHT_PRESET_IDS.map((p) => (
              <button
                key={p}
                type="button"
                className="lt-preset"
                onClick={() => {
                  onChange([...LIGHT_PRESETS[p]]);
                  setPick(0);
                }}
              >
                <span className="lt-preset-dots" aria-hidden="true">
                  {LIGHT_PRESETS[p].map((c, i) => (
                    <i key={i} style={{ background: c }} />
                  ))}
                </span>
                {x.preset[p]}
              </button>
            ))}
          </div>
        </>
      )}
      {reset && !isReset && (
        <div className="lt-presets">
          <button
            type="button"
            className="lt-preset"
            onClick={() => {
              onChange([...reset.colors]);
              setPick(0);
            }}
          >
            <span className="lt-preset-dots" aria-hidden="true">
              {reset.colors.map((c, i) => (
                <i key={i} style={{ background: c }} />
              ))}
            </span>
            {reset.label}
          </button>
        </div>
      )}
    </fieldset>
  );
}

/** The Christmas lights' settings: a legendary item. `other`: the hanging decoration up on the tree now, if another. */
function LightsSettings({ item, other }: { item: DecorItem<Lights>; other: string | null }) {
  const x = TEXT[useLang()];
  const ids = useId();
  const lights = item.value;
  const set = (change: Partial<Lights>) => item.onChange({ ...lights, ...change });
  return (
    <>
      <p className="muted small decor-testing">{item.released ? x.released : x.testing}</p>
      {item.release && <ReleaseBox name={x.name} release={item.release} />}

      <div className="lt-item">
        <span className="lt-legend-tag">{x.legendary}</span>
        <h3 className="lt-name">{x.name}</h3>
        <Preview lights={lights} label={x.preview} />
        <label className="lt-switch">
          <input type="checkbox" role="switch" checked={lights.on} onChange={(e) => set({ on: e.target.checked })} />
          <span>{x.hang}</span>
        </label>
        <p className="lt-hint">{x.hangHint}</p>
        {other && !lights.on && <p className="lt-hint lt-one">{x.oneDeco(other)}</p>}
      </div>

      <fieldset className="lt-group">
        <legend className="lt-legend">{x.style}</legend>
        <div className="lt-choices lt-choices-2">
          {LIGHT_STYLES.map((s) => (
            <label key={s} className={`lt-choice ${lights.style === s ? 'is-on' : ''}`}>
              <input type="radio" name={`${ids}-style`} checked={lights.style === s} onChange={() => set({ style: s })} />
              <StyleIcon style={s} />
              <span className="lt-choice-name">{x.styles[s].name}</span>
              <span className="lt-choice-note">{x.styles[s].note}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="lt-group">
        <legend className="lt-legend">{x.effect}</legend>
        <div className="lt-choices">
          {LIGHT_EFFECTS.map((e) => (
            <label key={e} className={`lt-choice lt-choice-row ${lights.effect === e ? 'is-on' : ''}`}>
              <input type="radio" name={`${ids}-effect`} checked={lights.effect === e} onChange={() => set({ effect: e })} />
              <span className={`lt-fx lt-fx-${e}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="lt-choice-name">{x.effects[e].name}</span>
              <span className="lt-choice-note">{x.effects[e].note}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <ColourEditor colors={lights.colors} onChange={(colors) => set({ colors })} hint={x.colorsHint} presets />
    </>
  );
}

/** The Christmas balls' settings: a common item, just its colours. */
function BallsSettings({ item, other }: { item: DecorItem<Balls>; other: string | null }) {
  const x = TEXT[useLang()];
  const balls = item.value;
  const set = (change: Partial<Balls>) => item.onChange({ ...balls, ...change });
  return (
    <>
      <p className="muted small decor-testing">{item.released ? x.balls.released : x.testing}</p>
      {item.release && <ReleaseBox name={x.balls.name} release={item.release} />}

      <div className="lt-item is-common">
        <span className="lt-legend-tag">{x.common}</span>
        <h3 className="lt-name">{x.balls.name}</h3>
        <BallsPreview balls={balls} label={x.balls.preview} />
        <label className="lt-switch">
          <input type="checkbox" role="switch" checked={balls.on} onChange={(e) => set({ on: e.target.checked })} />
          <span>{x.hang}</span>
        </label>
        <p className="lt-hint">{x.balls.hint}</p>
        {other && !balls.on && <p className="lt-hint lt-one">{x.oneDeco(other)}</p>}
      </div>

      <ColourEditor
        colors={balls.colors}
        onChange={(colors) => set({ colors })}
        hint={x.balls.colorsHint}
        presets={false}
        reset={{ label: x.balls.reset, colors: BALL_COLORS }}
      />
    </>
  );
}

/**
 * The star, candy canes, lanterns, snowman or gifts: just up or put away. What hangs says what it
 * would take down (`other`); what stands on the land says it goes with anything.
 */
function DecoSettings({
  id,
  have,
  on,
  onChange,
  other,
}: {
  id: Deco;
  have: { released: boolean; release?: ReleaseSwitch };
  on: boolean;
  onChange(on: boolean): void;
  other: string | null;
}) {
  const x = TEXT[useLang()];
  const d = x.deco[id];
  const rarity = rarityOf(id);
  const hanging = isOrnament(id);
  const scenery = isScenery(id);
  return (
    <>
      <p className="muted small decor-testing">{have.released ? d.released : x.testing}</p>
      {have.release && <ReleaseBox name={d.name} release={have.release} />}

      <div className={`lt-item is-${rarity}`}>
        <span className="lt-legend-tag">{x[rarity]}</span>
        <h3 className="lt-name">{d.name}</h3>
        <DecoPreview id={id} label={d.preview} />
        <label className="lt-switch">
          <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
          <span>{hanging ? x.hang : scenery ? x.sceneryOn : x.place}</span>
        </label>
        <p className="lt-hint">{d.hint}</p>
        {hanging ? (
          other && !on && <p className="lt-hint lt-one">{x.oneDeco(other)}</p>
        ) : (
          <p className="lt-hint lt-one">{scenery ? x.sceneryAny : x.landAny}</p>
        )}
      </div>
    </>
  );
}

/**
 * Menu → Decorations: a tab for each decoration this person has (only those), each with its
 * settings, in two groups: what hangs on the tree (one at a time: hanging one takes the others
 * down, src/App.tsx does that) and what stands on the land (as many as you like).
 */
export default function DecorationsPanel({
  lights,
  balls,
  decos,
  onBack,
}: {
  lights?: DecorItem<Lights>;
  balls?: DecorItem<Balls>;
  decos?: DecoItems;
  onBack(): void;
}) {
  const t = useT();
  const x = TEXT[useLang()];
  const backBtn = useRef<HTMLButtonElement>(null);
  const back = useRef(onBack);
  back.current = onBack;
  const ids = useId();
  const avail = ORDER.filter((id) => (id === 'lights' ? !!lights : id === 'balls' ? !!balls : !!decos?.have[id]));
  const isOn = (id: DecorId) => (id === 'lights' ? !!lights?.value.on : id === 'balls' ? !!balls?.value.on : !!decos?.value[id]);
  const nameOf = (id: DecorId) => (id === 'lights' ? x.name : id === 'balls' ? x.balls.name : x.deco[id].name);
  // to start with: the one hanging on the tree, or else the first
  const [want, setWant] = useState<DecorId>(() => avail.find((id) => hangs(id) && isOn(id)) ?? avail[0] ?? 'lights');
  const tab = avail.includes(want) ? want : avail[0];
  const tabs = useRef<Partial<Record<DecorId, HTMLButtonElement | null>>>({});
  // the other hanging decoration up on the tree now, which hanging this one would take down
  const hungOther = (id: DecorId) => {
    const up = avail.find((d) => d !== id && hangs(d) && isOn(d));
    return up ? nameOf(up) : null;
  };

  // keyboard: start on Back (the menu was just replaced), Escape goes back to the menu
  useEffect(() => {
    backBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && back.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // the arrow keys move between the tabs, from one group into the other
  const onTabKey = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    // from the tab that has the focus (the other group's first tab can have it without being chosen)
    const from = avail.find((id) => tabs.current[id] === e.target) ?? tab;
    const next = avail[(avail.indexOf(from) + (e.key === 'ArrowRight' ? 1 : avail.length - 1)) % avail.length];
    setWant(next);
    tabs.current[next]?.focus();
  };

  const many = avail.length > 1;
  const groups = [
    { key: 'tree', label: x.groupTree, list: avail.filter(hangs) },
    { key: 'land', label: x.groupLand, list: avail.filter((id) => !hangs(id) && !isScenery(id)) },
    { key: 'scenery', label: x.groupScenery, list: avail.filter((id) => isScenery(id)) },
  ].filter((g) => g.list.length);
  return (
    <section className="side-profile decor" aria-labelledby="decor-title">
      <div className="side-profile-head">
        <button ref={backBtn} className="btn btn-small" onClick={onBack}>
          ← {t.back}
        </button>
        <h2 id="decor-title" className="side-title">
          {x.title}
        </h2>
      </div>

      {many &&
        groups.map((g) => (
          <div key={g.key} className="decor-group">
            <p id={`${ids}-group-${g.key}`} className="decor-group-name">
              {g.label}
            </p>
            <div className="decor-tabs" role="tablist" aria-labelledby={`${ids}-group-${g.key}`} onKeyDown={onTabKey}>
              {g.list.map((id) => {
                const rarity = rarityOf(id);
                // one tab in each group can be reached with Tab: the chosen one, or else the group's first
                const reach = tab === id || (!g.list.includes(tab) && id === g.list[0]);
                return (
                  <button
                    key={id}
                    ref={(el) => void (tabs.current[id] = el)}
                    id={`${ids}-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    aria-controls={`${ids}-panel`}
                    tabIndex={reach ? 0 : -1}
                    className={`decor-tab ${tab === id ? 'is-on' : ''}`}
                    onClick={() => setWant(id)}
                  >
                    <TabIcon id={id} />
                    <span className="decor-tab-text">
                      <span className="decor-tab-name">{nameOf(id)}</span>
                      <span className={`decor-rarity is-${rarity}`}>{x[rarity]}</span>
                      {isOn(id) && <span className="decor-on">✓ {hangs(id) ? x.onTree : isScenery(id) ? x.onScene : x.onLand}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

      <div
        id={`${ids}-panel`}
        className="decor-body"
        role={many ? 'tabpanel' : undefined}
        aria-labelledby={many ? `${ids}-tab-${tab}` : undefined}
      >
        {tab === 'lights' && lights && <LightsSettings key="lights" item={lights} other={hungOther('lights')} />}
        {tab === 'balls' && balls && <BallsSettings key="balls" item={balls} other={hungOther('balls')} />}
        {tab && tab !== 'lights' && tab !== 'balls' && decos?.have[tab] && (
          <DecoSettings
            key={tab}
            id={tab}
            have={decos.have[tab]}
            on={decos.value[tab]}
            onChange={(on) => decos.onChange({ ...decos.value, [tab]: on })}
            other={hungOther(tab)}
          />
        )}
      </div>
    </section>
  );
}
