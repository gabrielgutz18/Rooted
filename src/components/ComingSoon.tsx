// Menu links for what isn't built yet: Decorations and Profile customization. Each has a "Soon"
// tag and opens a short "Coming soon" note right under it, in the menu. While the Christmas
// special's teaser is on, the note can open it (it shows the Christmas decorations and covers).

import { useId, useState } from 'react';
import { useLang, type Lang } from '../lib/i18n';
import './coming-soon.css';

export type SoonKind = 'decorations' | 'customize';

const TEXT = {
  en: {
    soon: 'Soon',
    title: 'Coming soon',
    peek: 'Peek at the Christmas ones',
    decorations: { label: 'Decorations', note: 'Decorate the land around your tree.' },
    customize: { label: 'Profile customization', note: 'More ways to make your profile your own.' },
  },
  tl: {
    soon: 'Malapit na',
    title: 'Malapit na',
    peek: 'Silipin ang pamasko',
    decorations: { label: 'Mga dekorasyon', note: 'Palamutian ang lupa sa paligid ng puno mo.' },
    customize: { label: 'I-customize ang profile', note: 'Mas maraming paraan para gawing sarili mo ang profile mo.' },
  },
} satisfies Record<Lang, unknown>;

/** A Christmas ball, for Decorations. */
function BallIcon() {
  return (
    <svg className="soon-icon" viewBox="0 0 16 14" width="20" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="7" y="0" width="2" height="1" fill="var(--line)" />
      <rect x="6" y="1" width="4" height="3" fill="var(--line)" />
      <rect x="7" y="2" width="2" height="1" fill="#e8b04a" />
      <rect x="5" y="4" width="6" height="1" fill="var(--line)" />
      <rect x="4" y="5" width="8" height="1" fill="var(--line)" />
      <rect x="3" y="6" width="10" height="5" fill="var(--line)" />
      <rect x="4" y="11" width="8" height="1" fill="var(--line)" />
      <rect x="5" y="12" width="6" height="1" fill="var(--line)" />
      <rect x="5" y="5" width="6" height="1" fill="#d9483b" />
      <rect x="4" y="6" width="8" height="5" fill="#d9483b" />
      <rect x="5" y="11" width="6" height="1" fill="#a8322a" />
      <rect x="5" y="6" width="2" height="1" fill="#ffa395" />
      <rect x="5" y="7" width="1" height="1" fill="#ffa395" />
    </svg>
  );
}

/** A profile card with a brush stroke, for Profile customization. */
function CardIcon() {
  return (
    <svg className="soon-icon" viewBox="0 0 16 14" width="20" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="0" y="1" width="16" height="12" fill="var(--line)" />
      <rect x="1" y="2" width="14" height="10" fill="#bfe3f0" />
      <rect x="1" y="2" width="14" height="3" fill="#8f7fd8" />
      <rect x="3" y="4" width="4" height="4" fill="var(--line)" />
      <rect x="4" y="5" width="2" height="2" fill="#e8b04a" />
      <rect x="8" y="7" width="5" height="1" fill="var(--line)" />
      <rect x="3" y="9" width="10" height="1" fill="var(--line)" />
    </svg>
  );
}

export default function ComingSoon({ kind, onPeek }: { kind: SoonKind; onPeek?: () => void }) {
  const text = TEXT[useLang()];
  const { label, note } = text[kind];
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`soon ${open ? 'is-open' : ''}`}>
      <button type="button" className="side-link soon-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {kind === 'decorations' ? <BallIcon /> : <CardIcon />}
        <span className="soon-label">{label}</span>
        <span className="soon-tag">{text.soon}</span>
        <span className="soon-chev" aria-hidden="true">
          ▸
        </span>
      </button>
      {open && (
        <div id={id} className="soon-note">
          <p className="soon-title">{text.title}</p>
          <p className="muted small">{note}</p>
          {onPeek && (
            <button type="button" className="btn btn-small" onClick={onPeek}>
              {text.peek}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
