import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { analyze, type Part } from '../lib/analyze';
import { errorText, tagName, useT, type Strings } from '../lib/i18n';
import { backend, type Entry, type EntryEdit, type EntryInput } from '../lib/backend';
import { checkNote, noteLimit, NOTES_PER_DAY, type LimitIssue, type NoteIssue } from '../lib/spam';
import { BadWordWarning, badWords, useBadWords } from './Moderation';
import { confirmQuotes, ownWordsNow, useOwnWords } from '../lib/bible';
import BibleReader, { BibleIcon } from './BibleReader';
import { checkBan } from '../lib/ban';
import { BlessedTag } from './Visitor';
import { MAX_FOLDERS, newFolderId, type Desk, type DeskOp } from '../lib/folders';
import { useBoxPick, useNoteDrag, type PickKeys } from '../lib/drag';
import { clearDraft, keepDraft, readDraft } from '../lib/draft';
import { takeLaunch } from '../lib/launch';
import { FolderBar, FolderChip, FolderForm, FolderGrid, MoveChooser, NoteGhost, PickBox } from './Folders';
import ExportNotes from './ExportNotes';
import { StarTag } from './Starlight';
import { NoteEditor, type NoteEditorHandle } from './NoteEditor';
import { plain } from '../lib/rich';
import RichText from './RichText';

const partLabel = (t: Strings, p: Part) =>
  p.kind === 'show'
    ? t.partShow
    : p.kind === 'scripture'
      ? t.partScripture(p.n ?? 1)
      : p.kind === 'words'
        ? t.partWords(p.n ?? 0)
        : p.kind === 'offtopic'
          ? t.partOffTopic
          : tagName(t, p.label);

/** The longest note. */
const MAX_NOTE = 20000;

type Problem = { empty: true } | { save: string } | { issue: NoteIssue | LimitIssue } | { bad: string[] };

function problemText(t: Strings, p: Problem): string {
  if ('empty' in p) return t.writeFirst;
  if ('save' in p) return t.couldNotSave(p.save && errorText(t, p.save));
  if ('bad' in p) return t.badWordSave(p.bad);
  const i = p.issue;
  switch (i.kind) {
    case 'junk':
      return t.junkWords(i.words);
    case 'repeat':
      return t.junkRepeat;
    case 'short':
      return t.junkShort;
    case 'same':
      return t.sameNote;
    case 'fast':
      return t.tooFast(t.inTime(i.wait));
    case 'many':
      return t.tooMany(NOTES_PER_DAY, t.inTime(i.wait));
  }
}

/**
 * Blocked words can't be saved (src/lib/profanity.ts). Trying anyway tells the admin, with
 * what they tried to save. The note itself is never saved.
 */
function refuseBadWords(subject: string, note: string, words: string[]): Problem {
  void backend.reportWords({ subject, note, words });
  return { bad: words };
}

/** Saving was refused: it may be because the account was just banned (App.tsx then shows why). */
function afterSaveError() {
  void checkBan();
}

/**
 * Subject + note. The date and time are recorded automatically when you save.
 * `entries` (saved and waiting) are what the spam limits count. `bonus`: Jesus is visiting, and
 * the note will grow the tree this many times over (the app multiplies the points when it saves).
 * What you type is kept on this device until it's saved (src/lib/draft.ts), so a refresh or
 * the app reopening offline doesn't lose it.
 */
