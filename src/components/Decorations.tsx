// Menu → Decorations: the Christmas lights (src/lib/lights.ts), a legendary item, and the
// Christmas balls (src/lib/balls.ts), a common one, each in its own tab. One decoration per tree.
// The lights hang on your tree. Opens inside the side menu, like My profile. Pick the style (bulbs on a
// string, or hanging sticks: glowing tubes), the effect (blink, breathe, fade in and out) and the colours, from a
// ready-made set or your own by HEX. Every change shows on the tree straight away and is kept on
// this device. Only the admin has it while it's being tried out, and the admin's switch at the
// top (Only me / Everyone) releases it to every member (canHaveLights, src/lib/releases.ts).

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react';
import { BALL_COLORS, type Balls } from '../lib/balls';
import { useLang, useT, type Lang } from '../lib/i18n';
import {
  LIGHT_EFFECTS, LIGHT_PRESETS, LIGHT_PRESET_IDS, LIGHT_STYLES, MAX_COLORS, lightLevel, parseHex, tubeLevel, tubeStar,
  type LightEffect, type LightPreset, type LightStyle, type Lights,
} from '../lib/lights';
import './decorations.css';

const TEXT = {
  en: {
    title: 'Decorations',
    testing: 'Only you can see this while you try it out. It’s kept on this device.',
    released: 'Your lights are kept on this device, and show on your own tree.',
    admin: 'Admin',
    whoHas: (name: string) => `Who has the ${name}`,
    items: 'Your decorations',
    common: 'Common',
    onTree: 'On your tree',
    oneDeco: (other: string) => `One decoration per tree: hanging these takes down the ${other}.`,
    balls: {
      name: 'Christmas balls',
      preview: 'How your balls look',
      hint: 'Every kind of tree has them in its own places.',
      released: 'Your Christmas balls are kept on this device, and show on your own tree.',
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
    testing: 'Ikaw lang ang nakakakita nito habang sinusubukan mo. Nasa device na ito lang ito nakatago.',
    released: 'Nasa device na ito lang nakatago ang mga ilaw mo, at sa sarili mong puno lang makikita.',
    admin: 'Admin',
    whoHas: (name: string) => `Sino ang may ${name}`,
    items: 'Mga dekorasyon mo',
    common: 'Karaniwan',
    onTree: 'Nasa puno mo',
    oneDeco: (other: string) => `Isang dekorasyon bawat puno: kapag isinabit ito, matatanggal ang ${other}.`,
    balls: {
      name: 'Christmas balls',
      preview: 'Ganito ang iyong mga bola',
      hint: 'May sariling puwesto ang mga ito sa bawat uri ng puno.',
      released: 'Nasa device na ito lang nakatago ang iyong Christmas balls, at sa sarili mong puno lang makikita.',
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

export type DecorId = 'lights' | 'balls';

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

/** The Christmas lights' settings: a legendary item. */
function LightsSettings({ item, otherOn }: { item: DecorItem<Lights>; otherOn: boolean }) {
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
        {otherOn && !lights.on && <p className="lt-hint lt-one">{x.oneDeco(x.balls.name)}</p>}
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
function BallsSettings({ item, otherOn }: { item: DecorItem<Balls>; otherOn: boolean }) {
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
        {otherOn && !balls.on && <p className="lt-hint lt-one">{x.oneDeco(x.name)}</p>}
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
 * Menu → Decorations: a tab for each decoration this person has (only those), each with its
 * settings. One decoration per tree: hanging one takes the other down (src/App.tsx does that).
 */
export default function DecorationsPanel({
  lights,
  balls,
  onBack,
}: {
  lights?: DecorItem<Lights>;
  balls?: DecorItem<Balls>;
  onBack(): void;
}) {
  const t = useT();
  const x = TEXT[useLang()];
  const backBtn = useRef<HTMLButtonElement>(null);
  const back = useRef(onBack);
  back.current = onBack;
  const ids = useId();
  const avail: DecorId[] = [...(lights ? (['lights'] as const) : []), ...(balls ? (['balls'] as const) : [])];
  // to start with: the one on the tree, or else the first
  const [want, setWant] = useState<DecorId>(() => (balls?.value.on && !lights?.value.on ? 'balls' : avail[0] ?? 'lights'));
  const tab = avail.includes(want) ? want : avail[0];
  const tabs = useRef<Partial<Record<DecorId, HTMLButtonElement | null>>>({});

  // keyboard: start on Back (the menu was just replaced), Escape goes back to the menu
  useEffect(() => {
    backBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && back.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // the arrow keys move between the tabs
  const onTabKey = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = avail[(avail.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : avail.length - 1)) % avail.length];
    setWant(next);
    tabs.current[next]?.focus();
  };

  const many = avail.length > 1;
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

      {many && (
        <div className="decor-tabs" role="tablist" aria-label={x.items} onKeyDown={onTabKey}>
          {avail.map((id) => {
            const on = (id === 'lights' ? lights : balls)!.value.on;
            return (
              <button
                key={id}
                ref={(el) => void (tabs.current[id] = el)}
                id={`${ids}-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls={`${ids}-panel`}
                tabIndex={tab === id ? 0 : -1}
                className={`decor-tab ${tab === id ? 'is-on' : ''}`}
                onClick={() => setWant(id)}
              >
                <span className="decor-tab-name">{id === 'lights' ? x.name : x.balls.name}</span>
                <span className={`decor-rarity is-${id === 'lights' ? 'legendary' : 'common'}`}>{id === 'lights' ? x.legendary : x.common}</span>
                {on && <span className="decor-on">✓ {x.onTree}</span>}
              </button>
            );
          })}
        </div>
      )}

      <div
        id={`${ids}-panel`}
        className="decor-body"
        role={many ? 'tabpanel' : undefined}
        aria-labelledby={many ? `${ids}-tab-${tab}` : undefined}
      >
        {tab === 'lights' && lights && <LightsSettings key="lights" item={lights} otherOn={!!balls?.value.on} />}
        {tab === 'balls' && balls && <BallsSettings key="balls" item={balls} otherOn={!!lights?.value.on} />}
      </div>
    </section>
  );
}
