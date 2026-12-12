// Keeping Rooted a safe place (src/lib/profanity.ts, supabase/migrations/20261202000000_moderation.sql):
//  - BadWordWarning: under the note's subject and body, as soon as a blocked word is typed
//  - Banned: what a banned member sees instead of their garden, with an appeal to the admin
//  - ModerationAlert: the admin's notice that reports or appeals are waiting
//  - Moderation: the admin's reports (ban or dismiss), appeals (lift the ban or keep it), and
//    the blocked words themselves (kept in the database, not the public code)

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { backend, type BanAppeal, type MyBan, type WordReport } from '../lib/backend';
import { replaceBlockedWords } from '../lib/blocked-words';
import type { BlockedWord } from '../lib/profanity';
import { checkBan } from '../lib/ban';
import { errorText, useT } from '../lib/i18n';
import { findBadWords } from '../lib/profanity';
import LangSwitch from './LangSwitch';
import './moderation.css';

const messageOf = (err: unknown) => (err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err));

export function BadWordWarning({ words }: { words: string[] }) {
  const t = useT();
  if (!words.length) return null;
  return (
    <p className="bad-word-warning" role="alert">
      <span aria-hidden="true">⚠</span> {t.badWordField(words)}
    </p>
  );
}

/** `text` with the blocked words marked, for the admin's report. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const t = useT();
  if (!text) return <span className="muted">{t.noSubject}</span>;
  const pieces = words.filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s.\\-]+'));
  if (!pieces.length) return <>{text}</>;
  const re = new RegExp(`(${pieces.join('|')})`, 'gi');
  const parts: ReactNode[] = text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
  return <>{parts}</>;
}

export function Banned({ ban, onSignOut }: { ban: MyBan; onSignOut(): void }) {
  const t = useT();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const waiting = ban.appeal?.status === 'pending';
  const canAppeal = !waiting && ban.appealsLeft > 0;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!message.trim()) return setError(t.errors['Write your appeal first.'] ?? 'Write your appeal first.');
    setBusy(true);
    setError(null);
    try {
      await backend.sendAppeal(message);
      setSent(true);
      setMessage('');
      await checkBan();
    } catch (err) {
      setError(errorText(t, messageOf(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth banned-screen">
      <section className="px-panel auth-card banned-card" aria-labelledby="banned-title">
        <LangSwitch className="lang-auth" />
        <div className="banned-icon" aria-hidden="true">⛔</div>
        <h1 id="banned-title" className="banned-title">
          {t.bannedTitle}
        </h1>
        {ban.words.length > 0 && (
          <p className="banned-words">
            {t.bannedWords}:{' '}
            {ban.words.map((w, i) => (
              <span key={w}>
                {i > 0 && ', '}
                <b>“{w}”</b>
              </span>
            ))}
          </p>
        )}
        <p>{t.bannedSafe}</p>

        <div className="banned-appeal">
          <h2 className="banned-sub">{t.bannedMistake}</h2>
          <p className="muted">{t.bannedMistakeHint}</p>

          {sent && (
            <p className="form-info" role="status">
              {t.appealSent}
            </p>
          )}
          {!sent && waiting && (
            <p className="form-info" role="status">
              {t.appealWaiting}
            </p>
          )}
          {!waiting && ban.appeal?.status === 'rejected' && <p className="form-error">{t.appealRejected}</p>}
          {ban.appeal && (
            <blockquote className="banned-quote">
              <span className="muted small">{t.yourAppeal}</span>
              <span>{ban.appeal.message}</span>
            </blockquote>
          )}

          {canAppeal ? (
            <form onSubmit={send}>
              <label className="field">
                <span className="field-label">{t.appealLabel}</span>
                <textarea value={message} rows={4} maxLength={1000} placeholder={t.appealPlaceholder} onChange={(e) => setMessage(e.target.value)} />
              </label>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <p className="muted small">{t.appealsLeft(ban.appealsLeft)}</p>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? t.pleaseWait : t.sendAppeal}
              </button>
            </form>
          ) : (
            !waiting && <p className="muted small">{t.appealsUsed}</p>
          )}
        </div>

        <div className="banned-foot">
          <button type="button" className="btn btn-small" onClick={() => void checkBan()}>
            {t.checkAgain}
          </button>
          <button type="button" className="btn btn-small" onClick={onSignOut}>
            {t.signOut}
          </button>
        </div>
      </section>
    </div>
  );
}

/** How many reports and appeals are waiting on the admin, checked now and then. */
export function useModerationCount(isAdmin: boolean) {
  const [count, setCount] = useState({ reports: 0, appeals: 0 });
  const refresh = useCallback(() => {
    if (!isAdmin) return;
    Promise.all([backend.adminReports(), backend.adminAppeals()])
      .then(([r, a]) => setCount({ reports: r.filter((x) => x.status === 'open').length, appeals: a.filter((x) => x.status === 'pending').length }))
      .catch(() => {
        /* the update isn't run yet, or offline: nothing to show */
      });
  }, [isAdmin]);
  useEffect(() => {
    refresh();
    if (!isAdmin) return;
    const tick = setInterval(refresh, 60_000);
    const back = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
    };
  }, [isAdmin, refresh]);
  return { ...count, refresh };
}

