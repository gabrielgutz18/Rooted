import { useEffect, useRef, type ReactNode } from 'react';
import { APK, isWindows, useInstall, type InstallView } from '../lib/install';
import { useT } from '../lib/i18n';
import './downloads.css';

/** What to look for at each iPhone step: Safari's compass, Share, Add to Home Screen, and Rooted. */
const IOS_PICS: ReactNode[] = [
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="m16.5 7.5-3 6-6 3 3-6z" />
  </>,
  <path d="M8 9H5v13h14V9h-3M12 15V2M8 6l4-4 4 4" />,
  <path d="M3 3h18v18H3zM12 8v8M8 12h8" />,
  <image href="/icons/icon-192.png" width="24" height="24" />,
];

function Steps({ steps }: { steps: ReactNode[] }) {
  return (
    <ol className="steps">
      {steps.map((step, i) => (
        <li key={i}>{step}</li>
      ))}
    </ol>
  );
}

function IosSteps() {
  const t = useT();
  return (
    <ol className="ios-steps">
      {t.installSteps.ios.map((step, i) => (
        <li key={i}>
          <svg className="ios-pic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {IOS_PICS[i]}
          </svg>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * How to get Rooted, for what was picked (`view`). It may not be for the device in hand (an iPhone's
 * steps read on a computer), so the browser's own install is only offered when it is.
 */
export default function InstallDialog({ view, onClose }: { view: InstallView; onClose(): void }) {
  const t = useT();
  const { platform, canPrompt, prompt } = useInstall();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  /** On this device: the browser's own install when it has one to show, or the steps. */
  const here = canPrompt ? (
    <button className="btn btn-primary" onClick={() => (onClose(), void prompt())}>
      {t.installShort}
    </button>
  ) : platform === 'ios' ? (
    <IosSteps />
  ) : (
    <Steps steps={platform === 'desktop' && isWindows ? t.windowsSteps : t.installSteps[platform]} />
  );

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="px-panel picker picker-narrow" role="dialog" aria-modal="true" aria-labelledby="install-title" tabIndex={-1}>
        <div className="composer-head">
          <h2 id="install-title" className="panel-title">
            {{ android: t.apkTitle, windows: t.windowsTitle, ios: t.iosTitle, web: t.installTitle }[view]}
          </h2>
          <button className="btn btn-small" onClick={onClose}>
            {t.close}
          </button>
        </div>
        <p className="muted">{t.installIntro}</p>

        {view === 'android' && (
          <>
            {platform === 'android' ? (
              <>
                <h3 className="install-way">{t.installBrowserWay}</h3>
                {here}
                <h3 className="install-way">{t.apkWay}</h3>
              </>
            ) : (
              <p>{t.apkOnComputer}</p>
            )}
            <a className="btn install-apk" href={APK} download="Rooted.apk">
              {t.apkDownload}
            </a>
            <Steps steps={t.apkSteps} />
            <p className="muted small">{t.apkOnlyOne}</p>
          </>
        )}

        {view === 'windows' && (
          <>
            <p>{t.windowsHow}</p>
            {isWindows ? (
              here
            ) : (
              <>
                <p>{t.windowsElsewhere}</p>
                <Steps steps={t.windowsSteps} />
                {platform === 'desktop' && (
                  <>
                    <h3 className="install-way">{t.installHere}</h3>
                    {here}
                  </>
                )}
              </>
            )}
          </>
        )}

        {view === 'ios' && <IosSteps />}

        {view === 'web' && (
          <>
            {platform !== 'ios' && <h3 className="install-way">{t.installHere}</h3>}
            {here}
            {platform !== 'ios' && (
              <>
                <h3 className="install-way">{t.iosTitle}</h3>
                <IosSteps />
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
