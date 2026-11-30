// A profile cover, drawn on a little canvas (the art is in ./cover-art.ts). It fills whatever box
// it's put in, cropped to fit, with crisp pixels. The legendary covers move, all of them on one
// shared clock; they stand still while off screen, while the page is hidden, and for anyone who
// has asked their device for less motion.

import { useEffect, useRef } from 'react';
import { COVER_H, COVER_W, LOOP_MS, STILL_MS, paintCover } from './cover-art';
import type { CoverId } from '../lib/covers';
import './customize.css';

const FRAME_MS = 1000 / 14; // the pixel art moves at about 14 frames a second

// one clock for every moving cover on the page
const watchers = new Set<(now: number) => void>();
let raf = 0;
let last = 0;
function tick(now: number) {
  raf = requestAnimationFrame(tick);
  if (now - last < FRAME_MS) return;
  last = now;
  watchers.forEach((w) => w(now));
}
function watch(w: (now: number) => void) {
  watchers.add(w);
  if (!raf) raf = requestAnimationFrame(tick);
  return () => {
    watchers.delete(w);
    if (!watchers.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Cover({ id, className = '' }: { id: CoverId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const draw = (t: number) => paintCover(c, id, t);
    if (!LOOP_MS[id] || lessMotion()) {
      draw(STILL_MS[id]);
      return;
    }
    draw(STILL_MS[id]);
    // only while it can be seen
    let seen = true;
    let stop: (() => void) | null = null;
    const update = () => {
      const go = seen && !document.hidden;
      if (go && !stop) stop = watch(draw);
      else if (!go && stop) {
        stop();
        stop = null;
      }
    };
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => ((seen = e.isIntersecting), update())) : null;
    if (ref.current) io?.observe(ref.current);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', update);
      stop?.();
    };
  }, [id]);

  return <canvas ref={ref} className={`cover ${className}`} width={COVER_W} height={COVER_H} data-cover={id} aria-hidden="true" />;
}
