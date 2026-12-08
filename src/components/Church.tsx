// Your church (src/lib/church.ts): the line friends see, and the field you type it in (Menu →
// Profile customization, and Menu → My profile → Your church).

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CHURCH_MAX } from '../lib/church';
import { iconRuns } from '../lib/folders';
import { errorText, useLang, useT, type Lang } from '../lib/i18n';
import { tidy } from '../lib/names';
import { findBadWords } from '../lib/profanity';
import './church.css';

const TEXT = {
  en: {
    title: 'Your church',
    change: 'Change your church',
    none: 'None yet',
    hint: 'Friends see it in their Friends list, on your card and on your profile. Leave it empty to show none.',
    placeholder: 'e.g. Christ-Centered Church',
    save: 'Save church',
    saved: 'Saved',
  },
  tl: {
    title: 'Iyong simbahan',
    change: 'Palitan ang iyong simbahan',
    none: 'Wala pa',
    hint: 'Makikita ito ng mga kaibigan sa listahan nila ng Mga Kaibigan, sa iyong card at sa iyong profile. Iwanang walang laman kung ayaw mong ipakita.',
    placeholder: 'hal. Christ-Centered Church',
    save: 'I-save ang simbahan',
    saved: 'Na-save',
  },
} satisfies Record<Lang, Record<string, string>>;

export const useChurchText = () => TEXT[useLang()];

/** Saves what was typed (empty: none); returns why it couldn't be saved, or null. */
export type SaveChurch = (church: string) => Promise<string | null>;

const ICON = iconRuns('church', 'currentColor');

/** Someone's church, with a little pixel church beside it. Nothing when they haven't put one. */
export function ChurchLine({ church }: { church: string | null | undefined }) {
  if (!church) return null;
  return (
    <span className="church">
      <svg className="church-icon" viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true">
        {ICON.map((r) => (
          <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} />
        ))}
      </svg>
      <span className="church-name">{church}</span>
    </span>
  );
}

export function ChurchForm({
  current,
  onSave,
  onDone,
  onCancel,
}: {
  current: string | null | undefined;
  onSave: SaveChurch;
  /** it was saved; left out, the form stays and says so */
  onDone?(): void;
  /** opened by a button (My profile): starts on the field, with Cancel */
  onCancel?(): void;
}) {
  const t = useT();
  const x = useChurchText();
  const now = current ?? '';
  const [text, setText] = useState(now);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const opened = !!onCancel;

  useEffect(() => setText(now), [now]); // as it was saved, spaces tidied
  useEffect(() => {
    if (opened) input.current?.focus();
  }, [opened]);

  // friends read it, so the same words are refused as in notes (src/lib/profanity.ts)
  const bad = findBadWords(text);
  const same = tidy(text) === now;
  const problem = bad.length ? t.badWordField(bad) : error && errorText(t, error);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || same || bad.length) return;
    setBusy(true);
    setError(null);
    const why = await onSave(text);
    setBusy(false);
    if (why) return setError(why);
    setSaved(true);
    onDone?.();
  }

  return (
    <form className="church-form" onSubmit={save} noValidate>
      <label className="field">
        <span className="field-label">{x.title}</span>
        <input
          ref={input}
          type="text"
          maxLength={CHURCH_MAX}
          autoComplete="off"
          autoCapitalize="words"
          placeholder={x.placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
            setSaved(false);
          }}
        />
      </label>
      <p className="muted small">{x.hint}</p>
      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
      <div className="church-foot">
        <span className="muted small church-saved" role="status">
          {saved && x.saved}
        </span>
        {onCancel && (
          <button type="button" className="btn btn-small" onClick={onCancel}>
            {t.cancel}
          </button>
        )}
        <button className="btn btn-small btn-primary" disabled={busy || same || bad.length > 0}>
          {busy ? t.pleaseWait : x.save}
        </button>
      </div>
    </form>
  );
}
