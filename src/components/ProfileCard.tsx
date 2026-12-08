// A small card about someone in the menu: a friend in the Friends list, or you (your name at the
// top). Hover over them with a mouse, or hold a finger on them on a phone. It shows their icon,
// name, whether they're in the app now, their church (if they put one), their growth points and how many notes they've written,
// with Visit tree and View profile. The band across the top shows their profile cover
// (src/lib/covers.ts) once covers are out for you; without one it's plain, in the colour of their
// icon, and before covers are out it says they're coming soon.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Profile } from '../lib/backend';
import { stageFor } from '../lib/growth';
import { useLang, useT, type Lang } from '../lib/i18n';
import { BACKDROPS, backdropOf, parseAvatar } from '../lib/avatars';
import { speciesOf } from '../scene/species';
import { Avatar } from './Avatar';
import { ChurchLine } from './Church';
import { Cover } from './Cover';
import type { CoverId } from '../lib/covers';
import { StatusLine } from './StatusDot';
import { VerifiedBadge } from './VerifiedBadge';
import './profile-card.css';

const TEXT = {
  en: { visit: 'Visit tree', points: 'growth points', notes: 'notes', note: 'note', cover: 'Profile cover', soon: 'Soon' },
  tl: { visit: 'Bisitahin ang puno', points: 'puntos ng paglago', notes: 'tala', note: 'tala', cover: 'Profile cover', soon: 'Malapit na' },
} satisfies Record<Lang, Record<string, string>>;

const OPEN_MS = 350; // a mouse rests on someone this long before their card opens
const SWITCH_MS = 90; // to the next person, while a card is open
const CLOSE_MS = 220; // time to move the mouse from the name onto the card
const HOLD_MS = 450; // a finger held this long opens it
const SLOP = 10; // px a held finger may move (more is scrolling the menu)

interface Shown {
  p: Profile;
  at: HTMLElement;
  /** opened by holding a finger: stays until a tap somewhere else */
  held: boolean;
}

/**
 * Cards for the people in a list. Spread `bind(person)` on each one's button (before its own
 * onClick), and put `card` anywhere (it shows over the page).
 */
