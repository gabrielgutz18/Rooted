// Watering a friend's tree (src/lib/watering.ts), on screen: the button beside "Visiting…", the
// can that pours over the tree (src/scene/watering-can.ts), the line on your own tree saying who
// watered it, and the admin's switch for it and the notifications.

import { useEffect, useId, useRef, useState } from 'react';
import { useLang, type Lang } from '../lib/i18n';
import { POURS_A_DAY, TREE_HOLDS, type Refused, type WaterState } from '../lib/watering';
import type { Trunk } from '../scene/engine';
import { CAN_H, CAN_W, FLOOR, LAND, POUR_SECONDS, SOAK_SECONDS, drawPour } from '../scene/watering-can';
import { reducedMotion } from './lantern';
import './watering.css';

const WORDS = {
  en: {
    water: 'Water',
    waterLabel: (name: string, left: number) => `Water ${name}’s tree (${left} of ${POURS_A_DAY} pours left today)`,
    pouring: 'Pouring…',
    full: 'Well watered',
    fullLabel: (name: string) => `${name}’s tree is well watered. Only their own note can bring back the rest.`,
    spent: 'No water left today',
    done: (name: string, left: number) => `You watered ${name}’s tree. ${left ? `${left} ${left === 1 ? 'pour' : 'pours'} left today.` : 'That was your last pour today.'}`,
    refused: {
      no: 'This tree can’t be watered.',
      awake: 'This tree still has its leaves. It doesn’t need water yet.',
      spent: `You’ve used your ${POURS_A_DAY} pours for today. Come back tomorrow!`,
      full: 'This tree has all the water it can hold.',
    } satisfies Record<Refused, string>,
    tell: 'Tell them',
    message: (site: string) => `I watered your tree in Rooted 🌱 Come and see the new buds: ${site}`,
    copied: 'Message copied. Paste it to your friend.',
    notCopied: 'Your browser wouldn’t copy the message.',
    by: (names: string[]) => `💧 ${names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(' and ')} watered your tree. One note brings back the leaves.`,
    admin: 'Admin',
    who: 'Who has watering and notifications?',
    onlyMe: { name: 'Only me', note: 'You can water friends’ trees and turn on Notifications. Nobody else sees them, or is told that you watered.' },
    everyone: { name: 'Everyone', note: 'Every member can water, and can turn on Notifications in the menu.' },
    test: 'Send me a test notification',
    tested: (n: number) => (n ? `Sent to ${n} ${n === 1 ? 'device' : 'devices'}. It should appear in a moment.` : 'No device got it. Turn on Notifications in the menu first.'),
  },
  tl: {
    water: 'Diligan',
    waterLabel: (name: string, left: number) => `Diligan ang puno ni ${name} (${left} sa ${POURS_A_DAY} buhos ang natitira ngayong araw)`,
    pouring: 'Nagdidilig…',
    full: 'Sapat na ang tubig',
    fullLabel: (name: string) => `Sapat na ang tubig ng puno ni ${name}. Ang sarili niyang tala lang ang makapagbabalik ng iba pa.`,
    spent: 'Ubos na ang tubig',
    done: (name: string, left: number) => `Diniligan mo ang puno ni ${name}. ${left ? `${left} buhos pa ang natitira ngayong araw.` : 'Iyon na ang huling buhos mo ngayong araw.'}`,
    refused: {
      no: 'Hindi madidiligan ang punong ito.',
      awake: 'May mga dahon pa ang punong ito. Hindi pa nito kailangan ng tubig.',
      spent: `Nagamit mo na ang ${POURS_A_DAY} buhos mo ngayong araw. Bumalik ka bukas!`,
      full: 'Puno na ng tubig ang punong ito.',
    } satisfies Record<Refused, string>,
    tell: 'Sabihan siya',
    message: (site: string) => `Diniligan ko ang puno mo sa Rooted 🌱 Tingnan mo ang mga bagong usbong: ${site}`,
    copied: 'Nakopya ang mensahe. I-paste ito sa iyong kaibigan.',
    notCopied: 'Hindi makopya ng browser mo ang mensahe.',
    by: (names: string[]) => `💧 Diniligan ni ${names.length > 2 ? `${names[0]} at ${names.length - 1} pa` : names.join(' at ni ')} ang iyong puno. Isang tala lang, babalik ang mga dahon.`,
    admin: 'Admin',
    who: 'Sino ang may pagdidilig at mga notification?',
    onlyMe: { name: 'Ako lang', note: 'Madidiligan mo ang puno ng mga kaibigan at mabubuksan ang Notifications. Walang ibang makakakita ng mga ito, o masasabihang nagdilig ka.' },
    everyone: { name: 'Lahat', note: 'Makapagdidilig ang bawat miyembro, at mabubuksan nila ang Notifications sa menu.' },
    test: 'Padalhan ako ng pagsubok na notification',
    tested: (n: number) => (n ? `Naipadala sa ${n} device. Lalabas ito maya-maya.` : 'Walang device na nakatanggap. Buksan muna ang Notifications sa menu.'),
  },
} satisfies Record<Lang, unknown>;

export const useWaterWords = () => WORDS[useLang()];