export function Composer({
  userId,
  entries,
  bonus = 1,
  bonusKind = 'visit',
  onSave,
}: {
  userId: string;
  entries: Entry[];
  bonus?: number;
  /** what the bonus is: Jesus visiting, or Starlight (src/lib/starlight.ts) */
  bonusKind?: 'visit' | 'star';
  onSave(input: EntryInput): Promise<void>;
}) {
  const t = useT();
  const [draft] = useState(() => readDraft(userId));
  const [subject, setSubject] = useState(draft.subject);
  const [note, setNote] = useState(draft.note);
  useEffect(() => keepDraft(userId, { subject, note }), [userId, subject, note]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() => navigator.onLine);
  // A different question each visit, and a new one after every saved note.
  // Kept as a number so it follows the language when that changes.
  const [prompt, setPrompt] = useState(() => Math.floor(Math.random() * t.prompts.length));
  const clockFmt = useMemo(
    () => new Intl.DateTimeFormat(t.locale, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    [t.locale],
  );

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 20000);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      clearInterval(tick);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // verses added from the Bible aren't the writer's own words (src/lib/bible.ts)
  // the words without the formatting marks (src/lib/rich.ts)
  const own = useOwnWords(plain(note));
  const result = useMemo(() => analyze(subject, own), [subject, own]);
  const bad = useBadWords(subject, own);
  const [bible, setBible] = useState(false);
  const body = useRef<NoteEditorHandle>(null);
  const subjectBox = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState(0); // counts the verses added, to go on writing under each

  useEffect(() => {
    if (added) body.current?.focusEnd();
  }, [added]);

  // opened from an app shortcut (src/lib/launch.ts): ready to write, or with the Bible open
  useEffect(() => {
    const asked = takeLaunch();
    if (asked === 'bible') setBible(true);
    else if (asked === 'note' && subjectBox.current) {
      subjectBox.current.scrollIntoView({ block: 'center' });
      subjectBox.current.focus({ preventScroll: true });
    }
  }, []);

  /** + Note in the Bible: the verse goes under what's written, with room to write below it. */
  function addVerse(text: string): boolean {
    const before = note.trimEnd();
    const next = `${before && `${before}\n\n`}${text}\n\n`;
    if (next.length > MAX_NOTE) return false;
    // known as the Bible's before it's in the note, so the points don't jump
    void confirmQuotes(text).then(() => {
      setNote(next);
      setError(null);
      setBible(false);
      setAdded((n) => n + 1);
    });
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!subject.trim() && !note.trim()) return setError({ empty: true });
    setBusy(true);
    setError(null);
    try {
      const own = await ownWordsNow(plain(note));
      const bad = badWords(subject, own).all;
      if (bad.length) return setError(refuseBadWords(subject, note, bad));
      const next = { subject: subject.trim() || t.prompts[prompt], note: note.trim() };
      const issue = checkNote(subject, own) ?? noteLimit(entries, next);
      if (issue) return setError({ issue });
      const result = analyze(subject, own);
      await onSave({ ...next, points: result.points, tags: result.tags });
      clearDraft(userId);
      setSubject('');
      setNote('');
      setPrompt((p) => (p + 1 + Math.floor(Math.random() * (t.prompts.length - 1))) % t.prompts.length);
    } catch (err) {
      // Supabase errors are plain objects, not Error instances; show their message too.
      const m = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : '';
      setError({ save: m });
      afterSaveError();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <form className="px-panel composer" onSubmit={submit}>
      <div className="composer-head">
        <h2 className="panel-title">{t.todaysNote}</h2>
        <span className="notes-head-side">
          <time className="muted stamp">{clockFmt.format(now)}</time>
          <button type="button" className="btn bible-btn" disabled={busy} onClick={() => setBible(true)}>
            <BibleIcon />
            {t.bibleTitle}
          </button>
        </span>
      </div>
      <label className="field">
        <span className="field-label">{t.subject}</span>
        <input
          ref={subjectBox}
          type="text"
          value={subject}
          maxLength={200}
          placeholder={t.prompts[prompt]}
          onChange={(e) => {
            setSubject(e.target.value);
            setError(null);
          }}
        />
      </label>
      <BadWordWarning words={bad.inSubject} />
      <div className="field">
        <span className="field-label" aria-hidden="true">{t.note}</span>
        <NoteEditor
          ref={body}
          value={note}
          label={t.note}
          maxLength={MAX_NOTE}
          placeholder={t.notePlaceholder}
          onChange={(text) => {
            setNote(text);
            setError(null);
          }}
        />
      </div>
      <BadWordWarning words={bad.inNote} />

      <div className="analysis" aria-live="polite">
        <strong className="analysis-points">{t.plusGrowth(Math.round(result.points * bonus))}</strong>
        {bonus > 1 && (bonusKind === 'star' ? <StarTag points={result.points} /> : <BlessedTag points={result.points} />)}
        {result.parts.length === 0 ? (
          <span className="muted">{t.startWriting}</span>
        ) : (
          result.parts.map((p) => (
            <span key={p.label} className="tag">
              {partLabel(t, p)} <b>+{p.points}</b>
            </span>
          ))
        )}
        {result.parts[0]?.kind === 'offtopic' && <span className="muted small">{t.offTopicHint}</span>}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {problemText(t, error)}
        </p>
      )}
      <div className="composer-foot">
        <span className="muted small">{online ? (backend.mode === 'cloud' ? t.autoDatePrivate : t.autoDate) : t.offlineNote}</span>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? t.saving : t.saveNote}
        </button>
      </div>
    </form>
    {/* outside the form: pressing Go in the Bible must not save the note */}
    {bible && <BibleReader onAdd={addVerse} onClose={() => setBible(false)} />}
    </>
  );
}