export function useProfileCard({
  selfId,
  onVisit,
  onProfile,
  coverOf,
}: {
  /** your own account: your card offers My tree and My profile */
  selfId: string;
  onVisit(p: Profile): void;
  onProfile(p: Profile): void;
  /** the cover to show for someone: null for none, undefined while they can't have one yet (the band says "Soon") */
  coverOf?: (p: Profile) => CoverId | null | undefined;
}) {
  const [shown, setShown] = useState<Shown | null>(null);
  const now = useRef(shown);
  now.current = shown;
  const box = useRef<HTMLDivElement>(null);
  const openTimer = useRef(0);
  const closeTimer = useRef(0);
  const holdTimer = useRef(0);
  const hold = useRef<{ x: number; y: number } | null>(null);
  const swallow = useRef(false); // the click that ends a hold isn't a tap on them

  const close = useCallback(() => {
    for (const r of [openTimer, closeTimer, holdTimer]) window.clearTimeout(r.current);
    setShown(null);
  }, []);
  const closeSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(close, CLOSE_MS);
  };
  const show = (p: Profile, at: HTMLElement, held: boolean) => {
    window.clearTimeout(closeTimer.current);
    setShown({ p, at, held });
  };
  const endHold = () => {
    hold.current = null;
    window.clearTimeout(holdTimer.current);
  };

  useEffect(() => close, [close]);

  // while it's open: Escape, a tap somewhere else, scrolling or resizing close it
  useEffect(() => {
    if (!shown) return;
    const inside = (n: EventTarget | null) => n instanceof Node && (!!box.current?.contains(n) || shown.at.contains(n));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: globalThis.PointerEvent) => !inside(e.target) && close();
    const onScroll = (e: Event) => !box.current?.contains(e.target as Node) && close();
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [shown, close]);

  const bind = (p: Profile) => ({
    onPointerEnter(e: PointerEvent<HTMLElement>) {
      if (e.pointerType === 'touch') return;
      const at = e.currentTarget;
      window.clearTimeout(closeTimer.current);
      window.clearTimeout(openTimer.current);
      if (now.current?.p.id === p.id) return;
      openTimer.current = window.setTimeout(() => show(p, at, false), now.current ? SWITCH_MS : OPEN_MS);
    },
    onPointerLeave(e: PointerEvent<HTMLElement>) {
      if (e.pointerType === 'touch') return;
      window.clearTimeout(openTimer.current);
      if (now.current && !now.current.held) closeSoon();
    },
    onPointerDown(e: PointerEvent<HTMLElement>) {
      swallow.current = false;
      if (e.pointerType !== 'touch') return window.clearTimeout(openTimer.current); // a click: no card on the way
      const at = e.currentTarget;
      hold.current = { x: e.clientX, y: e.clientY };
      window.clearTimeout(holdTimer.current);
      holdTimer.current = window.setTimeout(() => {
        hold.current = null;
        swallow.current = true;
        navigator.vibrate?.(8);
        show(p, at, true);
      }, HOLD_MS);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const h = hold.current;
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > SLOP) endHold();
    },
    onPointerUp: endHold,
    onPointerCancel: endHold,
    onContextMenu(e: MouseEvent<HTMLElement>) {
      if (hold.current || swallow.current) e.preventDefault(); // the phone's own long-press menu
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (swallow.current) {
        swallow.current = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      close(); // a tap or click on them does what it always did
    },
  });

  const card = shown && (
    <ProfileCard
      key={shown.p.id}
      box={box}
      p={shown.p}
      at={shown.at}
      self={shown.p.id === selfId}
      cover={coverOf?.(shown.p)}
      onEnter={() => window.clearTimeout(closeTimer.current)}
      onLeave={() => !now.current?.held && closeSoon()}
      onVisit={() => {
        close();
        onVisit(shown.p);
      }}
      onProfile={() => {
        close();
        onProfile(shown.p);
      }}
    />
  );
  return { bind, card };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function ProfileCard({
  box,
  p,
  at,
  self,
  cover,
  onEnter,
  onLeave,
  onVisit,
  onProfile,
}: {
  box: RefObject<HTMLDivElement | null>;
  p: Profile;
  at: HTMLElement;
  self: boolean;
  /** their cover, null for none, undefined while covers aren't out (the band says "Soon") */
  cover: CoverId | null | undefined;
  onEnter(): void;
  onLeave(): void;
  onVisit(): void;
  onProfile(): void;
}) {
  const t = useT();
  const c = TEXT[useLang()];

  // beside them when there's room (the menu on a computer), else under them, or over them
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const M = 8;
    const GAP = 10;
    const r = at.getBoundingClientRect();
    // past the menu's edge (and its outline), not over it
    const right = Math.max(r.right, (at.closest('aside')?.getBoundingClientRect().right ?? 0) + 3);
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left: number;
    let top: number;
    if (vw - right - GAP - M >= w) {
      left = right + GAP;
      top = clamp(r.top - 12, M, vh - h - M);
    } else {
      left = clamp(r.left, M, vw - w - M);
      top = r.bottom + GAP;
      if (top + h > vh - M) top = Math.max(M, r.top - GAP - h);
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }, [at, p, box]);

  const bg = backdropOf(parseAvatar(p.avatar));
  const tint = bg && bg !== 'clear' ? ({ '--tint': BACKDROPS[bg] } as CSSProperties) : undefined;
  const pointer = {
    onPointerEnter: (e: PointerEvent) => e.pointerType !== 'touch' && onEnter(),
    onPointerLeave: (e: PointerEvent) => e.pointerType !== 'touch' && onLeave(),
  };

  return createPortal(
    <div ref={box} className="pcard" role="dialog" aria-label={t.theirProfile(p.display_name)} style={tint} {...pointer}>
      {/* their profile cover */}
      <div className={`pcard-cover ${cover ? 'has-cover' : ''}`}>
        {cover ? (
          <Cover id={cover} />
        ) : (
          cover === undefined && (
            <span className="pcard-soon">
              {c.cover} · <b>{c.soon}</b>
            </span>
          )
        )}
      </div>
      <div className="pcard-head">
        <Avatar value={p.avatar} name={p.display_name} size={54} />
        <div className="pcard-who">
          <p className="pcard-name">
            <span>{p.display_name}</span>
            <VerifiedBadge show={p.is_admin} />
          </p>
          {p.username && <p className="muted small pcard-handle">@{p.username}</p>}
        </div>
      </div>
      <StatusLine id={p.id} />
      <ChurchLine church={p.church} />
      <p className="pcard-tree">
        {t.species[speciesOf(p.tree).id].name} · {t.stages[stageFor(p.points).index]}
      </p>
      <div className="pcard-stats">
        <p>
          <b>{p.points}</b>
          <span>{c.points}</span>
        </p>
        <p>
          <b>{p.entry_count}</b>
          <span>{p.entry_count === 1 ? c.note : c.notes}</span>
        </p>
      </div>
      <div className="pcard-actions">
        <button className="btn btn-small" onClick={onVisit}>
          {self ? t.myTree : c.visit}
        </button>
        <button className="btn btn-small" onClick={onProfile}>
          {self ? t.profileMenu : t.viewProfile}
        </button>
      </div>
    </div>,
    document.body,
  );
}
