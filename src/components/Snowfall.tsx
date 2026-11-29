// The Christmas look (src/lib/christmas.ts): pixel snow drifting down the page, behind everything
// on it, so it shows only in the gaps between the cards (the trees' scenes draw their own snow,
// src/scene/engine.ts). The snow on top of the landing page's cards is in christmas-theme.css.

import { christmasLook } from '../lib/christmas';
import './christmas-theme.css';

const FLAKES = 44;

/** Turn the Christmas look on for the page when it's the season (once, as the app starts). */
export function applyChristmasLook(): boolean {
  const on = christmasLook();
  if (on) document.documentElement.dataset.season = 'christmas';
  return on;
}

export default function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {Array.from({ length: FLAKES }, (_, i) => {
        const big = i % 6 === 0;
        return (
          <i
            key={i}
            className={big ? 'is-big' : undefined}
            style={{
              left: `${(i * 37 + (i % 3) * 11) % 100}%`,
              animationDuration: `${(big ? 13 : 18) + ((i * 13) % 11)}s`,
              animationDelay: `${-((i * 7.3) % 26).toFixed(1)}s`,
              ['--drift' as string]: `${((i * 17) % 7) * 9 - 18}px`,
              opacity: big ? 0.9 : 0.5 + ((i * 5) % 4) * 0.1,
            }}
          />
        );
      })}
    </div>
  );
}
