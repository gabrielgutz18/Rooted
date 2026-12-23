import type { ReactNode } from 'react';
import type { InstallView, useInstall } from '../lib/install';
import { useT } from '../lib/i18n';
import './downloads.css';

// The ways to get Rooted: the buttons on the landing page, and the links in Menu → Downloads.
// Each opens the install window (InstallDialog.tsx) at its own view.

function Logo({ box, children }: { box: string; children: ReactNode }) {
  return (
    <svg className="dl-logo" viewBox={box} aria-hidden="true">
      {children}
    </svg>
  );
}

const LOGOS: Record<Exclude<InstallView, 'ios'>, ReactNode> = {
  android: (
    <Logo box="0 0 24 24">
      <path d="M7 5.2 9 9M17 5.2 15 9" stroke="#3ddc84" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2 18.5a10 10 0 0 1 20 0z" fill="#3ddc84" />
      <circle cx="7.6" cy="14.6" r="1.1" fill="#10301f" />
      <circle cx="16.4" cy="14.6" r="1.1" fill="#10301f" />
    </Logo>
  ),
  windows: (
    <Logo box="0 0 24 24">
      <path d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z" fill="#0a84e0" />
    </Logo>
  ),
  web: (
    <Logo box="0 0 24 24">
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
        <path d="M2.5 12h19" />
      </g>
    </Logo>
  ),
};

interface Props {
  install: ReturnType<typeof useInstall>;
  onPick(view: InstallView): void;
}

/** The landing page: Android and Windows side by side, and a small link for an iPhone under them. */
export function DownloadButtons({ install, onPick }: Props) {
  const t = useT();
  return (
    <div className="dl">
      <div className="dl-row">
        {(['android', 'windows'] as const).filter(install.offers).map((v) => (
          <button key={v} type="button" className="btn dl-btn" onClick={() => onPick(v)}>
            {LOGOS[v]}
            <span className="dl-words">
              <span className="dl-for">{t.downloadFor}</span> <span className="dl-name">{v === 'android' ? 'Android' : 'Windows'}</span>
            </span>
          </button>
        ))}
      </div>
      {install.offers('ios') && (
        <button type="button" className="link dl-ios" onClick={() => onPick('ios')}>
          {t.downloadIos}
        </button>
      )}
    </div>
  );
}

/** Menu → Downloads: what's inside the folder. */
export function DownloadLinks({ install, onPick }: Props) {
  const t = useT();
  const names = { android: 'Android (APK)', web: t.downloadWeb, windows: 'Windows' };
  return (['android', 'web', 'windows'] as const).filter(install.offers).map((v) => (
    <button key={v} type="button" className="side-sub dl-link" onClick={() => onPick(v)}>
      {LOGOS[v]}
      {names[v]}
    </button>
  ));
}