/** A drop in pixels. */
function Drop() {
  return (
    <svg className="water-drop" width="14" height="18" viewBox="0 0 7 9" shapeRendering="crispEdges" aria-hidden>
      <path fill="#2f7fc4" d="M3 0h1v2h1v1h1v2h1v2H6v1H5v1H2V8H1V7H0V5h1V3h1V2h1z" />
      <path fill="#6cc4ee" d="M3 2h1v1h1v2h1v2H5v1H2V7H1V5h1V3h1z" />
      <path fill="#d9f5ff" d="M2 5h1v2H2z" />
    </svg>
  );
}

/** On a friend's tree that's losing its leaves: Water, and once you have, Tell them. */
export function WaterButton({
  name,
  water,
  pouring,
  watered,
  onWater,
  onNotice,
}: {
  name: string;
  water: WaterState;
  pouring: boolean;
  /** you've watered them just now */
  watered: boolean;
  onWater(): void;
  onNotice(text: string): void;
}) {
  const w = useWaterWords();
  const full = water.level >= TREE_HOLDS;

  async function tell() {
    const text = w.message(location.origin);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return; // closed without sending
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotice(w.copied);
    } catch {
      onNotice(w.notCopied);
    }
  }

  return (
    <div className="waterb">
      <button
        type="button"
        className="waterb-btn"
        disabled={pouring || full || !water.left}
        aria-label={pouring ? w.pouring : full ? w.fullLabel(name) : water.left ? w.waterLabel(name, water.left) : w.refused.spent}
        onClick={onWater}
      >
        <Drop />
        {pouring ? w.pouring : full ? w.full : water.left ? w.water : w.spent}
        {!pouring && !full && water.left > 0 && <span className="waterb-left">{water.left}</span>}
      </button>
      {watered && !pouring && (
        <button type="button" className="waterb-btn waterb-tell" onClick={() => void tell()}>
          {w.tell}
        </button>
      )}
    </div>
  );
}

/**
 * The can, pouring at the foot of the tree. `onSoak` is when the tree starts to answer, `onDone`
 * when the can has gone. With reduced motion there's no can: both come at once.
 */
export function Pour({ trunk, onSoak, onDone }: { trunk(): Trunk | null; onSoak(): void; onDone(): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = useRef({ onSoak, onDone });
  useEffect(() => {
    on.current = { onSoak, onDone };
  });
  useEffect(() => {
    const c = ref.current!, box = c.parentElement!, g = c.getContext('2d');
    let soaked = false, frame = 0;
    const soak = () => {
      if (!soaked) on.current.onSoak();
      soaked = true;
    };
    if (!g || reducedMotion()) {
      const timer = setTimeout(() => {
        soak();
        on.current.onDone();
      }, 0);
      return () => clearTimeout(timer);
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.max(0, (now - start) / 1000), at = trunk();
      const W = box.clientWidth, ground = box.clientHeight * 0.85;
      // whole device pixels per art pixel: small beside the tree, and smaller on a phone
      const dpr = window.devicePixelRatio || 1, foot = (at?.x ?? W / 2) - (at?.r ?? 0) * 0.6;
      const room = Math.min(W < 600 ? 0.74 : 1, (foot + 14) / LAND, ground / (FLOOR - 14));
      const px = Math.max(1, Math.round(room * dpr)) / dpr;
      // on a narrow phone it pours a little further right, so the whole can stays on the screen
      const x = Math.max(foot, LAND * px - 6);
      c.style.width = `${CAN_W * px}px`;
      c.style.height = `${CAN_H * px}px`;
      c.style.left = `${Math.round((x - LAND * px) * dpr) / dpr}px`;
      c.style.top = `${Math.round((ground - FLOOR * px) * dpr) / dpr}px`;
      drawPour(g, t);
      if (t >= SOAK_SECONDS) soak();
      if (t >= POUR_SECONDS) return on.current.onDone();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className="pour" width={CAN_W} height={CAN_H} aria-hidden />;
}

/** On the admin's page: who has watering and notifications, and a test of the notifications. */
export function WateringAdmin({ everyone, onChange, onTest }: { everyone: boolean; onChange(everyone: boolean): Promise<string | null>; onTest(): Promise<number> }) {
  const w = useWaterWords();
  const ids = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const run = async (job: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSaid(null);
    setError(await job());
    setBusy(false);
  };
  return (
    <section className="px-panel water-admin" aria-labelledby={`${ids}-who`} aria-busy={busy}>
      <h2 id={`${ids}-who`} className="panel-title">
        {w.who}
      </h2>
      <div className="water-choices" role="radiogroup" aria-labelledby={`${ids}-who`}>
        {([false, true] as const).map((all) => (
          <label key={String(all)} className={`water-choice ${everyone === all ? 'is-on' : ''}`}>
            <input type="radio" name={`${ids}-release`} checked={everyone === all} onChange={() => void run(() => onChange(all))} />
            <span>
              <b>{all ? w.everyone.name : w.onlyMe.name}</b>
              <span className="muted small">{all ? w.everyone.note : w.onlyMe.note}</span>
            </span>
          </label>
        ))}
      </div>
      <div>
        <button
          type="button"
          className="btn btn-small"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              try {
                setSaid(w.tested(await onTest()));
                return null;
              } catch (err) {
                return err instanceof Error ? err.message : String(err);
              }
            })
          }
        >
          {w.test}
        </button>
      </div>
      {said && <p className="muted small" role="status">{said}</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
