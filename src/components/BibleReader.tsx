import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { LANGS, useLang, useT } from '../lib/i18n';
import {
  BOOKS, bookName, keepOffline, keepPlace, lastPlace, loadBook, MAX_VERSES, parseRef, quote, refText, tapVerse,
  type BookText, type Place, type Range, type Version,
} from '../lib/bible';
import './bible.css';

/** A little pixel Bible: a closed leather book with a gold cross, its pages and a ribbon below. */
export function BibleIcon() {
  return (
    <svg viewBox="0 0 14 17" width="28" height="34" shapeRendering="crispEdges" aria-hidden="true">
      {/* outline, cover, spine */}
      <path fill="#2a2433" d="M1 0h12v1h1v14h-1v1H1v-1H0V1h1z" />
      <path fill="#8c3b2e" d="M1 1h12v11H1z" />
      <path fill="#b5584a" d="M4 1h9v1H4z" />
      <path fill="#642720" d="M1 1h2v13H1z" />
      {/* the cross */}
      <path fill="#f6cf5a" d="M7 3h2v2h2v2H9v4H7V7H5V5h2z" />
      {/* the pages, and the back cover under them */}
      <path fill="#fff3d0" d="M3 12h10v2H3z" />
      <path fill="#d9c08c" d="M3 13h10v1H3z" />
      <path fill="#8c3b2e" d="M1 14h12v1H1z" />
      {/* the ribbon */}
      <path fill="#e0483b" d="M10 12h2v5h-1v-1h-1z" />
    </svg>
  );
}

/**
 * The Bible, opened from Today's note: pick a book and chapter (or type "John 3:16"), tap a verse,
 * or a few in a row, and + Note hands them to the note. English and Tagalog have the same verse
 * numbers, so switching keeps your place and what you picked.
 */
