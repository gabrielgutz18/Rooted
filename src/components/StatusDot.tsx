// The dot beside someone's icon that says whether they're in the app right now (src/lib/presence.ts):
// green active, yellow away, red offline. A small round pixel light, drawn like the icons.

import { memo } from 'react';
import { useLang, type Lang } from '../lib/i18n';
import { useStatus, type Status } from '../lib/presence';
import './status-dot.css';

const TEXT = {
  en: { active: 'Active now', away: 'Away', inactive: 'Offline' },
  tl: { active: 'Aktibo ngayon', away: 'Wala muna', inactive: 'Offline' },
} satisfies Record<Lang, Record<Status, string>>;

export const useStatusText = () => TEXT[useLang()];

// a 7×7 pixel ball: fill, a light pixel top-left, a dark edge bottom-right, then the outline
const FILL = [
  [2, 1, 3, 1],
  [1, 2, 5, 3],
  [2, 5, 3, 1],
];
const SHADE = [
  [5, 4, 1, 1],
  [4, 5, 1, 1],
];
const OUTLINE = [
  [2, 0, 3, 1],
  [1, 1, 1, 1],
  [5, 1, 1, 1],
  [0, 2, 1, 3],
  [6, 2, 1, 3],
  [1, 5, 1, 1],
  [5, 5, 1, 1],
  [2, 6, 3, 1],
];
const rects = (list: number[][], className: string) =>
  list.map(([x, y, w, h]) => <rect key={`${className}${x},${y}`} className={className} x={x} y={y} width={w} height={h} />);

/**
 * `id`'s status as a dot. It names itself for screen readers and on hover; pass `quiet` when the
 * status is already written next to it.
 */
export const StatusDot = memo(function StatusDot({ id, size = 14, quiet = false }: { id: string; size?: number; quiet?: boolean }) {
  const status = useStatus(id);
  const text = useStatusText()[status];
  const a11y = quiet ? { 'aria-hidden': true } : { role: 'img', 'aria-label': text, title: text };
  return (
    <span className={`status-dot is-${status}`} data-status={status} {...a11y}>
      <svg width={size} height={size} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true">
        {rects(FILL, 'sd-fill')}
        <rect className="sd-light" x={2} y={2} width={1} height={1} />
        {rects(SHADE, 'sd-shade')}
        {rects(OUTLINE, 'sd-line')}
      </svg>
    </span>
  );
});

/** The dot and its words, e.g. "● Active now" on a profile. */
export function StatusLine({ id }: { id: string }) {
  const text = useStatusText()[useStatus(id)];
  return (
    <p className="muted small status-line">
      <StatusDot id={id} size={12} quiet />
      {text}
    </p>
  );
}
