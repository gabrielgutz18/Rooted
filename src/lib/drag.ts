// Drag notes onto a folder, and pick several at once, the way a computer's file explorer does.
//
// - With a mouse, a note lifts as soon as it's dragged. A press that doesn't move is a click,
//   which picks the note (Ctrl/⌘ and Shift pick several), and dragging from an empty spot draws
//   a box that picks every note it touches. A double-click still selects a word to copy.
// - With a finger, holding still first is what lifts a note, so a quick swipe still scrolls.
//
// Once notes lift, the page stops scrolling under the finger, scrolls by itself near the top and
// bottom of the screen, and Escape puts them back. Drop targets are any elements with a
// `data-drop` value; notes the box can pick have a `data-note` value.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface Dragging {
  /** every note being dragged */
  ids: string[];
  x: number;
  y: number;
  /** a finger, which would hide what's right under it */
  touch: boolean;
  /** the data-drop value under the pointer, if any */
  over: string | null;
}

/** The keys held during a click: `add` is Ctrl or ⌘, `range` is Shift. */
export interface PickKeys {
  add: boolean;
  range: boolean;
}

const HOLD_MS = 350; // a finger
const SLOP_PX = { mouse: 5, touch: 10 }; // a mouse lifts the note past this; a finger is scrolling instead
const DOUBLE_MS = 500; // a second press this soon is a double-click
const EDGE_PX = 72; // this close to the top or bottom of the screen, the page scrolls
const MAX_SCROLL = 16; // px per frame, right at the edge
const NOT_FROM = 'button, a, input, textarea, select, label, summary, [contenteditable="true"], [data-no-drag]';
const NOT_BOX_FROM = `${NOT_FROM}, [data-note], .note, form, [role="dialog"]`;

const block = (ev: Event) => ev.preventDefault();

/** Scrolls the page while the pointer is near the top or bottom of the screen. */
function edgeScroll(y: number) {
  const h = window.innerHeight;
  const push = y < EDGE_PX ? -(EDGE_PX - y) : y > h - EDGE_PX ? EDGE_PX - (h - y) : 0;
  if (push) window.scrollBy(0, Math.round((Math.max(-EDGE_PX, Math.min(EDGE_PX, push)) / EDGE_PX) * MAX_SCROLL));
}

export function useNoteDrag(on: {
  /** the notes to lift when this one is dragged: itself, or everything picked with it */
  lift(id: string): string[];
  drop(ids: string[], target: string): void;
  /** a mouse click on a note */
  click(id: string, keys: PickKeys): void;
}) {
  const [drag, setDrag] = useState<Dragging | null>(null);
  const onRef = useRef(on);
  const stopRef = useRef<() => void>(() => {});
  const holding = useRef(false); // a note is lifted right now
  const lastPress = useRef({ id: '', at: -Infinity });
  useEffect(() => {
    onRef.current = on;
  });
  useEffect(() => () => stopRef.current(), []);

  /**
   * Put this on the element around the draggable things. A finger moving a lifted note mustn't
   * scroll the page, and the browser only lets a page stop that if the listener was already
   * there when the finger touched down (so it can't be added at lift time).
   */
  const zone = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const hold = (ev: TouchEvent) => {
      if (holding.current && ev.cancelable) ev.preventDefault();
    };
    el.addEventListener('touchmove', hold, { passive: false });
    return () => el.removeEventListener('touchmove', hold);
  }, []);

  const start = useCallback((id: string, e: ReactPointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    if ((e.target as Element).closest(NOT_FROM)) return;
    stopRef.current();
    const mouse = e.pointerType === 'mouse';
    const pointerId = e.pointerId;
    const x0 = e.clientX, y0 = e.clientY;
    let x = x0, y = y0;
    let ids: string[] = [];
    let lifted = false;
    let over: string | null = null;
    let frame = 0;
    let timer = 0;

    const hitTest = () => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
      over = el?.dataset.drop ?? null;
    };
    const show = () => setDrag((d) => (d && d.x === x && d.y === y && d.over === over ? d : { ids, x, y, touch: !mouse, over }));

    // while lifted: the page scrolls near the edges, and what's under the pointer follows
    const tick = () => {
      edgeScroll(y);
      hitTest();
      show();
      frame = requestAnimationFrame(tick);
    };

    const lift = () => {
      lifted = holding.current = true;
      ids = onRef.current.lift(id);
      window.getSelection()?.removeAllRanges();
      document.documentElement.classList.add('is-dragging-note');
      // a held note mustn't select text or open the long-press menu (scrolling: see zone)
      document.addEventListener('contextmenu', block, true);
      document.addEventListener('selectstart', block, true);
      if (!mouse) navigator.vibrate?.(12);
      show();
      frame = requestAnimationFrame(tick);
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      x = ev.clientX;
      y = ev.clientY;
      if (lifted || Math.hypot(x - x0, y - y0) <= SLOP_PX[mouse ? 'mouse' : 'touch']) return;
      if (mouse) lift();
      else stop(); // scrolling instead
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const was = lifted;
      x = ev.clientX;
      y = ev.clientY;
      if (was) hitTest();
      const target = was ? over : null;
      stop();
      if (was) {
        // the click that follows letting go mustn't press whatever is under the pointer
        const swallow = (c: Event) => {
          c.stopPropagation();
          c.preventDefault();
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, true), 0);
      } else if (mouse) onRef.current.click(id, { add: ev.ctrlKey || ev.metaKey, range: ev.shiftKey });
      if (target) onRef.current.drop(ids, target);
    };
    const cancel = (ev: PointerEvent) => ev.pointerId === pointerId && stop();
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && lifted) {
        ev.preventDefault();
        stop();
      }
    };

    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('contextmenu', block, true);
      document.removeEventListener('selectstart', block, true);
      document.removeEventListener('dragstart', block, true);
      document.documentElement.classList.remove('is-dragging-note');
      stopRef.current = () => {};
      if (lifted) setDrag(null);
      lifted = holding.current = false;
    }

    if (mouse) {
      // the first few pixels of a drag mustn't select text, but a double-click still may
      const last = lastPress.current;
      const again = last.id === id && e.timeStamp - last.at < DOUBLE_MS;
      lastPress.current = { id, at: e.timeStamp };
      if (!again) document.addEventListener('selectstart', block, true);
    } else timer = window.setTimeout(lift, HOLD_MS);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    // the browser's own drag (of selected text) would take the pointer away
    document.addEventListener('dragstart', block, true);
    stopRef.current = stop;
  }, []);

  return { drag, start, zone };
}

