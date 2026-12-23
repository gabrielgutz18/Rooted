// The Notifications switch in the menu (On or Off, nothing else to choose; src/lib/push.ts), and the
// card that offers it once, right after a note is saved.

import { useId } from 'react';
import { errorText, useLang, useT, type Lang } from '../lib/i18n';
import type { Push } from '../lib/push';
import './watering.css';

const WORDS = {
  en: {
    title: 'Notifications',
    on: 'On',
    off: 'Off',
    what: 'A reminder at 8 PM on days you haven’t written, and when a friend waters your tree.',
    install: 'On an iPhone, add Rooted to your Home Screen first, then turn this on there.',
    how: 'Show me how',
    blocked: 'Notifications are blocked for Rooted. Allow them in your browser’s or phone’s settings, then come back.',
    unsupported: 'This browser can’t show notifications.',
    cardTitle: 'Keep your lamp burning',
    card: 'Get a gentle reminder at 8 PM on days you haven’t written, and hear when a friend waters your tree.',
    turnOn: 'Turn on',
    notNow: 'Not now',
  },
  tl: {
    title: 'Mga notification',
    on: 'Bukas',
    off: 'Sarado',
    what: 'Paalala tuwing 8 PM sa mga araw na hindi ka pa nagsusulat, at kapag may kaibigang nagdilig ng iyong puno.',
    install: 'Sa iPhone, idagdag muna ang Rooted sa Home Screen, saka ito buksan doon.',
    how: 'Ipakita kung paano',
    blocked: 'Naka-block ang mga notification ng Rooted. Payagan ang mga ito sa settings ng iyong browser o phone, saka bumalik dito.',
    unsupported: 'Hindi makapagpakita ng notification ang browser na ito.',
    cardTitle: 'Panatilihing nagniningas ang iyong ilawan',
    card: 'Makatanggap ng malumanay na paalala tuwing 8 PM sa mga araw na hindi ka pa nagsusulat, at malaman kapag may kaibigang nagdilig ng iyong puno.',
    turnOn: 'Buksan',
    notNow: 'Hindi muna',
  },
} satisfies Record<Lang, unknown>;

function Problem({ push }: { push: Push }) {
  const t = useT();
  if (!push.error) return null;
  return (
    <p className="form-error small" role="alert">
      {errorText(t, push.error instanceof Error ? push.error.message : String(push.error))}
    </p>
  );
}

export function NotificationSwitch({ push, onInstall }: { push: Push; onInstall(): void }) {
  const w = WORDS[useLang()];
  const id = useId();
  const { state } = push;
  if (state === 'loading') return null;
  const on = state === 'on';
  const can = on || state === 'off';
  return (
    <div className="notif">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={id}
        className="side-link notif-switch"
        disabled={!can || push.busy}
        onClick={() => void (on ? push.turnOff() : push.turnOn())}
      >
        {w.title}
        <span className={`notif-track ${on ? 'is-on' : ''}`} aria-hidden>
          <span className="notif-word">{on ? w.on : w.off}</span>
          <span className="notif-knob" />
        </span>
      </button>
      <p id={id} className="muted small notif-note">
        {state === 'install' ? w.install : state === 'blocked' ? w.blocked : state === 'unsupported' ? w.unsupported : w.what}{' '}
        {state === 'install' && (
          <button type="button" className="link" onClick={onInstall}>
            {w.how}
          </button>
        )}
      </p>
      <Problem push={push} />
    </div>
  );
}

export function NotificationCard({ push, onInstall, onClose }: { push: Push; onInstall(): void; onClose(): void }) {
  const w = WORDS[useLang()];
  const id = useId();
  const install = push.state === 'install';
  if (!install && push.state !== 'off') return null; // turned on (or blocked) from here: done
  return (
    <section className="px-panel notif-card" aria-labelledby={id}>
      <h2 id={id} className="panel-title">
        {w.cardTitle}
      </h2>
      <p>{w.card}</p>
      {install && <p className="muted small">{w.install}</p>}
      <Problem push={push} />
      <div className="notif-card-actions">
        <button type="button" className="btn btn-small" onClick={onClose}>
          {w.notNow}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={push.busy}
          onClick={() => {
            if (!install) return void push.turnOn();
            onInstall();
            onClose();
          }}
        >
          {install ? w.how : w.turnOn}
        </button>
      </div>
    </section>
  );
}