export default function BibleReader({ onAdd, onClose }: { /** false: the note has no room for it */ onAdd(text: string): boolean; onClose(): void }) {
  const t = useT();
  const lang = useLang();
  const [version, setVersion] = useState<Version>(lang === 'tl' ? 'adb' : 'kjv');
  const [place, setPlace] = useState<Place>(lastPlace);
  const [sel, setSel] = useState<Range | null>(null);
  const [find, setFind] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [jump, setJump] = useState(0); // counts the references gone to, to scroll there each time
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);

  const id = `${version}/${place.book}`;
  const [load, setLoad] = useState<{ id: string; text: BookText | null } | null>(null); // text null: it failed
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadBook(version, place.book).then(
      (text) => {
        if (live) setLoad({ id, text });
        void keepOffline(version);
      },
      () => live && setLoad({ id, text: null }),
    );
    return () => {
      live = false;
    };
  }, [id, version, place.book, attempt]);
  const here = load?.id === id ? load : null;
  const text = here?.text ?? null;
  const verses = text?.[place.chapter - 1] ?? [];
  // a typed reference can ask for verses the chapter doesn't have
  const picked: Range | null = sel && sel[0] <= verses.length ? [sel[0], Math.min(sel[1], verses.length)] : null;

  useEffect(() => keepPlace(place), [place]);

  // a new page starts at the top, or at the verse picked
  const first = useRef<number | null>(null);
  useEffect(() => {
    first.current = picked?.[0] ?? null;
  });
  useEffect(() => {
    if (!text || !page.current) return;
    const verse = first.current && page.current.querySelector(`[data-verse="${first.current}"]`);
    if (verse) verse.scrollIntoView({ block: 'center' });
    else page.current.scrollTop = 0;
  }, [text, place, jump]);

  // focus the window, Escape closes it, and focus goes back where it was
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  function turn(to: Place, range: Range | null = null) {
    setPlace(to);
    setSel(range);
    setProblem(null);
  }
  function go(e: FormEvent) {
    e.preventDefault();
    const ref = parseRef(find);
    if (!ref) return setProblem(t.bibleNotFound);
    const { book, chapter, verse, end } = ref;
    turn({ book, chapter }, verse ? [verse, Math.min(Math.max(verse, end ?? verse), verse + MAX_VERSES - 1)] : null);
    setJump((n) => n + 1);
    setFind('');
    (document.activeElement as HTMLElement | null)?.blur(); // puts a phone's keyboard away
  }
  function tap(n: number) {
    const next = tapVerse(picked, n);
    setProblem(next && next === picked ? t.bibleMax(MAX_VERSES) : null);
    setSel(next);
  }
  function add() {
    if (text && picked && !onAdd(quote(version, place.book, place.chapter, picked, text))) setProblem(t.bibleNoRoom);
  }

  const { book, chapter } = place;
  const prev = chapter > 1 ? { book, chapter: chapter - 1 } : book > 1 ? { book: book - 1, chapter: BOOKS[book - 2].chapters } : null;
  const next = chapter < BOOKS[book - 1].chapters ? { book, chapter: chapter + 1 } : book < BOOKS.length ? { book: book + 1, chapter: 1 } : null;

  return createPortal(
    <>
      <div className="modal-scrim" onClick={onClose} />
      <div ref={box} className="px-panel picker bible" role="dialog" aria-modal="true" aria-labelledby="bible-title" tabIndex={-1}>
        <div className="composer-head">
          <h2 id="bible-title" className="panel-title">
            {t.bibleTitle}
          </h2>
          <button className="btn btn-small" onClick={onClose}>
            {t.close}
          </button>
        </div>

        <div className="bible-bar">
          <select className="bible-book" aria-label={t.bibleBook} value={book} onChange={(e) => turn({ book: Number(e.target.value), chapter: 1 })}>
            {BOOKS.map((b, i) => (
              <option key={b.en} value={i + 1}>
                {bookName(version, i + 1)}
              </option>
            ))}
          </select>
          <select aria-label={t.bibleChapter} value={chapter} onChange={(e) => turn({ book, chapter: Number(e.target.value) })}>
            {Array.from({ length: BOOKS[book - 1].chapters }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
          <span className="bible-langs">
            {LANGS.map((l) => {
              const v: Version = l.id === 'tl' ? 'adb' : 'kjv';
              return (
                <button key={l.id} className={`btn btn-small ${v === version ? 'btn-primary' : ''}`} aria-pressed={v === version} onClick={() => setVersion(v)}>
                  {l.name}
                </button>
              );
            })}
          </span>
          <form className="bible-find" onSubmit={go}>
            <input className="search" type="search" aria-label={t.bibleFind} placeholder={t.bibleFind} value={find} onChange={(e) => setFind(e.target.value)} />
            <button className="btn btn-small">{t.bibleGo}</button>
          </form>
        </div>

        <div ref={page} className="bible-page" aria-busy={!here} lang={version === 'adb' ? 'tl' : 'en'}>
          {here && !text ? (
            <div className="bible-status" role="alert">
              <p>{t.bibleFailed}</p>
              <button
                className="btn btn-small"
                onClick={() => {
                  setLoad(null);
                  setAttempt((n) => n + 1);
                }}
              >
                {t.exportRetry}
              </button>
            </div>
          ) : !text ? (
            <p className="bible-status muted">{t.loading}</p>
          ) : (
            <>
              {verses.map((words, i) => (
                <button key={i} className="bible-verse" data-verse={i + 1} aria-pressed={!!picked && i + 1 >= picked[0] && i + 1 <= picked[1]} onClick={() => tap(i + 1)}>
                  <b>{i + 1}</b> {words}
                </button>
              ))}
              <div className="bible-turn">
                <button className="btn btn-small" disabled={!prev} aria-label={t.biblePrev} onClick={() => prev && turn(prev)}>
                  ← {prev && `${bookName(version, prev.book)} ${prev.chapter}`}
                </button>
                <button className="btn btn-small" disabled={!next} aria-label={t.bibleNext} onClick={() => next && turn(next)}>
                  {next && `${bookName(version, next.book)} ${next.chapter}`} →
                </button>
              </div>
            </>
          )}
        </div>

        <div className="bible-foot">
          {problem && (
            <p className="form-error" role="alert">
              {problem}
            </p>
          )}
          {picked ? (
            <>
              <strong>{refText(version, book, chapter, picked)}</strong>
              <span className="note-edit-actions">
                <button className="btn btn-small" onClick={() => turn(place)}>
                  {t.bibleClear}
                </button>
                <button className="btn btn-primary" onClick={add}>
                  {t.bibleAdd}
                </button>
              </span>
            </>
          ) : (
            <span className="muted small">{t.bibleHint}</span>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
