// Menu links for what isn't built yet: Decorations and Profile customization. Each has a "Soon"
// tag and opens a short "Coming soon" note right under it, in the menu. While the Christmas
// special's teaser is on, the note can open it (it shows the Christmas decorations and covers).
// Once the admin has released it (`released`), it's a plain link with a "New" tag: it opens what
// you have (`onTry`), or else the Christmas event where it's won (`onPeek`).

import { useId, useState } from 'react';
import { useLang, type Lang } from '../lib/i18n';
import './coming-soon.css';

export type SoonKind = 'decorations' | 'customize';

const TEXT = {
  en: {
    soon: 'Soon',
    fresh: 'New',
    title: 'Coming soon',
    peek: 'Peek at the Christmas ones',
    tried: { testing: 'Testing · only you', some: 'Testing · some released', released: 'Released · everyone has them', new: 'New' },
    tryLights: 'Christmas decorations',
    tryCovers: 'Christmas covers',
    decorations: { label: 'Decorations', note: 'Decorate the land around your tree.' },
    customize: { label: 'Profile customization', note: 'More ways to make your profile your own.' },
  },
  tl: {
    soon: 'Malapit na',
    fresh: 'Bago',
    title: 'Malapit na',
    peek: 'Silipin ang pamasko',
    tried: { testing: 'Sinusubukan · ikaw lang', some: 'Sinusubukan · may inilabas na', released: 'Inilabas · nasa lahat na', new: 'Bago' },
    tryLights: 'Pamaskong dekorasyon',
    tryCovers: 'Pamaskong cover',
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

/** How what's being tried out is tagged: the admin's only, some or all of it released by the admin, or (for a member) new. */
export type Tried = 'testing' | 'some' | 'released' | 'new';

/**
 * `onTry`: what's being tried out (Decorations → the Christmas decorations, Profile customization
 * → the Christmas covers), for the admin, and for everyone once the admin releases it; left out,
 * the note is the same for everyone. `released`: it's out for everyone, so it isn't "Soon" any more.
 */
export default function ComingSoon({
  kind,
  onPeek,
  onTry,
  tried = 'testing',
  released = false,
}: {
  kind: SoonKind;
  onPeek?: () => void;
  onTry?: () => void;
  tried?: Tried;
  released?: boolean;
}) {
  const text = TEXT[useLang()];
  const { label, note } = text[kind];
  const [open, setOpen] = useState(false);
  const id = useId();
  const go = onTry ?? onPeek;
  if (released && go)
    return (
      <button type="button" className="side-link soon-btn is-out" onClick={go}>
        {kind === 'decorations' ? <BallIcon /> : <CardIcon />}
        <span className="soon-label">{label}</span>
        <span className="new-tag soon-new">{text.fresh}</span>
      </button>
    );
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
          {onTry && (
            <div className="soon-try">
              <span className="soon-try-tag">{text.tried[tried]}</span>
              <button type="button" className="btn btn-small btn-primary" onClick={onTry}>
                {kind === 'decorations' ? text.tryLights : text.tryCovers}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
