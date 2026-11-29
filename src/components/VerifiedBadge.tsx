// The blue verified check by the developer's name (the account with is_admin), so members
// can tell who made Rooted: by their name in the menu, the friends list, their profile, their
// tree and their pinned note. Every member can already read is_admin, so no database update.

import { useLang, type Lang } from '../lib/i18n';
import './verified-badge.css';

const TEXT = {
  en: {
    label: 'Verified: Rooted’s developer',
    role: 'Rooted’s developer',
  },
  tl: {
    label: 'Beripikado: ang developer ng Rooted',
    role: 'Developer ng Rooted',
  },
} satisfies Record<Lang, unknown>;

/** A seal: a circle with 8 soft bumps round its edge, one at the top. */
const SEAL = (() => {
  const N = 96;
  const pts: string[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 10.2 + 1.25 * Math.cos(8 * a);
    pts.push(`${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();

/**
 * The badge itself, sized to the text it follows. Shows nothing for anyone else. Its words are
 * a tooltip and the screen-reader name, never text, so the name beside it reads as just the name.
 */
export function VerifiedBadge({ show = true }: { show?: boolean }) {
  const v = TEXT[useLang()];
  if (!show) return null;
  return (
    <span className="verified-badge" role="img" aria-label={v.label} title={v.label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={SEAL} fill="#0095f6" />
        <path d="M7.4 12.3l3.1 3.1 6.1-6.3" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** On the developer's profile, under their name: says in words what the check means. */
export function DeveloperRole({ show = true }: { show?: boolean }) {
  const v = TEXT[useLang()];
  if (!show) return null;
  return (
    <p className="verified-role">
      <svg className="verified-badge" viewBox="0 0 24 24" aria-hidden="true">
        <path d={SEAL} fill="#0095f6" />
        <path d="M7.4 12.3l3.1 3.1 6.1-6.3" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {v.role}
    </p>
  );
}