const saveError = (err: unknown): Problem => ({
  save: err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : '',
});

/**
 * Rewrites an older note in place. Only the words change: the note keeps its date and the
 * growth it earned (so editing can't be used to grow the tree), and its tags follow the new words.
 */
function EditNote({ entry, onSave, onCancel }: { entry: Entry; onSave(edit: EntryEdit): Promise<void>; onCancel(): void }) {
  const t = useT();
  const [subject, setSubject] = useState(entry.subject);
  const [note, setNote] = useState(entry.note);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem | null>(null);
  const bad = useBadWords(subject, useOwnWords(plain(note)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!subject.trim() && !note.trim()) return setError({ empty: true });
    setBusy(true);
    setError(null);
    const own = await ownWordsNow(plain(note));
    const stop = (problem: Problem) => {
      setError(problem);
      setBusy(false);
    };
    const bad = badWords(subject, own).all;
    if (bad.length) return stop(refuseBadWords(subject, note, bad));
    const issue = checkNote(subject, own);
    if (issue) return stop({ issue });
    const next = { subject: subject.trim() || entry.subject, note: note.trim() };
    if (next.subject === entry.subject && next.note === entry.note) return onCancel(); // nothing changed
    try {
      await onSave({ ...next, tags: analyze(next.subject, own).tags });
    } catch (err) {
      stop(saveError(err));
      afterSaveError();
    }
  }

  return (
    <form
      className="note-edit"
      onSubmit={submit}
      aria-label={t.editNote(entry.subject)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) onCancel();
      }}
    >
      <label className="field">
        <span className="field-label">{t.subject}</span>
        <input
          type="text"
          value={subject}
          maxLength={200}
          placeholder={entry.subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setError(null);
          }}
        />
      </label>
      <BadWordWarning words={bad.inSubject} />
      <div className="field">
        <span className="field-label" aria-hidden="true">{t.note}</span>
        <NoteEditor
          autoFocus
          value={note}
          label={t.note}
          maxLength={MAX_NOTE}
          placeholder={t.notePlaceholder}
          onChange={(text) => {
            setNote(text);
            setError(null);
          }}
        />
      </div>
      <BadWordWarning words={bad.inNote} />
      {error && (
        <p className="form-error" role="alert">
          {problemText(t, error)}
        </p>
      )}
      <div className="composer-foot">
        <span className="muted small">{t.editKeeps}</span>
        <span className="note-edit-actions">
          <button type="button" className="btn btn-small" onClick={onCancel} disabled={busy}>
            {t.cancel}
          </button>
          <button className="btn btn-primary btn-small" disabled={busy}>
            {busy ? t.saving : t.saveChanges}
          </button>
        </span>
      </div>
    </form>
  );
}

