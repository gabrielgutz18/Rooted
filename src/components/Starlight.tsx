// Starlight (src/lib/starlight.ts), on screen, at Christmas and after it: a small button in the
// tree's top-left corner that counts down to the next star (and, while it shines, the time left),
// with a panel that says what it is and holds the admin's Only me / Everyone switch; its section in
// the Christmas event (src/components/ChristmasEvent.tsx); and the tag in the note box while a note
// grows 1.5×. The star itself is drawn in the scene (src/scene/starlight.ts).

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLang, useT, type Lang } from '../lib/i18n';
import { GAP_MINUTES, STAR_MINUTES, STAR_MULTIPLIER, type Starlight } from '../lib/starlight';
import './starlight.css';

const EVERY = STAR_MINUTES + GAP_MINUTES;
const X = STAR_MULTIPLIER;

const WORDS = {
  en: {
    title: 'Starlight',
    about: `Every ${EVERY} minutes the sky turns dark for ${STAR_MINUTES} minutes and a big star shines on your tree, with the Milky Way and shooting stars. Notes written while it shines grow your tree ${X}×. (When Jesus is visiting, His 3× counts instead.)`,
    eventText: `Every ${EVERY} minutes the sky over your tree turns dark for ${STAR_MINUTES} minutes, and a big, bright star shines on it, like the star that led the wise men to Jesus. The Milky Way comes out, shooting stars cross the sky, and every note you write while it shines grows your tree ${X}×. The star beside the greeting on your tree counts down to the next one. Starlight stays after Christmas, too.`,
    shiningLabel: (left: string) => `Starlight: notes grow ${X}×, ${left} left`,
    nextLabel: (wait: string) => `Starlight: the next star in ${wait}`,
    now: (left: string) => `The star is shining now · ${left} left`,
    next: (wait: string, at: string) => `The next star: in ${wait}, at ${at}`,
    minutes: (n: number) => (n === 1 ? '1 minute' : `${n} minutes`),
    short: (n: number) => `${n} min`,
    greeting: 'The star is shining',
    composer: `Starlight · ${X}× growth`,
    times: (n: number) => `+${n} × ${X}`,
    close: 'Close',
    admin: 'Admin',
    whoHas: 'Who has Starlight?',
    onlyMe: { name: 'Only me', note: `Off for everyone else. Only you see the star and get its ${X}×.` },
    everyone: { name: 'Everyone', note: `On for every member, at Christmas and after: they see the star and get ${X}× while it shines.` },
  },
  tl: {
    title: 'Liwanag ng Bituin',
    about: `Tuwing ${EVERY} minuto, didilim ang langit nang ${STAR_MINUTES} minuto at isang malaking bituin ang magniningning sa iyong puno, kasama ang Milky Way at mga bulalakaw. Lalago nang ${X}× ang iyong puno sa mga talang isusulat habang nagniningning ito. (Kapag dumadalaw si Hesus, ang Kanyang 3× ang bibilangin.)`,
    eventText: `Tuwing ${EVERY} minuto, didilim ang langit sa iyong puno nang ${STAR_MINUTES} minuto, at magniningning dito ang isang malaki at maliwanag na bituin, gaya ng bituing gumabay sa mga pantas patungo kay Hesus. Lalabas ang Milky Way, tatawid sa langit ang mga bulalakaw, at lalago nang ${X}× ang iyong puno sa bawat talang isusulat mo habang nagniningning ito. Binibilang ng bituin sa tabi ng pagbati sa iyong puno kung kailan ang susunod. Mananatili ang Liwanag ng Bituin kahit tapos na ang Pasko.`,
    shiningLabel: (left: string) => `Liwanag ng Bituin: ${X}× ang paglago, ${left} pa`,
    nextLabel: (wait: string) => `Liwanag ng Bituin: ang susunod na bituin sa loob ng ${wait}`,
    now: (left: string) => `Nagniningning ang bituin ngayon · ${left} pa`,
    next: (wait: string, at: string) => `Ang susunod na bituin: sa loob ng ${wait}, sa ${at}`,
    minutes: (n: number) => `${n} minuto`,
    short: (n: number) => `${n} min`,
    greeting: 'Nagniningning ang bituin',
    composer: `Liwanag ng Bituin · ${X}× na paglago`,
    times: (n: number) => `+${n} × ${X}`,
    close: 'Isara',
    admin: 'Admin',
    whoHas: 'Sino ang may Liwanag ng Bituin?',
    onlyMe: { name: 'Ako lang', note: `Nakapatay para sa iba. Ikaw lang ang makakakita ng bituin at makakakuha ng ${X}×.` },
    everyone: { name: 'Lahat', note: `Bukas para sa bawat miyembro, sa Pasko at pagkatapos nito: makikita nila ang bituin at makakakuha ng ${X}× habang nagniningning ito.` },
  },
} satisfies Record<Lang, unknown>;

export const useStarWords = () => WORDS[useLang()];

