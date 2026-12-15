// The recovery key reminder (src/lib/recovery-card.ts says when it opens by itself): a cream card
// like the letter's, asking members to keep their recovery key safe. It shows the Recovery key
// window where a new key is made (Menu → More → Recovery key), and its button opens that window.

import { useEffect, useRef, type ReactNode } from 'react';
import { useLang, useT, type Lang } from '../lib/i18n';
import shotEn from '../assets/recovery/make-new-key-en.png';
import shotTl from '../assets/recovery/make-new-key-tl.png';
import './recovery-card.css';

const TEXT = {
  en: {
    kicker: 'A reminder from the developer',
    title: 'Keep your recovery key safe',
    body: 'Your recovery key opens your notes again if you ever forget your password. If you’ve already saved it somewhere safe, you’re all set.',
    ask: 'Haven’t saved it, or can’t find it? Make a new one with the password you sign in with now.',
    shot: shotEn,
    alt: 'The Recovery key window: a password filled in, and a red ring around the Make new key button',
    where: 'Menu → More → Recovery key',
    steps: [
      <>
        Enter your password and press <b>Make new key</b>.
      </>,
      <>
        Press <b>Copy</b>, and keep the key in a password manager or write it on paper.
      </>,
      <>Your old key stops working, so keep the new one.</>,
    ],
    make: 'Make a new key',
    saved: 'I’ve already saved it',
  },
  tl: {
    kicker: 'Paalala mula sa developer',
    title: 'Ingatan ang iyong recovery key',
    body: 'Ang iyong recovery key ang magbubukas muli ng iyong mga tala kapag nakalimutan mo ang iyong password. Kung naitago mo na ito sa ligtas na lugar, ayos ka na.',
    ask: 'Hindi pa naitatago, o hindi mo na mahanap? Gumawa ng bago gamit ang password na ginagamit mo ngayon sa pag-sign in.',
    shot: shotTl,
    alt: 'Ang window ng Recovery key: may nakalagay na password, at may pulang bilog sa paligid ng button na Gumawa ng bagong key',
    where: 'Menu → Iba pa → Recovery key',
    steps: [
      <>
        Ilagay ang iyong password at pindutin ang <b>Gumawa ng bagong key</b>.
      </>,
      <>
        Pindutin ang <b>Kopyahin</b>, at itago ang key sa isang password manager o isulat sa papel.
      </>,
      <>Hindi na gagana ang luma mong key, kaya itago ang bago.</>,
    ],
    make: 'Gumawa ng bagong key',
    saved: 'Naitago ko na ito',
  },
} satisfies Record<Lang, { steps: ReactNode[] } & Record<string, unknown>>;

/** A key in pixels: X is gold, anything else is clear. */
const KEY = ['.XXXX..........', 'XX..XX.........', 'X....XXXXXXXXXX', 'X....XXXXXXXXXX', 'XX..XX......X.X', '.XXXX.......X.X'];

function KeyMark() {
  return (
    <svg className="rcard-mark" viewBox={`0 0 ${KEY[0].length} ${KEY.length}`} shapeRendering="crispEdges" aria-hidden="true">
      {KEY.flatMap((row, y) => [...row].map((ch, x) => (ch === 'X' ? <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill="#e0a020" /> : null)))}
    </svg>
  );
}

export default function RecoveryCard({ onClose, onMake }: { onClose(): void; onMake(): void }) {
  const t = useT();
  const text = TEXT[useLang()];
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="rcard" role="dialog" aria-modal="true" aria-labelledby="rcard-title" tabIndex={-1}>
        <button type="button" className="btn btn-small rcard-x" onClick={onClose}>
          {t.close}
        </button>
        <article className="rcard-paper">
          <KeyMark />
          <p className="rcard-kicker">{text.kicker}</p>
          <h2 id="rcard-title" className="rcard-title">
            {text.title}
          </h2>
          <p>{text.body}</p>
          <p className="rcard-ask">{text.ask}</p>
          <figure className="rcard-shot">
            <img src={text.shot} alt={text.alt} width={480} height={282} decoding="async" />
            <figcaption>{text.where}</figcaption>
          </figure>
          <ol className="rcard-steps">
            {text.steps.map((s, k) => (
              <li key={k}>{s}</li>
            ))}
          </ol>
          <div className="rcard-actions">
            <button type="button" className="btn" onClick={onClose}>
              {text.saved}
            </button>
            <button type="button" className="btn btn-primary" onClick={onMake}>
              {text.make}
            </button>
          </div>
        </article>
      </div>
    </>
  );
}