export function ModerationAlert({ reports, appeals, onReview }: { reports: number; appeals: number; onReview(): void }) {
  const t = useT();
  if (!reports && !appeals) return null;
  return (
    <div className="px-panel moderation-alert" role="status">
      <span aria-hidden="true">🚩</span>
      <span className="moderation-alert-text">{t.moderationAlert(reports, appeals)}</span>
      <button className="btn btn-small btn-primary" onClick={onReview}>
        {t.review}
      </button>
    </div>
  );
}

export function Moderation({ onError, onChange }: { onError(msg: string): void; onChange(): void }) {
  const t = useT();
  const [tab, setTab] = useState<'reports' | 'appeals' | 'words'>('reports');
  const [reports, setReports] = useState<WordReport[] | null>(null);
  const [appeals, setAppeals] = useState<BanAppeal[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), [t.locale]);

  const load = useCallback(() => {
    backend.adminReports().then(setReports).catch((err) => {
      setReports([]);
      onError(errorText(t, messageOf(err)));
    });
    backend.adminAppeals().then(setAppeals).catch(() => setAppeals([]));
  }, [onError, t]);
  useEffect(load, [load]);

  async function act(id: string, ask: string, run: () => Promise<void>) {
    if (!window.confirm(ask)) return;
    setBusy(id);
    try {
      await run();
      load();
      onChange();
    } catch (err) {
      onError(errorText(t, messageOf(err)));
    } finally {
      setBusy(null);
    }
  }

  const openReports = reports?.filter((r) => r.status === 'open').length ?? 0;
  const waitingAppeals = appeals?.filter((a) => a.status === 'pending').length ?? 0;
  const name = (x: { display_name: string; username: string | null }) => (
    <>
      <b>{x.display_name}</b>
      {x.username && <span className="muted small"> @{x.username}</span>}
    </>
  );

  return (
    <section className="px-panel moderation" aria-labelledby="moderation-title">
      <div className="composer-head">
        <h2 id="moderation-title" className="panel-title">
          {t.moderationMenu}
        </h2>
      </div>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'reports'} className={`tab ${tab === 'reports' ? 'is-on' : ''}`} onClick={() => setTab('reports')}>
          {t.reportsTitle} {openReports > 0 && <span className="mod-count">{openReports}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'appeals'} className={`tab ${tab === 'appeals' ? 'is-on' : ''}`} onClick={() => setTab('appeals')}>
          {t.appealsTitle} {waitingAppeals > 0 && <span className="mod-count">{waitingAppeals}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'words'} className={`tab ${tab === 'words' ? 'is-on' : ''}`} onClick={() => setTab('words')}>
          {t.wordsTitle}
        </button>
      </div>
      {tab === 'words' && <BlockedWords onError={onError} />}

      {tab === 'reports' &&
        (reports === null ? (
          <p className="muted">{t.loading}</p>
        ) : reports.length === 0 ? (
          <p className="muted">{t.noReports}</p>
        ) : (
          <ul className="mod-list">
            {reports.map((r) => (
              <li key={r.id} className={`mod-item is-${r.status}`}>
                <dl className="mod-facts">
                  <dt>{t.reportAccount}</dt>
                  <dd>
                    {name(r)} {r.banned && <span className="tag tag-banned">{t.isBanned}</span>}
                  </dd>
                  <dt>{t.reportWords}</dt>
                  <dd className="mod-words">{r.words.map((w) => `“${w}”`).join(', ')}</dd>
                  <dt>{t.reportNote}</dt>
                  <dd className="mod-note">
                    <strong>
                      <Marked text={r.subject} words={r.words} />
                    </strong>
                    {r.note && (
                      <span className="mod-body">
                        <Marked text={r.note} words={r.words} />
                      </span>
                    )}
                  </dd>
                  <dt>{t.reportWhen}</dt>
                  <dd>{dateFmt.format(new Date(r.created_at))}</dd>
                </dl>
                <div className="mod-actions">
                  <span className={`tag mod-status is-${r.status}`}>{t.status[r.status]}</span>
                  {r.status === 'open' && !r.banned && (
                    <button className="btn btn-small btn-danger" disabled={busy === r.id} onClick={() => act(r.id, t.banConfirm(r.display_name, r.words), () => backend.adminBan(r.user_id, r.words))}>
                      {t.ban}
                    </button>
                  )}
                  {r.status === 'open' && (
                    <button className="btn btn-small" disabled={busy === r.id} onClick={() => act(r.id, `${t.dismiss}?`, () => backend.dismissReport(r.id))}>
                      {t.dismiss}
                    </button>
                  )}
                  {r.banned && (
                    <button className="btn btn-small" disabled={busy === r.id} onClick={() => act(r.id, t.unbanConfirm(r.display_name), () => backend.adminUnban(r.user_id))}>
                      {t.unban}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'appeals' &&
        (appeals === null ? (
          <p className="muted">{t.loading}</p>
        ) : appeals.length === 0 ? (
          <p className="muted">{t.noAppeals}</p>
        ) : (
          <ul className="mod-list">
            {appeals.map((a) => (
              <li key={a.id} className={`mod-item is-${a.status}`}>
                <dl className="mod-facts">
                  <dt>{t.reportAccount}</dt>
                  <dd>
                    {name(a)} {a.banned && <span className="tag tag-banned">{t.isBanned}</span>}
                  </dd>
                  <dt>{t.reportWords}</dt>
                  <dd className="mod-words">{a.words.map((w) => `“${w}”`).join(', ') || '—'}</dd>
                  <dt>{t.appealMessage}</dt>
                  <dd className="mod-note">{a.message}</dd>
                  <dt>{t.reportWhen}</dt>
                  <dd>{dateFmt.format(new Date(a.created_at))}</dd>
                </dl>
                <div className="mod-actions">
                  <span className={`tag mod-status is-${a.status}`}>{t.status[a.status]}</span>
                  {a.status === 'pending' && (
                    <>
                      <button className="btn btn-small btn-primary" disabled={busy === a.id} onClick={() => act(a.id, t.unbanConfirm(a.display_name), () => backend.decideAppeal(a.id, true))}>
                        {t.unban}
                      </button>
                      <button className="btn btn-small" disabled={busy === a.id} onClick={() => act(a.id, t.keepConfirm(a.display_name), () => backend.decideAppeal(a.id, false))}>
                        {t.keepBan}
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}

/** The admin's list of blocked words: add, and remove. */
function BlockedWords({ onError }: { onError(msg: string): void }) {
  const t = useT();
  const [list, setList] = useState<BlockedWord[] | null>(null);
  const [word, setWord] = useState('');
  const [anywhere, setAnywhere] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const next = await backend.blockedWords();
    setList(next);
    replaceBlockedWords(next); // the filter follows the change straight away
  }, []);
  useEffect(() => {
    load().catch((err) => {
      setList([]);
      onError(errorText(t, messageOf(err)));
    });
  }, [load, onError, t]);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    try {
      await job();
      await load();
    } catch (err) {
      onError(errorText(t, messageOf(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mod-words-panel">
      <p className="muted small">{t.wordsHint}</p>
      <form
        className="mod-add-word"
        onSubmit={(e) => {
          e.preventDefault();
          if (!word.trim()) return;
          void run(async () => {
            await backend.addBlockedWord({ word, anywhere });
            setWord('');
            setAnywhere(false);
          });
        }}
      >
        <input type="text" value={word} maxLength={40} placeholder={t.wordPlaceholder} aria-label={t.wordsTitle} onChange={(e) => setWord(e.target.value)} />
        <label className="mod-anywhere" title={t.anywhereHint}>
          <input type="checkbox" checked={anywhere} onChange={(e) => setAnywhere(e.target.checked)} /> {t.anywhereLabel}
        </label>
        <button className="btn btn-small btn-primary" disabled={busy || !word.trim()}>
          {t.addWord}
        </button>
      </form>
      {list === null ? (
        <p className="muted">{t.loading}</p>
      ) : list.length === 0 ? (
        <p className="muted">{t.noWords}</p>
      ) : (
        <ul className="mod-word-list">
          {list.map((b) => (
            <li key={b.word} className="tag">
              {b.word}
              {b.anywhere && <span className="muted small"> · {t.anywhereTag}</span>}
              <button
                type="button"
                className="mod-word-remove"
                aria-label={`${t.removeWord} ${b.word}`}
                disabled={busy}
                onClick={() => window.confirm(t.removeWordConfirm(b.word)) && void run(() => backend.removeBlockedWord(b.word))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The blocked words in a note's subject and body, for the warnings under each. */
export function useBadWords(subject: string, note: string) {
  return useMemo(() => badWords(subject, note), [subject, note]);
}

export function badWords(subject: string, note: string) {
  const inSubject = findBadWords(subject);
  const inNote = findBadWords(note);
  const all = [...inSubject, ...inNote.filter((w) => !inSubject.some((s) => s.toLowerCase() === w.toLowerCase()))];
  return { inSubject, inNote, all };
}