/** The box being drawn, in screen pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Draw a box with the mouse, from an empty spot, to pick the notes it touches. `onPick` gets the
 * notes in the box as it changes (none, for a click on an empty spot), and whether Ctrl or ⌘ was
 * held, to add them to those already picked. `null` means Escape: back to how it was.
 */
export function useBoxPick(onPick: (ids: string[] | null, add: boolean, first: boolean) => void) {
  const [box, setBox] = useState<Box | null>(null);
  const pickRef = useRef(onPick);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => {
    pickRef.current = onPick;
  });
  useEffect(() => () => stopRef.current(), []);

  const startBox = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary || e.pointerType !== 'mouse') return;
    const area = e.currentTarget;
    const from = e.target as Element;
    // (a dialog opened from here is elsewhere in the page, but its events still arrive)
    if (!area.contains(from) || from.closest(NOT_BOX_FROM)) return;
    stopRef.current();
    const pointerId = e.pointerId;
    const add = e.ctrlKey || e.metaKey;
    // the corner it starts from stays on the page as the page scrolls
    const x0 = e.clientX + window.scrollX, y0 = e.clientY + window.scrollY;
    let x = e.clientX, y = e.clientY;
    let drawing = false;
    let frame = 0;
    let last = '';

    const measure = () => {
      const ax = x0 - window.scrollX, ay = y0 - window.scrollY;
      const b = { left: Math.min(ax, x), top: Math.min(ay, y), width: Math.abs(x - ax), height: Math.abs(y - ay) };
      setBox((o) => (o && o.left === b.left && o.top === b.top && o.width === b.width && o.height === b.height ? o : b));
      const ids: string[] = [];
      for (const el of area.querySelectorAll<HTMLElement>('[data-note]')) {
        const r = el.getBoundingClientRect();
        if (r.left < b.left + b.width && r.right > b.left && r.top < b.top + b.height && r.bottom > b.top) ids.push(el.dataset.note!);
      }
      const now = ids.join(' ');
      if (now !== last) pickRef.current(ids, add, false);
      last = now;
    };
    const tick = () => {
      edgeScroll(y);
      measure();
      frame = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      x = ev.clientX;
      y = ev.clientY;
      if (drawing || Math.hypot(x + window.scrollX - x0, y + window.scrollY - y0) <= SLOP_PX.mouse) return;
      drawing = true;
      frame = requestAnimationFrame(tick);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      x = ev.clientX;
      y = ev.clientY;
      if (drawing) measure();
      stop();
    };
    const cancel = (ev: PointerEvent) => ev.pointerId === pointerId && stop();
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !drawing) return;
      ev.preventDefault();
      pickRef.current(null, add, false);
      stop();
    };
    function stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('selectstart', block, true);
      document.removeEventListener('dragstart', block, true);
      stopRef.current = () => {};
      setBox(null);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    document.addEventListener('selectstart', block, true);
    document.addEventListener('dragstart', block, true);
    stopRef.current = stop;
    pickRef.current([], add, true);
  }, []);

  return { box, startBox };
}