const NONE: ReadonlySet<string> = new Set();

/** A mouse or trackpad is connected, so notes can be dragged straight away and picked by clicking. */
const hasMouse = () => window.matchMedia('(any-pointer: fine) and (any-hover: hover)').matches;

export function Notes({
  entries,
  loading,
  onEdit,
  onDelete,
  pinnedId,
  onPin,
  onUnpin,
  desk,
  onDesk,
  owner = '',
}: {
  entries: Entry[];
  loading: boolean;
  onEdit(id: string, edit: EntryEdit): Promise<void>;
  onDelete(id: string): Promise<void>;
  /** the note pinned to your profile to share, if any */
  pinnedId?: string | null;
  onPin?(entry: Entry): Promise<void>;
  onUnpin?(): Promise<void>;
  /** your folders (src/lib/folders.ts); without them the notes are one plain list */
  desk?: Desk;
  onDesk?(op: DeskOp | DeskOp[]): void;
  /** your name, for the heading of an exported PDF */
  owner?: string;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [exporting, setExporting] = useState<string[] | null>(null); // the Export PDF window, and the notes ticked in it
  // folders: the one open (its notes show in a window), the make/edit form, "move to…" on a note
  const [folderOpen, setFolderOpen] = useState<string | null>(null);
  const [form, setForm] = useState<{ edit: string | null } | null>(null);
  const [moveAsk, setMoveAsk] = useState<string | null>(null);
  const [bounce, setBounce] = useState<string | null>(null); // a folder that just got a note
  const filing = !!desk && !!onDesk;
  const folders = useMemo(() => desk?.folders ?? [], [desk]);
  const placed = useMemo(() => desk?.placed ?? {}, [desk]);
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of entries) {
      const f = placed[e.id];
      if (f) c[f] = (c[f] ?? 0) + 1;
    }
    return c;
  }, [entries, placed]);
  const current = folderOpen ? (folderById.get(folderOpen) ?? null) : null; // gone if deleted elsewhere
  const formFolder = form?.edit ? (folderById.get(form.edit) ?? null) : null;

  const folderOf = (id: string) => placed[id] ?? null;

  function move(ids: string[], folder: string | null) {
    setMoveAsk(null);
    setPicks(NONE);
    const moving = ids.filter((id) => folderOf(id) !== folder && entries.some((e) => e.id === id));
    if (!onDesk || !moving.length) return;
    onDesk(moving.map((note) => ({ kind: 'move', note, folder })));
    if (folder) setBounce(folder);
  }

  useEffect(() => {
    if (!bounce) return;
    const timer = setTimeout(() => setBounce(null), 700);
    return () => clearTimeout(timer);
  }, [bounce]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pinAsk, setPinAsk] = useState<string | null>(null); // "share it with everyone?" on this note
  const [pinBusy, setPinBusy] = useState(false);
  const pinJob = (job: () => Promise<void>) => {
    setPinBusy(true);
    job()
      .then(() => setPinAsk(null))
      .catch(() => {}) // the app shows what went wrong
      .finally(() => setPinBusy(false));
  };
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const stampFmt = useMemo(
    () => new Intl.DateTimeFormat(t.locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    [t.locale],
  );

  const searching = query.trim() !== '';
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    // not searching: the notes in the open folder, or the ones on the desktop
    if (!q) return filing ? entries.filter((e) => (placed[e.id] ?? null) === (current?.id ?? null)) : entries;
    // searching looks through every note, in every folder; tags match in either language
    return entries.filter((e) => `${e.subject} ${plain(e.note)} ${e.tags.join(' ')} ${e.tags.map((g) => tagName(t, g)).join(' ')}`.toLowerCase().includes(q));
  }, [entries, query, t, filing, placed, current]);
  const waiting = entries.filter((e) => e.pending).length;

  // Picking notes with the mouse, to move several together (src/lib/drag.ts). Only the ones
  // showing count, so a note out of sight is never moved.
  const pickable = filing && folders.length > 0;
  const [picks, setPicks] = useState<ReadonlySet<string>>(NONE);
  const picked = pickable ? visible.filter((e) => picks.has(e.id) && editing !== e.id).map((e) => e.id) : [];
  const pickFrom = useRef<string | null>(null); // where a Shift+click's range starts
  const beforeBox = useRef<ReadonlySet<string>>(NONE);
  /** Itself, or everything picked with it. */
  const together = (id: string) => (picked.includes(id) ? picked : [id]);

  function pick(id: string, { add, range }: PickKeys) {
    if (!pickable) return;
    const ids = visible.map((e) => e.id);
    const from = range && pickFrom.current ? ids.indexOf(pickFrom.current) : -1;
    if (from >= 0) {
      const to = ids.indexOf(id);
      setPicks(new Set([...(add ? picked : []), ...ids.slice(Math.min(from, to), Math.max(from, to) + 1)]));
      return;
    }
    pickFrom.current = id;
    if (!add) setPicks(new Set([id]));
    else setPicks(new Set(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]));
  }

  const { drag, start, zone } = useNoteDrag({
    lift(id) {
      if (!picked.includes(id)) setPicks(NONE);
      return together(id);
    },
    drop: (ids, target) => move(ids, target === 'desk' ? null : target),
    click: pick,
  });
  const dragged = drag ? entries.find((e) => e.id === drag.ids[0]) : undefined;
  const { box, startBox } = useBoxPick((ids, add, first) => {
    if (first) beforeBox.current = new Set(picked);
    if (!ids) setPicks(beforeBox.current);
    else setPicks(new Set([...(add ? beforeBox.current : []), ...ids]));
  });

  // another folder or another search: start picking afresh
  useEffect(() => {
    setPicks(NONE);
    pickFrom.current = null;
  }, [folderOpen, query]);
  // Escape lets go of them (while dragging it only cancels the drag)
  const anyPicked = picked.length > 0;
  useEffect(() => {
    if (!anyPicked) return;
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !ev.defaultPrevented) setPicks(NONE);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [anyPicked]);

  return (
    <section
      className="px-panel"
      aria-labelledby="notes-title"
      ref={filing ? zone : undefined}
      onPointerDown={pickable ? startBox : undefined}
      // Shift+click picks a range of notes, not the text between them
      onMouseDown={
        pickable
          ? (ev) => {
              if (ev.shiftKey && (ev.target as Element).closest('[data-note]') && !(ev.target as Element).closest('a, button, input')) ev.preventDefault();
            }
          : undefined
      }
    >
      <div className="composer-head">
        <h2 id="notes-title" className="panel-title">
          {t.myNotes}
        </h2>
        <span className="notes-head-side">
          <span className="muted">
            {t.noteCount(entries.length)}
            {waiting > 0 && ` · ${t.waitingCount(waiting)}`}
            {anyPicked && ` · ${t.pickedCount(picked.length)}`}
          </span>
          {!loading && entries.some((e) => !e.locked) && (
            <button className="btn btn-small" onClick={() => setExporting([])}>
              {t.exportPdf}
            </button>
          )}
        </span>
      </div>
      {exporting && (
        <ExportNotes
          entries={entries}
          desk={desk}
          picked={exporting}
          owner={owner}
          onClose={() => setExporting(null)}
        />
      )}
      {entries.length > 3 && (
        <input className="search" type="search" placeholder={t.searchNotes} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t.searchLabel} />
      )}
      {filing && (
        <FolderGrid
          desk={desk!}
          counts={counts}
          openId={searching ? null : (current?.id ?? null)}
          drag={drag}
          draggedFrom={drag ? drag.ids.map(folderOf) : []}
          bounce={bounce}
          canAdd={folders.length < MAX_FOLDERS}
          onOpen={(id) => {
            setQuery('');
            setFolderOpen(id);
            setForm(null);
          }}
          onNew={() => setForm({ edit: null })}
        />
      )}
      {filing && form && (
        <FolderForm
          key={form.edit ?? 'new'}
          folder={formFolder ?? undefined}
          count={formFolder ? (counts[formFolder.id] ?? 0) : 0}
          onCancel={() => setForm(null)}
          onSave={(name, color, icon) => {
            if (formFolder) onDesk!({ kind: 'edit', id: formFolder.id, name, color, icon });
            else onDesk!({ kind: 'add', folder: { id: newFolderId(), name, color, icon } });
            setForm(null);
          }}
          onDelete={
            formFolder
              ? () => {
                  onDesk!({ kind: 'remove', id: formFolder.id });
                  setForm(null);
                  setFolderOpen(null);
                }
              : undefined
          }
        />
      )}
      {filing && !searching && !current && folders.length > 0 && visible.length > 0 && <p className="muted small folder-hint">{hasMouse() ? t.dragHintMouse : t.dragHint}</p>}
      {filing && current && !searching ? (
        <div className="folder-window" role="region" aria-label={t.folderWindow(current.name)}>
          <FolderBar folder={current} count={counts[current.id] ?? 0} onEdit={() => setForm({ edit: current.id })} onClose={() => setFolderOpen(null)} />
          {list()}
        </div>
      ) : (
        list()
      )}
      {drag && dragged && <NoteGhost drag={drag} subject={dragged.locked ? t.lockedNote : dragged.subject} />}
      {box && <PickBox box={box} />}
    </section>
  );

  function list() {
    return loading ? (
        <p className="empty">{t.loading}</p>
      ) : entries.length === 0 ? (
        <div className="empty">
          <p className="empty-title">{t.noNotes}</p>
          <p>{t.firstNote}</p>
        </div>
      ) : visible.length === 0 ? (
        <p className="empty">{searching ? t.nothingMatches : current ? t.folderEmpty : t.deskAllFiled}</p>
      ) : (
        <ul className="note-list">
          {visible.map((e) => {
            const long = e.note.length > 280;
            const expanded = open === e.id;
            if (editing === e.id)
              return (
                <li key={e.id} className="note is-editing">
                  <time className="muted small" dateTime={e.created_at}>
                    {stampFmt.format(new Date(e.created_at))}
                  </time>
                  <EditNote
                    entry={e}
                    onCancel={() => setEditing(null)}
                    onSave={(change) => onEdit(e.id, change).then(() => setEditing(null))}
                  />
                </li>
              );
            const inFolder = placed[e.id] ? folderById.get(placed[e.id]) : undefined;
            return (
              <li
                key={e.id}
                data-note={e.id}
                className={`note ${filing ? 'is-draggable' : ''} ${pickable ? 'is-pickable' : ''} ${picked.includes(e.id) ? 'is-picked' : ''} ${drag?.ids.includes(e.id) ? 'is-lifted' : ''}`}
                // a mouse drag would take away selecting text for nothing while there are no folders
                onPointerDown={filing ? (ev) => (pickable || ev.pointerType !== 'mouse') && start(e.id, ev) : undefined}
              >
                <div className="note-head">
                  <h3 className="note-subject">{e.locked ? `🔒 ${t.lockedNote}` : e.subject}</h3>
                  {searching && inFolder && <FolderChip folder={inFolder} />}
                  {pinnedId === e.id && <span className="tag tag-pinned">📌 {t.pinnedTag}</span>}
                  {e.pending && (
                    <span className="tag tag-pending" title={t.pendingTitle}>
                      {t.pendingTag}
                    </span>
                  )}
                  <span className="note-points">+{e.points}</span>
                </div>
                <time className="muted small" dateTime={e.created_at}>
                  {stampFmt.format(new Date(e.created_at))}
                </time>
                {e.locked && <p className="muted small">{t.lockedNoteBody}</p>}
                {e.note && (
                  <div className={`note-body rich-text ${long && !expanded ? 'is-clamped' : ''}`}>
                    <RichText text={e.note} />
                  </div>
                )}
                {moveAsk === e.id && desk && (
                  <MoveChooser
                    desk={desk}
                    from={together(e.id).map(folderOf)}
                    subject={e.locked ? t.lockedNote : e.subject}
                    onMove={(folder) => move(together(e.id), folder)}
                    onCancel={() => setMoveAsk(null)}
                  />
                )}
                {pinAsk === e.id && (
                  <div className="pin-ask" role="group" aria-label={t.pinNoteLabel(e.subject)}>
                    <p>{pinnedId ? t.pinConfirmReplace : t.pinConfirm}</p>
                    <span className="note-edit-actions">
                      <button className="btn btn-small" disabled={pinBusy} onClick={() => setPinAsk(null)}>
                        {t.keepPrivate}
                      </button>
                      <button className="btn btn-primary btn-small" disabled={pinBusy} onClick={() => pinJob(() => onPin!(e))}>
                        {pinBusy ? t.saving : t.yesPin}
                      </button>
                    </span>
                  </div>
                )}
                <div className="note-foot">
                  <span className="tags">
                    {e.tags.map((g) => (
                      <span key={g} className="tag">
                        {tagName(t, g)}
                      </span>
                    ))}
                  </span>
                  <span className="note-actions">
                    {long && (
                      <button className="link" onClick={() => setOpen(expanded ? null : e.id)}>
                        {expanded ? t.showLess : t.readMore}
                      </button>
                    )}
                    {pinnedId === e.id && onUnpin && confirm !== e.id ? (
                      <button className="link" disabled={pinBusy} onClick={() => pinJob(onUnpin)}>
                        {t.unpin}
                      </button>
                    ) : (
                      onPin &&
                      !e.locked &&
                      !e.pending &&
                      confirm !== e.id &&
                      pinAsk !== e.id && (
                        <button
                          className="link"
                          onClick={() => {
                            setPinAsk(e.id);
                            setConfirm(null);
                            setMoveAsk(null);
                          }}
                          aria-label={t.pinNoteLabel(e.subject)}
                        >
                          {t.pin}
                        </button>
                      )
                    )}
                    {filing && folders.length > 0 && confirm !== e.id && (
                      <button
                        className="link"
                        onClick={() => {
                          setMoveAsk(moveAsk === e.id ? null : e.id);
                          setConfirm(null);
                          setPinAsk(null);
                        }}
                        aria-label={together(e.id).length > 1 ? t.moveNotesLabel(together(e.id).length) : t.moveNoteLabel(e.locked ? t.lockedNote : e.subject)}
                        aria-expanded={moveAsk === e.id}
                      >
                        {t.move}
                      </button>
                    )}
                    {!e.locked && confirm !== e.id && (
                      <button className="link" onClick={() => setExporting([e.id])} aria-label={t.exportNoteLabel(e.subject)}>
                        {t.exportNote}
                      </button>
                    )}
                    {!e.locked && confirm !== e.id && (
                      <button
                        className="link"
                        onClick={() => {
                          setEditing(e.id);
                          setConfirm(null);
                        }}
                        aria-label={t.editNote(e.subject)}
                      >
                        {t.editBtn}
                      </button>
                    )}
                    {confirm === e.id ? (
                      <>
                        <button className="link danger" onClick={() => onDelete(e.id).finally(() => setConfirm(null))}>
                          {t.yesDelete}
                        </button>
                        <button className="link" onClick={() => setConfirm(null)}>
                          {t.keep}
                        </button>
                      </>
                    ) : (
                      <button
                        className="link"
                        onClick={() => {
                          setConfirm(e.id);
                          setPinAsk(null);
                          setMoveAsk(null);
                        }}
                      >
                        {t.del}
                      </button>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      );
  }
}