/** The time, every `ms`. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

/** 7:05 */
const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A gold pixel star (`dark`: brown, to stand out on gold). */
function StarIcon({ dark = false }: { dark?: boolean }) {
  const [fill, edge, glint] = dark ? ['#6b4a08', '#4a3206', '#fff6c8'] : ['#ffd23f', '#d9a21f', '#fff6c8'];
  const px = [
    [4, 0], [4, 1], [3, 2], [4, 2], [5, 2],
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3],
    [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4],
    [2, 5], [3, 5], [4, 5], [5, 5], [6, 5],
    [2, 6], [3, 6], [5, 6], [6, 6],
    [1, 7], [2, 7], [6, 7], [7, 7],
  ];
  return (
    <svg className="starb-icon" viewBox="0 0 9 8" width="18" height="16" aria-hidden="true" shapeRendering="crispEdges">
      {px.map(([x, y]) => (
        <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={y === 3 && (x === 0 || x === 8) ? edge : fill} />
      ))}
      <rect x="4" y="3" width="1" height="1" fill={glint} />
      <rect x="3" y="4" width="1" height="1" fill={glint} />
    </svg>
  );
}

export interface StarRelease {
  everyone: boolean;
  /** returns why it couldn't be saved, or null */
  onChange(everyone: boolean): Promise<string | null>;
}

/**
 * The corner button: the time to the next star, or (gold) the time left while it shines. It opens
 * a small panel; Escape, a click outside or its × closes it.
 */
export function StarButton({ star, release }: { star: Starlight; release?: StarRelease }) {
  const w = useStarWords();
  const t = useT();
  const ids = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const shining = !!star.shining;
  const now = useNow(shining || open ? 1000 : 15000);
  const at = useMemo(() => new Intl.DateTimeFormat(t.locale, { hour: 'numeric', minute: '2-digit' }), [t.locale]);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const win = star.next;
  if (!win) return null;
  const left = Math.max(0, win.end - now);
  const wait = Math.max(1, Math.ceil((win.start - now) / 60000));
  const label = shining ? w.shiningLabel(clock(left)) : w.nextLabel(w.minutes(wait));

  return (
    <div ref={root} className="starb">
      <button
        type="button"
        className={`starb-btn ${shining ? 'is-shining' : ''} ${open ? 'is-on' : ''}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={`${ids}-panel`}
        onClick={() => setOpen((o) => !o)}
      >
        <StarIcon dark={shining} />
        <span className="starb-text" aria-hidden="true">
          {shining ? (
            <>
              <span className="starb-long">{w.greeting} · </span>
              {X}× · {clock(left)}
            </>
          ) : (
            w.short(wait)
          )}
        </span>
      </button>
      {open && (
        <div ref={panel} id={`${ids}-panel`} className="starb-panel" role="dialog" aria-labelledby={`${ids}-title`} tabIndex={-1}>
          <div className="starb-head">
            <h3 id={`${ids}-title`}>
              <StarIcon /> {w.title}
            </h3>
            <button type="button" className="starb-close" aria-label={w.close} onClick={() => setOpen(false)}>
              ×
            </button>
          </div>
          <p>{w.about}</p>
          <p className="starb-when" aria-live="polite">
            {shining ? w.now(clock(left)) : w.next(w.minutes(wait), at.format(win.start))}
          </p>
          {release && <ReleaseSwitch release={release} />}
        </div>
      )}
    </div>
  );
}

/** The admin's switch: Only me, or Everyone. */
function ReleaseSwitch({ release }: { release: StarRelease }) {
  const w = useStarWords();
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
    <div className="starb-admin" role="radiogroup" aria-labelledby={`${ids}-who`} aria-busy={saving}>
      <p id={`${ids}-who`} className="starb-admin-title">
        <span className="starb-admin-tag">{w.admin}</span> {w.whoHas}
      </p>
      {([false, true] as const).map((everyone) => {
        const c = everyone ? w.everyone : w.onlyMe;
        return (
          <label key={String(everyone)} className={`starb-choice ${release.everyone === everyone ? 'is-on' : ''}`}>
            <input type="radio" name={`${ids}-release`} checked={release.everyone === everyone} onChange={() => void choose(everyone)} />
            <span className="starb-choice-name">{c.name}</span>
            <span className="starb-choice-note">{c.note}</span>
          </label>
        );
      })}
      {error && (
        <p className="starb-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Starlight's part of the Christmas event (src/components/ChristmasEvent.tsx): what it is, and when the star shines. */
export function StarEventSection({ star }: { star: Starlight }) {
  const w = useStarWords();
  const t = useT();
  const shining = !!star.shining;
  const now = useNow(shining ? 1000 : 15000);
  const at = useMemo(() => new Intl.DateTimeFormat(t.locale, { hour: 'numeric', minute: '2-digit' }), [t.locale]);
  const win = star.next;
  if (!win) return null;
  return (
    <section className="xmas-section xev-star" aria-labelledby="xev-star">
      <h3 id="xev-star" className="xmas-h">
        <StarIcon /> {w.title}
      </h3>
      <p className="xmas-p">{w.eventText}</p>
      <p className={`xev-star-when ${shining ? 'is-shining' : ''}`}>
        {shining ? w.now(clock(Math.max(0, win.end - now))) : w.next(w.minutes(Math.max(1, Math.ceil((win.start - now) / 60000))), at.format(win.start))}
      </p>
    </section>
  );
}

/** In the note box while the star shines: the note will grow the tree 1.5×. */
export function StarTag({ points }: { points: number }) {
  const w = useStarWords();
  return (
    <span className="tag star-tag">
      <StarIcon dark />
      {w.composer}
      {points > 0 && <b>{w.times(points)}</b>}
    </span>
  );
}
